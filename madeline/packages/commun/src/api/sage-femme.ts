/**
 * Contrat API du module « sage-femme » (maquette SageFemme.dc.html).
 * Toutes les routes sont sous /pro/patientes/:id/sage-femme/… et exigent un accès QR code valide
 * couvrant la catégorie concernée ; une catégorie non partagée répond 403.
 */
import type { CategoriePartage } from '../partage';
import { http } from './client';
import type { StatutEtape } from './coeur';

// ───── Vue globale ─────

export type VueGlobaleSageFemme = {
  /** false : terme, groupe, diabète… non partagés par la patiente (champs à null). */
  contextePartage: boolean;
  dpa: string | null;
  groupeSanguin: string | null;
  rhesus: 'positif' | 'negatif' | null;
  toxoImmunisee: boolean | null;
  /** Date de début du diabète gestationnel, null si aucun. */
  diabeteDepuis: string | null;
  maternite: string | null;
  /** null si aucune consultation à venir ; non renseignée si le planning n'est pas partagé. */
  prochaineConsultation: { date: string; heure: string | null; titre: string } | null;
  planningPartage: boolean;
  /** Catégories partagées par la patiente (tous accès valides confondus). */
  categories: CategoriePartage[];
};

// ───── Alertes de surveillance (jamais un diagnostic) ─────

export type IconeAlerteSageFemme = 'goutte' | 'flacon' | 'gelule' | 'calendrier';

export type AlerteSageFemme = {
  id: string;
  titre: string;
  texte: string;
  /** 'IA de suivi' | 'Signalé par le biologiste' | 'IA pharmaceutique' | "IA d'organisation" */
  origine: string;
  categorie: CategoriePartage;
  icone: IconeAlerteSageFemme;
  statut: 'a_verifier' | 'verifiee';
  verifiePar: string | null;
  verifieParMoi: boolean;
  verifieLe: string | null;
};

export type AlertesSageFemme = {
  alertes: AlerteSageFemme[];
  /** Alertes masquées car leur catégorie n'est pas partagée. */
  masquees: number;
};

// ───── Synthèse de coordination (brouillon IA validé par la sage-femme) ─────

export type BlocSyntheseSageFemme = {
  titre: string;
  texte: string;
  source: string;
  /** Catégories de données utilisées pour ce bloc. */
  categories: CategoriePartage[];
};

export type SyntheseSageFemme = {
  id: string;
  /** Date de la consultation visée (null si inconnue). */
  consultationLe: string | null;
  blocs: BlocSyntheseSageFemme[];
  statut: 'brouillon' | 'validee';
  modifiee: boolean;
  valideePar: string | null;
  valideeLe: string | null;
  /** Document ajouté au dossier lors de la validation. */
  documentId: string | null;
  creeLe: string;
};

// ───── Examens et rendez-vous ─────

export type ExamenSageFemme = {
  id: string;
  titre: string;
  type: 'consultation' | 'echographie' | 'biologie' | 'vaccination';
  date: string | null;
  heure: string | null;
  dateFin: string | null;
  libelleQuand: string | null;
  /** Terme à la date (ex. « 25 SA »), ou fenêtre (« 32–34 SA ») ; null si contexte non partagé. */
  terme: string | null;
  statut: StatutEtape;
  prescrit: boolean;
};

// ───── Mesures fœtales validées ─────

export type MesureFoetaleSageFemme = {
  id: string;
  date: string;
  saSemaines: number;
  saJours: number;
  pc: number | null;
  pa: number | null;
  lf: number | null;
  lcc: number | null;
  epf: number | null;
  /** Compte rendu source (fait foi). */
  document: string;
};

// ───── Résultats et comptes rendus ─────

export type DocumentSageFemme = {
  id: string;
  titre: string;
  categorie: 'comptes_rendus' | 'analyses' | 'echographies' | 'ordonnances' | 'consultations';
  date: string;
  auteur: string;
  resume: string;
  infos: [string, string][];
  signale: boolean;
};

export type DocumentsSageFemme = {
  documents: DocumentSageFemme[];
  /** Catégories de documents non partagées par la patiente. */
  nonPartagees: CategoriePartage[];
};

export type ReponseRechercheSageFemme = {
  /** Toujours « IA documentaire ». */
  fonction: 'documentaire';
  trouve: boolean;
  reponse: string;
  /** Documents sources, ou « — ». */
  source: string;
};

// ───── Coordination ─────

export type MessageCoordinationSageFemme = {
  id: string;
  auteur: string;
  deMoi: boolean;
  texte: string;
  creeLe: string;
};

export type CoordinationSageFemme = {
  equipe: { libelle: string; role: string }[];
  messages: MessageCoordinationSageFemme[];
};

// ───── Information et urgence ─────

export type NumerosUrgenceSageFemme = {
  maternite: string;
  /** Urgence vitale (15), non modifiable. */
  numeroUrgence: string;
  /** Maternité 24 h/24 : affiché dans l'application de la patiente. */
  numeroMaternite: string;
  /** Information · sage-femme (numéro du cabinet). */
  numeroCabinet: string | null;
  modifieLe: string | null;
};

const base = (patienteId: string) => `/pro/patientes/${patienteId}/sage-femme`;

export const apiSageFemme = {
  vue: (patienteId: string) => http.get<VueGlobaleSageFemme>(`${base(patienteId)}/vue`),
  alertes: (patienteId: string) => http.get<AlertesSageFemme>(`${base(patienteId)}/alertes`),
  verifierAlerte: (patienteId: string, alerteId: string) => http.post<AlerteSageFemme>(`${base(patienteId)}/alertes/${alerteId}/verifier`),
  synthese: (patienteId: string) => http.get<SyntheseSageFemme | null>(`${base(patienteId)}/synthese`),
  preparerSynthese: (patienteId: string) => http.post<SyntheseSageFemme>(`${base(patienteId)}/synthese`),
  modifierSynthese: (patienteId: string, syntheseId: string, blocs: { titre: string; texte: string }[]) =>
    http.put<SyntheseSageFemme>(`${base(patienteId)}/synthese/${syntheseId}`, { blocs }),
  validerSynthese: (patienteId: string, syntheseId: string) => http.post<SyntheseSageFemme>(`${base(patienteId)}/synthese/${syntheseId}/valider`),
  examens: (patienteId: string) => http.get<ExamenSageFemme[]>(`${base(patienteId)}/examens`),
  mesures: (patienteId: string) => http.get<MesureFoetaleSageFemme[]>(`${base(patienteId)}/mesures`),
  documents: (patienteId: string) => http.get<DocumentsSageFemme>(`${base(patienteId)}/documents`),
  rechercher: (patienteId: string, question: string) => http.post<ReponseRechercheSageFemme>(`${base(patienteId)}/recherche`, { question }),
  coordination: (patienteId: string) => http.get<CoordinationSageFemme>(`${base(patienteId)}/coordination`),
  envoyerMessage: (patienteId: string, texte: string) => http.post<MessageCoordinationSageFemme>(`${base(patienteId)}/coordination`, { texte }),
  numeros: (patienteId: string) => http.get<NumerosUrgenceSageFemme>(`${base(patienteId)}/urgence`),
  modifierNumeros: (patienteId: string, numeros: { numeroMaternite: string; numeroCabinet: string }) =>
    http.put<NumerosUrgenceSageFemme>(`${base(patienteId)}/urgence`, numeros),
};

/** Questions rapides de la recherche documentaire (maquette). */
export const QUESTIONS_RAPIDES_SAGE_FEMME = ['Dernière hémoglobine ?', 'Statut toxoplasmose ?', 'Objectifs glycémiques ?'] as const;
