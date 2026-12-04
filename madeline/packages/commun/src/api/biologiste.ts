/** Contrat API du module « biologiste » (types partagés serveur / clients + fonctions d'appel). */
import type { CategoriePartage } from '../partage';
import { http } from './client';

export type StatutPrescriptionAnalyse = 'en_cours' | 'resultat_valide' | 'transmis';

export type PrescriptionAnalyse = {
  id: string;
  analyse: string;
  prescripteur: string;
  /** AAAA-MM-JJ */
  prescriteLe: string;
  statut: StatutPrescriptionAnalyse;
  transmisLe: string | null;
};

export type DestinataireBiologie = 'sage_femme' | 'patiente' | 'diabetologue';

export const DESTINATAIRES_BIOLOGIE: { id: DestinataireBiologie; libelle: string }[] = [
  { id: 'sage_femme', libelle: 'Sage-femme' },
  { id: 'patiente', libelle: 'Patiente' },
  { id: 'diabetologue', libelle: 'Diabétologue' },
];

export type ResultatBiologie = {
  id: string;
  prescriptionId: string | null;
  libelle: string;
  /** Date du prélèvement / de la validation (AAAA-MM-JJ). */
  date: string;
  valeur: string;
  statut: 'valide' | 'transmis';
  destinataires: DestinataireBiologie[];
  /** Horodatage ISO de la transmission. */
  transmisLe: string | null;
  /** Un signalement « à vérifier » est en attente pour ce résultat. */
  signale: boolean;
};

export type SignalementBiologie = {
  id: string;
  titre: string;
  texte: string;
  statut: 'en_attente' | 'communique';
  /** Horodatage ISO */
  creeLe: string;
};

/** Point de contrôle « Fiabilité du suivi biologique » (règles déterministes, étiquetées IA documentaire). */
export type ControleFiabilite = {
  niveau: 'ok' | 'a_noter';
  titre: string;
  detail: string;
};

export type BiologieAnalyses = {
  prescriptions: PrescriptionAnalyse[];
  resultats: ResultatBiologie[];
  signalements: SignalementBiologie[];
  fiabilite: ControleFiabilite[];
};

export type BiologieContexte = {
  dpa: string;
  groupeSanguin: string | null;
  rhesus: 'positif' | 'negatif' | null;
  toxoImmunisee: boolean | null;
  diabeteDepuis: string | null;
  /** Injection anti-D prévue (date AAAA-MM-JJ), si prescrite. */
  antiD: { date: string | null; libelle: string | null } | null;
  /** Traitements ayant une incidence sur l'interprétation biologique — null si la catégorie n'est pas partagée. */
  traitements: string[] | null;
  /** Catégories partagées par la patiente avec ce professionnel. */
  categories: CategoriePartage[];
};

const base = (patienteId: string) => `/pro/biologiste/patientes/${patienteId}`;

export const apiBiologiste = {
  analyses: (patienteId: string) => http.get<BiologieAnalyses>(`${base(patienteId)}/analyses`),
  contexte: (patienteId: string) => http.get<BiologieContexte>(`${base(patienteId)}/contexte`),
  transmettre: (patienteId: string, resultatId: string, destinataires: DestinataireBiologie[]) =>
    http.post<ResultatBiologie>(`${base(patienteId)}/resultats/${resultatId}/transmettre`, { destinataires }),
  signaler: (patienteId: string, resultatId: string) => http.post<SignalementBiologie>(`${base(patienteId)}/signalements`, { resultatId }),
};
