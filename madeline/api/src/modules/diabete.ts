/**
 * Module 4 — Diabète gestationnel (maquette : Diabete.dc.html).
 * - Objectifs glycémiques : fixés par l'équipe, en lecture seule (ni la patiente ni l'IA ne les modifient).
 * - Glycémies des 7 derniers jours, saisie d'une mesure.
 * - « IA de suivi » : règles déterministes qui repèrent les mesures au-dessus de l'objectif et les tendances,
 *   et transmettent une ALERTE DE SURVEILLANCE à l'équipe (jamais un diagnostic ni une décision thérapeutique).
 * - Partage des glycémies avec l'équipe, synthèse pour la consultation.
 */
import type { FastifyPluginAsync } from 'fastify';
import {
  ajouterJours,
  aujourdhui,
  decimal,
  GLYCEMIE_MAX,
  GLYCEMIE_MIN,
  jjmm,
  jourMois,
  MOMENTS_GLYCEMIE,
  versIso,
  type DiabeteAnalyse,
  type DiabeteMesure,
  type DiabeteObjectifs,
  type DiabeteRendezVous,
  type DiabeteResultatMesure,
  type DiabeteSuivi,
  type DiabeteSynthese,
  type MomentGlycemie,
} from '@madeline/commun';
import { executer, inserer, json, tous, un } from '../db.js';
import { ErreurHttp, exigerPatiente, idPatiente } from '../securite.js';
import { reformuler } from '../ia/redaction.js';
import type { ContexteSeed } from '../seed.js';

const ORIGINE_ALERTE = 'IA de suivi';
/** Nombre de mesures hors objectif, pour un même moment sur 7 jours, à partir duquel l'équipe est informée. */
const SEUIL_TENDANCE = 2;

const capitaliser = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const libelleLong = (m: MomentGlycemie) => MOMENTS_GLYCEMIE.find((x) => x.id === m)!.long;
/** Termine une phrase par un point (sans doubler celui d'une abréviation comme « nov. »). */
const point = (s: string) => (s.endsWith('.') ? s : `${s}.`);
/** Date locale (AAAA-MM-JJ) d'un horodatage ISO. */
const dateDe = (iso: string) => versIso(new Date(iso));

function lireObjectifs(patienteId: string): DiabeteObjectifs | null {
  const o = un<{ a_jeun_max: number; apres_repas_max: number; fixe_par: string; fixe_le: string }>(
    'SELECT * FROM objectifs_glycemiques WHERE patiente_id = ?',
    [patienteId],
  );
  return o ? { aJeunMax: o.a_jeun_max, apresRepasMax: o.apres_repas_max, fixePar: o.fixe_par, fixeLe: o.fixe_le } : null;
}

function seuil(moment: MomentGlycemie, o: DiabeteObjectifs | null): number | null {
  if (!o) return null;
  return moment === 'a_jeun' ? o.aJeunMax : o.apresRepasMax;
}

/** Objectif « < seuil » : une valeur égale au seuil est au-dessus de l'objectif. */
function horsObjectif(moment: MomentGlycemie, valeur: number, o: DiabeteObjectifs | null): boolean {
  const s = seuil(moment, o);
  return s != null && valeur >= s;
}

function periode7Jours() {
  const fin = aujourdhui();
  return { debut: versIso(ajouterJours(fin, -6)), fin: versIso(fin) };
}

function lireMesures(patienteId: string, debut: string, fin: string, o: DiabeteObjectifs | null): DiabeteMesure[] {
  const ordre = MOMENTS_GLYCEMIE.map((m) => m.id);
  return tous<{ id: string; date: string; heure: string; moment: MomentGlycemie; valeur: number }>(
    'SELECT id, date, heure, moment, valeur FROM glycemies WHERE patiente_id = ? AND date BETWEEN ? AND ? ORDER BY date, heure',
    [patienteId, debut, fin],
  )
    .map((g) => ({ ...g, horsObjectif: horsObjectif(g.moment, g.valeur, o) }))
    .sort((a, b) => a.date.localeCompare(b.date) || ordre.indexOf(a.moment) - ordre.indexOf(b.moment));
}

