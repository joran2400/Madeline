/**
 * Module « biologiste » — espace du biologiste médical (maquette Biologiste.dc.html).
 * Accès uniquement via un QR code valide, limité aux catégories partagées par la patiente
 * (analyses, contexte, traitements). Chaque lecture est journalisée par `verifierAccesPro`.
 */
import type { FastifyPluginAsync } from 'fastify';
import {
  DESTINATAIRES_BIOLOGIE,
  aujourdhui,
  calculerTerme,
  dateLocale,
  formaterTerme,
  jjmm,
  versIso,
  type BiologieAnalyses,
  type BiologieContexte,
  type ControleFiabilite,
  type DestinataireBiologie,
  type ResultatBiologie,
  type SignalementBiologie,
} from '@madeline/commun';
import { executer, inserer, json, tous, transaction, un } from '../db.js';
import { ErreurHttp, accesProSiAutorise, exigerPro, verifierAccesPro } from '../securite.js';
import type { ContexteSeed } from '../seed.js';

const MOIS_LONG = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** Traitements dont la connaissance aide à interpréter un résultat biologique (fer, anticoagulants, insuline…). */
const TRAITEMENT_INCIDENCE_BIO = /ferreux|\bfer\b|insuline|h[ée]parine|l[ée]vothyrox|anticoag|aspirine|cortico/i;

type LigneResultat = {
  id: string;
  prescription_id: string | null;
  libelle: string;
  date: string;
  valeur: string;
  statut: 'valide' | 'transmis';
  destinataires: string | null;
  transmis_le: string | null;
};

type LigneSignalement = { id: string; titre: string; texte: string; statut: 'en_attente' | 'communique'; cree_le: string };

/** Titre d'un signalement créé depuis un résultat : « Sérologie toxoplasmose · 25/11 ». */
const titreSignalement = (r: { libelle: string; date: string }) => `${r.libelle} · ${jjmm(r.date)}`;

function heureFr(iso: string) {
  const d = new Date(iso);
  return `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`;
}

function lireSignalements(patienteId: string): SignalementBiologie[] {
  const lignes = tous<LigneSignalement>('SELECT id, titre, texte, statut, cree_le FROM signalements WHERE patiente_id = ? ORDER BY cree_le DESC', [patienteId]);
  return lignes.map((s) => {
    // Le signalement crée une alerte pour la sage-femme : une fois vérifiée, il est considéré comme communiqué.
    if (s.statut === 'en_attente') {
      const lue = un<{ verifie_le: string | null }>(
        `SELECT verifie_le FROM alertes WHERE patiente_id = ? AND titre = ? AND origine = 'Signalé par le biologiste' AND statut = 'verifiee' ORDER BY verifie_le DESC LIMIT 1`,
        [patienteId, s.titre],
      );
      if (lue) {
        const quand = lue.verifie_le ? ` le ${jjmm(new Date(lue.verifie_le))} à ${heureFr(lue.verifie_le)}` : '';
        return { id: s.id, titre: s.titre, texte: `Résultat nécessitant une vérification. Lu par la sage-femme${quand}.`, statut: 'communique', creeLe: s.cree_le };
      }
    }
    return { id: s.id, titre: s.titre, texte: s.texte, statut: s.statut, creeLe: s.cree_le };
  });
}

function versResultat(r: LigneResultat, signales: Set<string>): ResultatBiologie {
  return {
    id: r.id,
    prescriptionId: r.prescription_id,
    libelle: r.libelle,
    date: r.date,
    valeur: r.valeur,
    statut: r.statut,
    destinataires: json<DestinataireBiologie[]>(r.destinataires, []),
    transmisLe: r.transmis_le,
    signale: signales.has(titreSignalement(r)),
  };
}

