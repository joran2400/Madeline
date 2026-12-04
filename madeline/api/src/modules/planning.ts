/**
 * Module 1 — Organisation et planning de la grossesse (Planning.dc.html).
 * Étapes du suivi par trimestre, propositions de l'IA d'organisation, demandes de rendez-vous,
 * préférences de rappels.
 *
 * Règle IA : accepter une proposition n'a JAMAIS d'effet sur une étape (encore moins prescrite) :
 * « Ajouter à mes questions » crée une question pour la prochaine consultation, « Ajouter à mon agenda »
 * enregistre seulement l'acceptation. Une proposition ignorée reste visible par la sage-femme.
 */
import type { FastifyPluginAsync } from 'fastify';
import {
  ajouterJours,
  aujourdhui,
  calculerTerme,
  dateLocale,
  versIso,
  type CreneauPlanning,
  type CreneauxPlanning,
  type DemandeRdvPlanning,
  type EtapePlanning,
  type Planning,
  type PreferencesNotifications,
  type ReponseDemandeRdv,
  type SuggestionIA,
} from '@madeline/commun';
import { executer, inserer, json, tous, un } from '../db.js';
import { ErreurHttp, exigerPatiente, idPatiente } from '../securite.js';
import type { ContexteSeed } from '../seed.js';
import { versSuggestion } from './accueil.js';

const PREFERENCES_DEFAUT: PreferencesNotifications = { consultations: true, echographies: true, biologie: true, vaccinations: true };

const MESSAGE_DEMANDE = 'Demande envoyée. Le rendez-vous sera ajouté après confirmation par le cabinet.';

type LigneEtape = {
  id: string;
  titre: string;
  type: EtapePlanning['type'];
  trimestre: 1 | 2 | 3;
  date: string | null;
  heure: string | null;
  date_fin: string | null;
  libelle_quand: string | null;
  professionnel: string | null;
  statut: EtapePlanning['statut'];
  prescrit: number;
  reservable: number;
};

function lirePreferences(patienteId: string): PreferencesNotifications {
  const p = un<{ preferences_notifications: string }>('SELECT preferences_notifications FROM patientes WHERE id = ?', [patienteId]);
  return { ...PREFERENCES_DEFAUT, ...json<Partial<PreferencesNotifications>>(p?.preferences_notifications, {}) };
}

function derniereDemande(etapeId: string): DemandeRdvPlanning | null {
  const d = un<DemandeRdvPlanning>(
    "SELECT id, creneau, lieu, statut FROM demandes_rdv WHERE etape_id = ? AND statut = 'envoyee' ORDER BY cree_le DESC LIMIT 1",
    [etapeId],
  );
  return d ? { id: d.id, creneau: d.creneau, lieu: d.lieu, statut: d.statut } : null;
}

function versEtape(e: LigneEtape): EtapePlanning {
  return {
    id: e.id,
    titre: e.titre,
    type: e.type,
    trimestre: e.trimestre,
    date: e.date,
    heure: e.heure,
    dateFin: e.date_fin,
    libelleQuand: e.libelle_quand,
    professionnel: e.professionnel,
    statut: e.statut,
    prescrit: !!e.prescrit,
    reservable: !!e.reservable,
    demande: e.reservable ? derniereDemande(e.id) : null,
  };
}

/** Éléments du dossier sur lesquels s'appuie l'IA d'organisation (affichés à la patiente). */
function contexteIA(patienteId: string): string[] {
  const p = un<{ rhesus: string | null; diabete_gestationnel_depuis: string | null; toxo_immunisee: number | null }>(
    'SELECT rhesus, diabete_gestationnel_depuis, toxo_immunisee FROM patientes WHERE id = ?',
    [patienteId],
  );
  const c: string[] = [];
  if (p?.diabete_gestationnel_depuis) c.push('diabète gestationnel');
  if (p?.rhesus === 'negatif') c.push('Rhésus négatif');
  return c;
}

// ───── Créneaux proposés ─────

/** Début (en SA) des mois 2 à 9 — même correspondance que `calculerTerme`. */
const DEBUT_MOIS_SA = [0, 7, 11, 15, 20, 24, 28, 32, 37, 41];

/** Date correspondant à un terme en SA, d'après la DPA (DPA = 40 SA). */
function dateDuTerme(dpa: string, sa: number): Date {
  return ajouterJours(dateLocale(dpa), (sa - 40) * 7);
}

/**
 * Fenêtre de réalisation d'une étape : dates connues, sinon fenêtre en SA (« 30–35 SA », « entre 34 et 38 SA »),
 * sinon mois de grossesse (« 8e mois »), sinon les deux semaines qui viennent (échéance qui semble manquer).
 */
