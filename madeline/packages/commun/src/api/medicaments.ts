/** Contrat API du module « medicaments » (types partagés serveur / clients + fonctions d'appel). */
import { http } from './client';

export type OrigineTraitement = 'prescrit' | 'conseil_officinal' | 'automedication';

export const LIBELLES_ORIGINE_TRAITEMENT: Record<OrigineTraitement, string> = {
  prescrit: 'Prescrit',
  conseil_officinal: 'Conseil officinal',
  automedication: 'Automédication',
};

/** Rappel de prise du jour (depuis `traitements.horaires`). Cocher = enregistrer une prise. */
export type MedicamentsRappel = {
  traitementId: string;
  nom: string;
  heure: string;
  /** Ex. « 1 comprimé · prescrit · jour 2 sur 7 ». */
  detail: string;
  faite: boolean;
};

/** Point vérifié par l'IA pharmaceutique : sourcé, niveau de preuve affiché, conclusion validée par le pharmacien. */
export type MedicamentsVerification = {
  id: string;
  type: string;
  titre: string;
  texte: string;
  source: string;
  niveauPreuve: string;
  miseAJour: string;
  statut: 'a_verifier' | 'validee';
  /** Conclusion du pharmacien (null tant qu'il n'a pas validé). */
  conclusion: string | null;
  validePar: string | null;
  valideLe: string | null;
};

export type MedicamentsTraitement = {
  id: string;
  nom: string;
  posologie: string;
  origine: OrigineTraitement;
  /** Informations issues du CRAT (null : à vérifier avec le pharmacien). */
  infoGrossesse: string | null;
  infoAllaitement: string | null;
};

export type MedicamentsHistorique = {
  id: string;
  nom: string;
  detail: string;
  etat: 'termine' | 'ponctuel';
};

export type Medicaments = {
  date: string;
  rappels: MedicamentsRappel[];
  verifications: MedicamentsVerification[];
  traitements: MedicamentsTraitement[];
  historique: MedicamentsHistorique[];
};

export const URL_CRAT = 'https://www.lecrat.fr';

export const apiMedicaments = {
  lire: () => http.get<Medicaments>('/patiente/medicaments'),
  basculerPrise: (traitementId: string, heure: string, faite: boolean) =>
    http.post<{ ok: true }>('/patiente/medicaments/prises', { traitementId, heure, faite }),
  /** Médicament ou complément pris sans ordonnance, à vérifier avec le pharmacien. */
  ajouter: (nom: string, posologie: string) => http.post<MedicamentsTraitement>('/patiente/medicaments/traitements', { nom, posologie }),
};