/** Contrôles de fiabilité : règles déterministes (étiquetées « IA documentaire » à l'écran). */
function controlesFiabilite(patienteId: string, resultats: LigneResultat[]): ControleFiabilite[] {
  const p = un<{ dpa: string; toxo_immunisee: number | null }>('SELECT dpa, toxo_immunisee FROM patientes WHERE id = ?', [patienteId])!;
  const controles: ControleFiabilite[] = [
    { niveau: 'ok', titre: 'Identité de la patiente vérifiée', detail: 'Concordance QR code et dossier du laboratoire' },
  ];

  // Concordance prescription / prélèvements (analyses non encore transmises).
  const ouvertes = tous<{ id: string; statut: string }>(`SELECT id, statut FROM prescriptions_analyses WHERE patiente_id = ? AND statut <> 'transmis'`, [patienteId]);
  const avecResultat = new Set(resultats.map((r) => r.prescription_id));
  const prelevees = ouvertes.filter((o) => o.statut === 'en_cours' || avecResultat.has(o.id)).length;
  const dernierPrelevement = resultats.map((r) => r.date).sort().at(-1) ?? null;
  const s = (n: number) => (n > 1 ? 's' : '');
  controles.push({
    niveau: prelevees === ouvertes.length ? 'ok' : 'a_noter',
    titre: 'Concordance prescription et prélèvements',
    detail: `${ouvertes.length} analyse${s(ouvertes.length)} prescrite${s(ouvertes.length)}, ${prelevees} prélevée${s(prelevees)}${dernierPrelevement ? ` le ${jjmm(dernierPrelevement)}` : ''}`,
  });

  // Terme au prélèvement, calculé à partir de la DPA.
  controles.push(
    dernierPrelevement
      ? { niveau: 'ok', titre: 'Terme renseigné au prélèvement', detail: formaterTerme(calculerTerme(p.dpa, dateLocale(dernierPrelevement))) }
      : { niveau: 'a_noter', titre: 'Terme renseigné au prélèvement', detail: 'Aucun prélèvement récent' },
  );

  // Résultats antérieurs : hémoglobine extraite des comptes rendus d'analyses du dossier.
  const docs = tous<{ titre: string; date: string; infos: string }>(`SELECT titre, date, infos FROM documents WHERE patiente_id = ? AND categorie = 'analyses' ORDER BY date`, [patienteId]);
  const hb = docs.flatMap((d) => json<[string, string][]>(d.infos, []).filter(([k]) => /h[ée]moglobine/i.test(k)).map(([, v]) => `${v} (${jjmm(d.date)})`));
  controles.push(
    hb.length
      ? { niveau: 'ok', titre: 'Résultats antérieurs disponibles', detail: `Hémoglobine : ${hb.slice(-2).join(' → ')}` }
      : { niveau: 'a_noter', titre: 'Résultats antérieurs disponibles', detail: 'Aucun résultat antérieur dans le dossier' },
  );

  // Sérologie toxoplasmose mensuelle chez une patiente non immunisée.
  if (p.toxo_immunisee === 0) {
    const dates = [
      ...resultats.filter((r) => /toxoplasmose/i.test(r.libelle)).map((r) => r.date),
      ...docs.filter((d) => /toxoplasmose/i.test(d.titre) || json<[string, string][]>(d.infos, []).some(([k]) => /toxoplasmose/i.test(k))).map((d) => d.date),
    ].sort();
    const derniere = dates.at(-1);
    const precedente = dates.at(-2);
    const ecart = derniere && precedente ? (dateLocale(derniere).getTime() - dateLocale(precedente).getTime()) / 86_400_000 : 0;
    if (derniere && ecart > 35) {
      const signalee = un("SELECT id FROM alertes WHERE patiente_id = ? AND titre LIKE '%toxoplasmose%' AND origine = 'IA d''organisation'", [patienteId]);
      controles.push({
        niveau: 'a_noter',
        titre: `Sérologie toxoplasmose : aucun résultat début ${MOIS_LONG[dateLocale(derniere).getMonth()]}`,
        detail: signalee ? "Écart signalé à la sage-femme par l'IA d'organisation" : 'Écart à vérifier avec la sage-femme',
      });
    } else {
      controles.push({ niveau: 'ok', titre: 'Sérologie toxoplasmose mensuelle à jour', detail: 'Patiente non immunisée : suivi mensuel respecté' });
    }
  }
  return controles;
}