function fenetreEtape(e: LigneEtape, dpa: string): { debut: Date; fin: Date } {
  if (e.date) return { debut: dateLocale(e.date), fin: dateLocale(e.date_fin ?? e.date) };
  const texte = `${e.titre} ${e.libelle_quand ?? ''}`;
  const sa = texte.match(/(\d{1,2})\s*(?:–|-|et)\s*(\d{1,2})\s*SA/);
  if (sa) return { debut: dateDuTerme(dpa, Number(sa[1])), fin: dateDuTerme(dpa, Number(sa[2]) + 1) };
  const mois = texte.match(/(\d)e (?:et \d+e )?mois/);
  if (mois) {
    const n = Number(mois[1]);
    return { debut: dateDuTerme(dpa, DEBUT_MOIS_SA[n - 1]), fin: dateDuTerme(dpa, DEBUT_MOIS_SA[n]) };
  }
  const demain = ajouterJours(aujourdhui(), 1);
  return { debut: demain, fin: ajouterJours(demain, 14) };
}

const LIEUX: Record<EtapePlanning['type'], [string, string]> = {
  echographie: ["Cabinet d'échographie", 'Maternité'],
  consultation: ['Cabinet de sage-femme', 'Maternité'],
  biologie: ['Laboratoire', 'Maternité'],
  vaccination: ['Cabinet de sage-femme', 'Pharmacie'],
};

const HEURES = ['09:15', '14:00', '11:30'];
/** Écart (en jours) entre le début de la fenêtre et chacun des trois créneaux. */
const ECARTS = [0, 3, 8];

/**
 * Trois créneaux répartis dans la fenêtre de l'étape : jours ouvrés, à partir de demain,
 * en évitant les jours où un autre rendez-vous est déjà prévu.
 */
function proposerCreneaux(e: LigneEtape, patienteId: string, dpa: string): CreneauPlanning[] {
  const demain = ajouterJours(aujourdhui(), 1);
  const f = fenetreEtape(e, dpa);
  let debut = f.debut < demain ? demain : f.debut;
  if (f.fin < debut) debut = demain; // fenêtre déjà passée : on propose au plus tôt
  const occupes = new Set(
    tous<{ date: string }>('SELECT date FROM etapes WHERE patiente_id = ? AND date IS NOT NULL AND heure IS NOT NULL', [patienteId]).map((x) => x.date),
  );
  const libre = (d: Date) => d.getDay() !== 0 && d.getDay() !== 6 && !occupes.has(versIso(d));

  const lieux = LIEUX[e.type];
  const creneaux: CreneauPlanning[] = [];
  let precedent: Date | null = null;
  ECARTS.forEach((ecart, i) => {
    let d = ajouterJours(debut, ecart);
    if (precedent && d <= precedent) d = ajouterJours(precedent, 1);
    while (!libre(d)) d = ajouterJours(d, 1);
    precedent = d;
    creneaux.push({ creneau: `${versIso(d)}T${HEURES[i]}`, lieu: lieux[i === 1 ? 1 : 0] });
  });
  return creneaux;
}

function etapeReservable(etapeId: string, patienteId: string): LigneEtape {
  const e = un<LigneEtape>('SELECT * FROM etapes WHERE id = ? AND patiente_id = ?', [etapeId, patienteId]);
  if (!e) throw new ErreurHttp(404, 'Étape introuvable.');
  if (!e.reservable) throw new ErreurHttp(400, "Cette étape ne se réserve pas depuis l'application.");
  return e;
}

function dpaPatiente(patienteId: string): string {
  return un<{ dpa: string }>('SELECT dpa FROM patientes WHERE id = ?', [patienteId])!.dpa;
}

// ───── Propositions de l'IA d'organisation ─────

function suggestionPlanning(id: string, patienteId: string): Record<string, string> {
  const s = un<Record<string, string>>("SELECT * FROM suggestions_ia WHERE id = ? AND patiente_id = ? AND ecran = 'planning'", [id, patienteId]);
  if (!s) throw new ErreurHttp(404, 'Proposition introuvable.');
  if (s.statut !== 'en_attente') throw new ErreurHttp(409, 'Cette proposition a déjà été traitée.');
  return s;
}

/** « Ajouter à mes questions » : la question est rattachée à la prochaine consultation prévue. */
function ajouterQuestion(s: Record<string, string>, patienteId: string) {
  const consultation = un<{ id: string }>(
    `SELECT id FROM etapes WHERE patiente_id = ? AND type = 'consultation' AND statut IN ('confirme','prescrit')
     AND date >= ? ORDER BY date LIMIT 1`,
    [patienteId, versIso(aujourdhui())],
  );
  // « Aborder la vaccination contre la coqueluche le 2 déc. » → « Aborder la vaccination contre la coqueluche »
  const texte = s.titre.replace(/ le (1er|\d{1,2}) \S+\.?$/, '');
  inserer('questions_consultation', { patiente_id: patienteId, texte, etape_id: consultation?.id ?? null, cree_le: new Date().toISOString() });
}