// ───────────── IA de suivi (règles déterministes) ─────────────

type BilanMoment = { moment: MomentGlycemie; mesures: DiabeteMesure[]; hors: DiabeteMesure[]; jours: number };

function bilanParMoment(mesures: DiabeteMesure[]): BilanMoment[] {
  return MOMENTS_GLYCEMIE.map(({ id }) => {
    const m = mesures.filter((x) => x.moment === id);
    return { moment: id, mesures: m, hors: m.filter((x) => x.horsObjectif), jours: new Set(m.map((x) => x.date)).size };
  });
}

/** Contenu d'une alerte destinée à l'équipe, pour un moment présentant une tendance. */
function contenuAlerte(b: BilanMoment, o: DiabeteObjectifs) {
  return {
    titre: `Glycémies ${libelleLong(b.moment)} au-dessus de l'objectif`,
    texte:
      `${b.hors.length} mesures sur ${b.jours} jours > ${decimal(seuil(b.moment, o)!)} g/L (${b.hors.map((m) => decimal(m.valeur)).join(' · ')}). ` +
      `Objectif fixé par ${o.fixePar} le ${jjmm(o.fixeLe)}.`,
  };
}

/** Moments présentant une tendance, du plus marqué au moins marqué. */
function tendances(bilans: BilanMoment[]): BilanMoment[] {
  return bilans.filter((b) => b.hors.length >= SEUIL_TENDANCE).sort((a, b) => b.hors.length - a.hors.length);
}

function analyser(patienteId: string, mesures: DiabeteMesure[], o: DiabeteObjectifs | null): DiabeteAnalyse {
  const bilans = bilanParMoment(mesures);
  const aSignaler = tendances(bilans);
  const isolees = bilans.filter((b) => b.hors.length > 0 && b.hors.length < SEUIL_TENDANCE);
  const phrasesIsolees = isolees.flatMap((b) => b.hors.map((m) => `Une valeur ${libelleLong(b.moment)} a dépassé l'objectif le ${jourMois(m.date)}`).map(point));

  if (!mesures.length) {
    return { aSignaler: false, titre: 'Aucune mesure sur les 7 derniers jours', texte: 'Vos prochaines mesures apparaîtront ici, comparées aux objectifs fixés par votre équipe.', alerte: null };
  }
  if (!aSignaler.length) {
    return {
      aSignaler: false,
      titre: phrasesIsolees.length ? 'Pas de tendance à signaler cette semaine' : 'Toutes vos mesures de la semaine sont dans les objectifs',
      texte: ['Les mesures sont comparées aux objectifs fixés par votre équipe soignante.', ...phrasesIsolees].join(' '),
      alerte: null,
    };
  }

  const [principale, ...autres] = aSignaler;
  const phrasesAutres = autres.map((b) => `${capitaliser(libelleLong(b.moment))}, ${b.hors.length} mesures dépassent aussi l'objectif.`);
  const texte = [
    autres.length ? phrasesAutres.join(' ') + ' Les autres mesures sont dans les objectifs fixés par votre équipe.' : 'Les autres mesures sont dans les objectifs fixés par votre équipe.',
    ...phrasesIsolees,
  ].join(' ');

  let alerte: DiabeteAnalyse['alerte'] = null;
  if (o) {
    const a = un<{ statut: 'a_verifier' | 'verifiee'; cree_le: string; verifie_le: string | null }>(
      "SELECT statut, cree_le, verifie_le FROM alertes WHERE patiente_id = ? AND origine = ? AND categorie = 'glycemies' AND titre = ? ORDER BY cree_le DESC LIMIT 1",
      [patienteId, ORIGINE_ALERTE, contenuAlerte(principale, o).titre],
    );
    if (a) alerte = { statut: a.statut, le: dateDe(a.statut === 'verifiee' && a.verifie_le ? a.verifie_le : a.cree_le) };
  }

  return {
    aSignaler: true,
    titre: `${capitaliser(libelleLong(principale.moment))}, ${principale.hors.length} mesures sur ${principale.jours} jours dépassent l'objectif fixé`,
    texte,
    alerte,
  };
}