export const routes: FastifyPluginAsync = async (app) => {
  const proBio = { preHandler: exigerPro('biologiste') };

  /** Prescriptions, résultats à transmettre, signalements et fiabilité du suivi (catégorie « analyses »). */
  app.get<{ Params: { id: string } }>('/pro/biologiste/patientes/:id/analyses', proBio, async (req): Promise<BiologieAnalyses> => {
    const id = req.params.id;
    verifierAccesPro(req, id, 'analyses');
    const prescriptions = tous<{ id: string; analyse: string; prescripteur: string; prescrite_le: string; statut: 'en_cours' | 'resultat_valide' | 'transmis'; transmis_le: string | null }>(
      // Ordre de la maquette : résultats validés, en cours, puis transmis ; plus récents d'abord.
      `SELECT * FROM prescriptions_analyses WHERE patiente_id = ?
       ORDER BY CASE statut WHEN 'resultat_valide' THEN 0 WHEN 'en_cours' THEN 1 ELSE 2 END, COALESCE(transmis_le, '') DESC, prescrite_le`,
      [id],
    );
    const resultats = tous<LigneResultat>('SELECT * FROM resultats WHERE patiente_id = ? ORDER BY date DESC, rowid', [id]);
    const signalements = lireSignalements(id);
    const enAttente = new Set(signalements.filter((s) => s.statut === 'en_attente').map((s) => s.titre));
    return {
      prescriptions: prescriptions.map((p) => ({ id: p.id, analyse: p.analyse, prescripteur: p.prescripteur, prescriteLe: p.prescrite_le, statut: p.statut, transmisLe: p.transmis_le })),
      resultats: resultats.map((r) => versResultat(r, enAttente)),
      signalements,
      fiabilite: controlesFiabilite(id, resultats),
    };
  });

  /** Contexte clinique utile (catégorie « contexte » ; traitements seulement si la catégorie est partagée). */
  app.get<{ Params: { id: string } }>('/pro/biologiste/patientes/:id/contexte', proBio, async (req): Promise<BiologieContexte> => {
    const id = req.params.id;
    const acces = verifierAccesPro(req, id, 'contexte');
    const p = un<{ dpa: string; groupe_sanguin: string | null; rhesus: 'positif' | 'negatif' | null; toxo_immunisee: number | null; diabete_gestationnel_depuis: string | null }>(
      'SELECT dpa, groupe_sanguin, rhesus, toxo_immunisee, diabete_gestationnel_depuis FROM patientes WHERE id = ?',
      [id],
    )!;
    const antiD = un<{ date: string | null; libelle_quand: string | null }>(
      `SELECT date, libelle_quand FROM etapes WHERE patiente_id = ? AND titre LIKE '%anti-D%' AND statut <> 'realise' ORDER BY date LIMIT 1`,
      [id],
    );
    let traitements: string[] | null = null;
    if (accesProSiAutorise(req, id, 'traitements')) {
      traitements = tous<{ nom: string }>('SELECT nom FROM traitements WHERE patiente_id = ? AND actif = 1 AND (fin IS NULL OR fin >= ?) ORDER BY debut', [id, versIso(aujourdhui())])
        .map((t) => t.nom)
        .filter((n) => TRAITEMENT_INCIDENCE_BIO.test(n));
    }
    // Catégories effectivement partagées avec ce professionnel (tous accès valides confondus).
    const categories = new Set(acces.categories);
    for (const l of tous<{ categories: string }>('SELECT categories FROM acces WHERE patiente_id = ? AND pro_id = ? AND revoque = 0 AND expire_le > ?', [id, req.user.sub, new Date().toISOString()])) {
      for (const c of json<string[]>(l.categories, [])) categories.add(c as never);
    }
    return {
      dpa: p.dpa,
      groupeSanguin: p.groupe_sanguin,
      rhesus: p.rhesus,
      toxoImmunisee: p.toxo_immunisee == null ? null : !!p.toxo_immunisee,
      diabeteDepuis: p.diabete_gestationnel_depuis,
      antiD: antiD ? { date: antiD.date, libelle: antiD.libelle_quand } : null,
      traitements,
      categories: [...categories],
    };
  });

  /** Transmission sécurisée d'un résultat validé ; si la patiente est destinataire, le résultat rejoint son dossier. */
  app.post<{ Params: { id: string; rid: string }; Body: { destinataires?: DestinataireBiologie[] } }>(
    '/pro/biologiste/patientes/:id/resultats/:rid/transmettre',
    proBio,
    async (req): Promise<ResultatBiologie> => {
      const { id, rid } = req.params;
      verifierAccesPro(req, id, 'analyses');
      const valides = DESTINATAIRES_BIOLOGIE.map((d) => d.id);
      const destinataires = [...new Set(req.body?.destinataires ?? [])].filter((d) => valides.includes(d));
      if (!destinataires.length) throw new ErreurHttp(400, 'Choisissez au moins un destinataire.');
      const r = un<LigneResultat>('SELECT * FROM resultats WHERE id = ? AND patiente_id = ?', [rid, id]);
      if (!r) throw new ErreurHttp(404, 'Résultat introuvable.');
      if (r.statut === 'transmis') throw new ErreurHttp(409, 'Ce résultat a déjà été transmis.');
      const bio = un<{ nom: string; structure: string | null }>('SELECT nom, structure FROM utilisateurs WHERE id = ?', [req.user.sub])!;
      const maintenant = new Date().toISOString();
      transaction(() => {
        executer(`UPDATE resultats SET statut = 'transmis', destinataires = ?, transmis_le = ? WHERE id = ?`, [JSON.stringify(destinataires), maintenant, rid]);
        if (r.prescription_id) {
          executer(`UPDATE prescriptions_analyses SET statut = 'transmis', transmis_le = ? WHERE id = ? AND patiente_id = ?`, [versIso(aujourdhui()), r.prescription_id, id]);
        }
        if (destinataires.includes('patiente')) {
          inserer('documents', {
            patiente_id: id,
            titre: r.libelle,
            categorie: 'analyses',
            date: r.date,
            auteur: bio.structure ?? 'Laboratoire',
            resume: r.valeur,
            infos: [
              [r.libelle, r.valeur],
              ['Biologiste', `Dr ${bio.nom}`],
              ['Transmis le', jjmm(versIso(aujourdhui()))],
            ],
            classe_par_ia: 0,
          });
        }
      });
      return versResultat({ ...r, statut: 'transmis', destinataires: JSON.stringify(destinataires), transmis_le: maintenant }, new Set());
    },
  );

  /** Signalement d'un résultat « à vérifier » vers la sage-femme (crée aussi une alerte de surveillance). */
  app.post<{ Params: { id: string }; Body: { resultatId?: string } }>('/pro/biologiste/patientes/:id/signalements', proBio, async (req): Promise<SignalementBiologie> => {
    const id = req.params.id;
    verifierAccesPro(req, id, 'analyses');
    const r = un<LigneResultat>('SELECT * FROM resultats WHERE id = ? AND patiente_id = ?', [req.body?.resultatId ?? '', id]);
    if (!r) throw new ErreurHttp(404, 'Résultat introuvable.');
    const titre = titreSignalement(r);
    if (un(`SELECT id FROM signalements WHERE patiente_id = ? AND titre = ? AND statut = 'en_attente'`, [id, titre])) {
      throw new ErreurHttp(409, 'Ce résultat a déjà été signalé.');
    }
    const texte = 'Signalé à la sage-femme pour vérification.';
    const creeLe = new Date().toISOString();
    const sid = transaction(() => {
      const sid = inserer('signalements', { patiente_id: id, titre, texte, statut: 'en_attente', auteur_id: req.user.sub, cree_le: creeLe });
      inserer('alertes', {
        patiente_id: id,
        titre,
        texte: `${r.valeur}. Résultat signalé par le laboratoire comme nécessitant une vérification.`,
        origine: 'Signalé par le biologiste',
        categorie: 'analyses',
        icone: 'flacon',
        cree_le: creeLe,
      });
      return sid;
    });
    return { id: sid, titre, texte, statut: 'en_attente', creeLe };
  });
};

/** Données de démo propres au module (exécuté après le seed principal) : aucune, le seed principal suffit. */
export function seed(_ctx: ContexteSeed) {}