export const routes: FastifyPluginAsync = async (app) => {
  app.get('/patiente/planning', { preHandler: exigerPatiente }, async (req): Promise<Planning> => {
    const id = idPatiente(req);
    const dpa = dpaPatiente(id);
    const etapes = tous<LigneEtape>(
      `SELECT * FROM etapes WHERE patiente_id = ?
       ORDER BY trimestre, rowid -- ordre chronologique du suivi (ordre de saisie)`,
      [id],
    );
    const suggestions = tous<Record<string, string>>(
      "SELECT * FROM suggestions_ia WHERE patiente_id = ? AND ecran = 'planning' ORDER BY cree_le, rowid",
      [id],
    );
    return {
      dpa,
      trimestreCourant: calculerTerme(dpa, aujourdhui()).trimestre,
      contexteIA: contexteIA(id),
      etapes: etapes.map(versEtape),
      suggestions: suggestions.map(versSuggestion),
      preferences: lirePreferences(id),
    };
  });

  app.post<{ Params: { id: string } }>('/patiente/planning/suggestions/:id/accepter', { preHandler: exigerPatiente }, async (req): Promise<SuggestionIA> => {
    const patienteId = idPatiente(req);
    const s = suggestionPlanning(req.params.id, patienteId);
    if (/question/i.test(s.libelle_action ?? '')) ajouterQuestion(s, patienteId);
    // « Ajouter à mon agenda » : seule l'acceptation est enregistrée ; aucune étape n'est modifiée.
    executer("UPDATE suggestions_ia SET statut = 'acceptee', traite_le = ? WHERE id = ?", [new Date().toISOString(), s.id]);
    return versSuggestion({ ...s, statut: 'acceptee' });
  });

  app.post<{ Params: { id: string } }>('/patiente/planning/suggestions/:id/ignorer', { preHandler: exigerPatiente }, async (req): Promise<SuggestionIA> => {
    const s = suggestionPlanning(req.params.id, idPatiente(req));
    // La proposition ignorée reste en base : elle reste visible par la sage-femme.
    executer("UPDATE suggestions_ia SET statut = 'ignoree', traite_le = ? WHERE id = ?", [new Date().toISOString(), s.id]);
    return versSuggestion({ ...s, statut: 'ignoree' });
  });

  app.get<{ Params: { id: string } }>('/patiente/planning/etapes/:id/creneaux', { preHandler: exigerPatiente }, async (req): Promise<CreneauxPlanning> => {
    const patienteId = idPatiente(req);
    const e = etapeReservable(req.params.id, patienteId);
    return { etapeId: e.id, titre: e.titre, creneaux: proposerCreneaux(e, patienteId, dpaPatiente(patienteId)) };
  });

  /** Demande de rendez-vous : envoyée au cabinet ; l'étape n'est pas modifiée tant que le cabinet n'a pas confirmé. */
  app.post<{ Params: { id: string }; Body: Partial<CreneauPlanning> }>(
    '/patiente/planning/etapes/:id/demandes',
    { preHandler: exigerPatiente },
    async (req): Promise<ReponseDemandeRdv> => {
      const patienteId = idPatiente(req);
      const e = etapeReservable(req.params.id, patienteId);
      const { creneau, lieu } = req.body ?? {};
      const propose = proposerCreneaux(e, patienteId, dpaPatiente(patienteId)).find((c) => c.creneau === creneau && c.lieu === lieu);
      if (!propose) throw new ErreurHttp(400, "Ce créneau n'est plus disponible.");

      const maintenant = new Date().toISOString();
      const existante = derniereDemande(e.id);
      let demandeId: string;
      if (existante) {
        // Une seule demande en cours par étape : la nouvelle remplace la précédente.
        executer('UPDATE demandes_rdv SET creneau = ?, lieu = ?, cree_le = ? WHERE id = ?', [propose.creneau, propose.lieu, maintenant, existante.id]);
        demandeId = existante.id;
      } else {
        demandeId = inserer('demandes_rdv', { patiente_id: patienteId, etape_id: e.id, creneau: propose.creneau, lieu: propose.lieu, statut: 'envoyee', cree_le: maintenant });
      }
      return { demande: { id: demandeId, ...propose, statut: 'envoyee' }, message: MESSAGE_DEMANDE };
    },
  );

  app.put<{ Body: Partial<Record<keyof PreferencesNotifications, unknown>> }>(
    '/patiente/planning/preferences',
    { preHandler: exigerPatiente },
    async (req): Promise<PreferencesNotifications> => {
      const id = idPatiente(req);
      const prefs = lirePreferences(id);
      for (const cle of Object.keys(PREFERENCES_DEFAUT) as (keyof PreferencesNotifications)[]) {
        const v = req.body?.[cle];
        if (v === undefined) continue;
        if (typeof v !== 'boolean') throw new ErreurHttp(400, 'Préférence invalide.');
        prefs[cle] = v;
      }
      executer('UPDATE patientes SET preferences_notifications = ? WHERE id = ?', [JSON.stringify(prefs), id]);
      return prefs;
    },
  );
};

/** Données de démo : tout est déjà dans le seed principal (étapes et propositions de la maquette). */
export function seed(_ctx: ContexteSeed) {}