/**
 * Crée ou met à jour les alertes de surveillance destinées à l'équipe (une par moment présentant une tendance).
 * Seulement si la patiente partage ses glycémies. Une alerte déjà vérifiée n'est pas recréée tant que la situation est inchangée.
 */
function synchroniserAlertes(patienteId: string, mesures: DiabeteMesure[], o: DiabeteObjectifs | null) {
  if (!o) return;
  for (const b of tendances(bilanParMoment(mesures))) {
    const { titre, texte } = contenuAlerte(b, o);
    const existante = un<{ id: string; statut: string; texte: string }>(
      "SELECT id, statut, texte FROM alertes WHERE patiente_id = ? AND origine = ? AND categorie = 'glycemies' AND titre = ? ORDER BY cree_le DESC LIMIT 1",
      [patienteId, ORIGINE_ALERTE, titre],
    );
    if (existante?.statut === 'a_verifier') {
      if (existante.texte !== texte) executer('UPDATE alertes SET texte = ? WHERE id = ?', [texte, existante.id]);
    } else if (!existante || existante.texte !== texte) {
      inserer('alertes', { patiente_id: patienteId, titre, texte, origine: ORIGINE_ALERTE, categorie: 'glycemies', icone: 'goutte', statut: 'a_verifier', cree_le: new Date().toISOString() });
    }
  }
}

// ───────────── Synthèse pour la consultation ─────────────

function periodeLisible(debut: string, fin: string): string {
  const memeMois = debut.slice(0, 7) === fin.slice(0, 7);
  return `du ${memeMois ? jourMois(debut).split(' ')[0] : jourMois(debut)} au ${jourMois(fin)}`;
}

/** « À jeun, après le petit-déjeuner et le dîner » */
function listeMoments(moments: MomentGlycemie[]): string {
  const parts = moments.map((m, i) => {
    const l = libelleLong(m);
    const precedentApresRepas = i > 0 && moments[i - 1] !== 'a_jeun';
    return m !== 'a_jeun' && precedentApresRepas ? l.replace(/^après /, '') : l;
  });
  const texte = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} et ${parts[parts.length - 1]}` : (parts[0] ?? '');
  return capitaliser(texte);
}

function texteSynthese(mesures: DiabeteMesure[], debut: string, fin: string): string {
  const bilans = bilanParMoment(mesures).filter((b) => b.mesures.length > 0);
  const phrases = [`Période ${periodeLisible(debut, fin)} · ${mesures.length} mesures.`];
  for (const b of bilans.filter((x) => x.hors.length > 0)) {
    phrases.push(`${capitaliser(libelleLong(b.moment))} : ${b.hors.length} valeur${b.hors.length > 1 ? 's' : ''} au-dessus de l'objectif.`);
  }
  const dansObjectifs = bilans.filter((x) => x.hors.length === 0).map((x) => x.moment);
  if (dansObjectifs.length) phrases.push(`${listeMoments(dansObjectifs)} : dans les objectifs.`);
  return phrases.join(' ');
}

type LigneSynthese = { id: string; contenu: string; statut: DiabeteSynthese['statut']; cree_le: string };

function versSynthese(l: LigneSynthese): DiabeteSynthese {
  const bloc = json<{ titre: string; texte: string; source: string }[]>(l.contenu, [])[0];
  return { id: l.id, texte: bloc?.texte ?? '', source: bloc?.source ?? '', statut: l.statut, creeLe: l.cree_le };
}

function syntheseDuJour(patienteId: string): LigneSynthese | undefined {
  return un<LigneSynthese>(
    "SELECT id, contenu, statut, cree_le FROM syntheses WHERE patiente_id = ? AND type = 'glycemies' AND cree_le >= ? ORDER BY cree_le DESC LIMIT 1",
    [patienteId, aujourdhui().toISOString()],
  );
}

