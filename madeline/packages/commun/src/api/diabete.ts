/** Contrat API du module « diabete » (types partagés serveur / clients + fonctions d'appel). */
import { http } from './client';

export type MomentGlycemie = 'a_jeun' | 'apres_petit_dejeuner' | 'apres_dejeuner' | 'apres_diner';

/** Moments de mesure, dans l'ordre de la journée. `court` : puce de saisie ; `long` : textes de l'IA de suivi. */
export const MOMENTS_GLYCEMIE: { id: MomentGlycemie; court: string; long: string; apresRepas: boolean }[] = [
  { id: 'a_jeun', court: 'À jeun', long: 'à jeun', apresRepas: false },
  { id: 'apres_petit_dejeuner', court: 'Après petit-déj.', long: 'après le petit-déjeuner', apresRepas: true },
  { id: 'apres_dejeuner', court: 'Après déjeuner', long: 'après le déjeuner', apresRepas: true },
  { id: 'apres_diner', court: 'Après dîner', long: 'après le dîner', apresRepas: true },
];

/** Bornes de saisie acceptées (g/L). */
export const GLYCEMIE_MIN = 0.3;
export const GLYCEMIE_MAX = 4;

/** Objectifs fixés par l'équipe soignante : lecture seule pour la patiente et pour l'IA. */
export type DiabeteObjectifs = {
  aJeunMax: number;
  apresRepasMax: number;
  fixePar: string;
  fixeLe: string;
};

export type DiabeteMesure = {
  id: string;
  date: string;
  heure: string;
  moment: MomentGlycemie;
  valeur: number;
  /** Valeur supérieure ou égale à l'objectif fixé pour ce moment. */
  horsObjectif: boolean;
};

/** Résultat de l'IA de suivi (règles déterministes) : alerte de surveillance, jamais un diagnostic. */
export type DiabeteAnalyse = {
  /** Une tendance justifie une vérification par l'équipe (au moins 2 mesures d'un même moment hors objectif). */
  aSignaler: boolean;
  titre: string;
  texte: string;
  /** Alerte transmise à l'équipe (table `alertes`), si elle existe. */
  alerte: { statut: 'a_verifier' | 'verifiee'; le: string } | null;
};

export type DiabeteRendezVous = {
  id: string;
  titre: string;
  date: string;
  heure: string | null;
  statut: 'confirme' | 'a_planifier';
};

export type DiabeteSynthese = {
  id: string;
  texte: string;
  source: string;
  statut: 'brouillon' | 'validee' | 'envoyee';
  creeLe: string;
};

export type DiabeteSuivi = {
  objectifs: DiabeteObjectifs | null;
  periode: { debut: string; fin: string };
  /** Mesures des 7 derniers jours (aujourd'hui compris), par date puis moment. */
  mesures: DiabeteMesure[];
  analyse: DiabeteAnalyse;
  partage: boolean;
  rendezVous: DiabeteRendezVous[];
  /** Synthèse préparée aujourd'hui, s'il y en a une. */
  synthese: DiabeteSynthese | null;
};

export type DiabeteResultatMesure = {
  mesure: DiabeteMesure;
  message: { type: 'ok' | 'hors_objectif'; texte: string };
  suivi: DiabeteSuivi;
};

export const apiDiabete = {
  lire: () => http.get<DiabeteSuivi>('/patiente/diabete'),
  enregistrerMesure: (moment: MomentGlycemie, valeur: number) =>
    http.post<DiabeteResultatMesure>('/patiente/diabete/glycemies', { moment, valeur }),
  modifierPartage: (partage: boolean) => http.put<DiabeteSuivi>('/patiente/diabete/partage', { partage }),
  preparerSynthese: () => http.post<DiabeteSynthese>('/patiente/diabete/synthese'),
  envoyerSynthese: (id: string) => http.post<DiabeteSynthese>(`/patiente/diabete/synthese/${encodeURIComponent(id)}/envoi`),
};