function contenuSynthese(patienteId: string) {
  const { debut, fin } = periode7Jours();
  const o = lireObjectifs(patienteId);
  const mesures = lireMesures(patienteId, debut, fin, o);
  return [
    {
      titre: `Glycémies ${periodeLisible(debut, fin)}`,
      texte: texteSynthese(mesures, debut, fin),
      source: `Glycémies saisies par la patiente · objectifs fixés par ${o?.fixePar ?? "l'équipe soignante"}${o ? ` le ${jourMois(o.fixeLe)}` : ''}`,
    },
  ];
}

/** Met à jour le brouillon du jour après une nouvelle mesure (une synthèse envoyée n'est jamais modifiée). */
function actualiserBrouillon(patienteId: string) {
  const s = syntheseDuJour(patienteId);
  if (s?.statut === 'brouillon') executer('UPDATE syntheses SET contenu = ? WHERE id = ?', [JSON.stringify(contenuSynthese(patienteId)), s.id]);
}

// ───────────── Lecture complète ─────────────

function lireSuivi(patienteId: string): DiabeteSuivi {
  const o = lireObjectifs(patienteId);
  const periode = periode7Jours();
  const mesures = lireMesures(patienteId, periode.debut, periode.fin, o);
  const partage = !!un<{ partage_glycemies: number }>('SELECT partage_glycemies FROM patientes WHERE id = ?', [patienteId])?.partage_glycemies;
  if (partage) synchroniserAlertes(patienteId, mesures, o);
  const rendezVous = tous<DiabeteRendezVous>(
    'SELECT id, titre, date, heure, statut FROM diabete_rendez_vous WHERE patiente_id = ? AND date >= ? ORDER BY date, heure',
    [patienteId, periode.fin],
  );
  const s = syntheseDuJour(patienteId);
  return { objectifs: o, periode, mesures, analyse: analyser(patienteId, mesures, o), partage, rendezVous, synthese: s ? versSynthese(s) : null };
}

export const routes: FastifyPluginAsync = async (app) => {
  app.get('/patiente/diabete', { preHandler: exigerPatiente }, async (req): Promise<DiabeteSuivi> => lireSuivi(idPatiente(req)));

  app.post<{ Body: { moment?: string; valeur?: number | string } }>(
    '/patiente/diabete/glycemies',
    { preHandler: exigerPatiente },
    async (req): Promise<DiabeteResultatMesure> => {
      const id = idPatiente(req);
      const moment = req.body.moment as MomentGlycemie;
      if (!MOMENTS_GLYCEMIE.some((m) => m.id === moment)) throw new ErreurHttp(400, 'Choisissez le moment de la mesure.');
      const valeur = typeof req.body.valeur === 'string' ? Number(req.body.valeur.replace(',', '.')) : Number(req.body.valeur);
      if (!Number.isFinite(valeur) || valeur < GLYCEMIE_MIN || valeur > GLYCEMIE_MAX) {
        throw new ErreurHttp(400, 'Saisissez une valeur en g/L, par exemple 1,05.');
      }
      const v = Math.round(valeur * 100) / 100;
      const maintenant = new Date();
      const date = versIso(maintenant);
      const heure = `${String(maintenant.getHours()).padStart(2, '0')}:${String(maintenant.getMinutes()).padStart(2, '0')}`;

      // Une seule mesure par moment et par jour : une nouvelle saisie corrige la précédente.
      const existante = un<{ id: string }>('SELECT id FROM glycemies WHERE patiente_id = ? AND date = ? AND moment = ?', [id, date, moment]);
      let mesureId: string;
      if (existante) {
        executer('UPDATE glycemies SET valeur = ?, heure = ? WHERE id = ?', [v, heure, existante.id]);
        mesureId = existante.id;
      } else {
        mesureId = inserer('glycemies', { patiente_id: id, date, heure, moment, valeur: v });
      }
      actualiserBrouillon(id);

      const suivi = lireSuivi(id); // l'IA de suivi réévalue les tendances (et informe l'équipe si partage)
      const hors = horsObjectif(moment, v, suivi.objectifs);
      return {
        mesure: { id: mesureId, date, heure, moment, valeur: v, horsObjectif: hors },
        message: hors
          ? {
              type: 'hors_objectif',
              texte: suivi.partage
                ? "Mesure enregistrée. Elle dépasse l'objectif fixé : elle sera visible par votre équipe."
                : "Mesure enregistrée. Elle dépasse l'objectif fixé : parlez-en à votre équipe soignante.",
            }
          : { type: 'ok', texte: "Mesure enregistrée, dans l'objectif fixé par votre équipe." },
        suivi,
      };
    },
  );

  app.put<{ Body: { partage?: boolean } }>('/patiente/diabete/partage', { preHandler: exigerPatiente }, async (req): Promise<DiabeteSuivi> => {
    const id = idPatiente(req);
    if (typeof req.body.partage !== 'boolean') throw new ErreurHttp(400, 'Valeur de partage manquante.');
    executer('UPDATE patientes SET partage_glycemies = ? WHERE id = ?', [req.body.partage ? 1 : 0, id]);
    return lireSuivi(id);
  });

  /** Prépare (ou actualise) le brouillon de synthèse du jour, généré par l'IA à partir des mesures. */
  app.post('/patiente/diabete/synthese', { preHandler: exigerPatiente }, async (req): Promise<DiabeteSynthese> => {
    const id = idPatiente(req);
    const existante = syntheseDuJour(id);
    const contenu: ReturnType<typeof contenuSynthese> & { redaction?: string }[] = contenuSynthese(id);
    // IA de suivi glycémique : rédaction du bilan calculé (chiffres vérifiés, sinon texte des règles).
    const r = await reformuler('synthèse glycémique', "l'équipe de diabétologie, à partir de la patiente (phrases courtes)", contenu.map((b) => b.texte));
    contenu.forEach((b, i) => {
      if (r.ia[i]) Object.assign(b, { texte: r.textes[i], redaction: r.redaction });
    });
    if (existante?.statut === 'brouillon') {
      executer('UPDATE syntheses SET contenu = ? WHERE id = ?', [JSON.stringify(contenu), existante.id]);
      return versSynthese({ ...existante, contenu: JSON.stringify(contenu) });
    }
    const ligne: LigneSynthese = { id: '', contenu: JSON.stringify(contenu), statut: 'brouillon', cree_le: new Date().toISOString() };
    ligne.id = inserer('syntheses', { patiente_id: id, type: 'glycemies', contenu, generee_par: 'ia', statut: 'brouillon', cree_le: ligne.cree_le });
    return versSynthese(ligne);
  });

  app.post<{ Params: { id: string } }>('/patiente/diabete/synthese/:id/envoi', { preHandler: exigerPatiente }, async (req): Promise<DiabeteSynthese> => {
    const id = idPatiente(req);
    const s = un<LigneSynthese>("SELECT id, contenu, statut, cree_le FROM syntheses WHERE id = ? AND patiente_id = ? AND type = 'glycemies'", [req.params.id, id]);
    if (!s) throw new ErreurHttp(404, 'Synthèse introuvable.');
    executer("UPDATE syntheses SET statut = 'envoyee' WHERE id = ?", [s.id]);
    return versSynthese({ ...s, statut: 'envoyee' });
  });
};

/** Rendez-vous du suivi du diabète (maquette : consultation diététique, consultation de diabétologie). */
export function seed({ D, ids }: ContexteSeed) {
  inserer('diabete_rendez_vous', { patiente_id: ids.lea, titre: 'Consultation diététique', date: D('2026-11-30'), heure: '14:00', statut: 'confirme' });
  inserer('diabete_rendez_vous', { patiente_id: ids.lea, titre: 'Consultation de diabétologie', date: D('2026-12-03'), heure: '09:30', statut: 'confirme' });
}
