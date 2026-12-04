/** Contrat API du module « pharmacien » (types partagés serveur / clients + fonctions d'appel). */
import { http } from './client';

export type OrigineTraitementPharma = 'prescrit' | 'conseil_officinal' | 'automedication';

export type StatutCrat = 'utilisable' | 'precaution' | 'a_verifier';

/** Fiche de conseil issue du CRAT (Centre de référence sur les agents tératogènes) — https://www.lecrat.fr */
export type FicheCrat = {
  /** Nom de la substance, utilisé pour retrouver la fiche à partir du nom du produit. */
  substance: string;
  statut: StatutCrat;
  grossesse: string;
  allaitement: string;
  conseil: string;
};

/**
 * Référentiel de démonstration (textes de la maquette Pharmacien.dc.html, d'après le CRAT).
 * En production : interrogation du CRAT / de la base ANSM à jour, avec date de consultation.
 */
export const FICHES_CRAT: FicheCrat[] = [
  {
    substance: 'Amoxicilline',
    statut: 'utilisable',
    grossesse: 'Utilisable pendant la grossesse',
    allaitement: "Utilisable pendant l'allaitement",
    conseil: 'Respecter la durée prescrite même si les symptômes disparaissent ; consulter en cas de fièvre ou de douleurs lombaires.',
  },
  { substance: 'Paracétamol', statut: 'utilisable', grossesse: 'Antalgique de référence, quel que soit le terme', allaitement: 'Utilisable', conseil: 'Dose efficace la plus faible, durée la plus courte.' },
  { substance: 'Sulfate ferreux', statut: 'utilisable', grossesse: 'Utilisable', allaitement: 'Utilisable', conseil: 'Prise à distance des antiacides et du thé.' },
  { substance: 'Alginate de sodium', statut: 'utilisable', grossesse: 'Utilisable', allaitement: 'Utilisable', conseil: 'Prendre au moins 2 h après le fer.' },
  { substance: 'Vitamine D', statut: 'utilisable', grossesse: 'Supplémentation selon prescription', allaitement: 'Utilisable', conseil: "Vérifier l'absence de doublon avec un autre complément." },
];

const normaliser = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Fiche CRAT correspondant à un produit (« Amoxicilline 1 g » → fiche Amoxicilline), ou null. */
export function ficheCrat(nomProduit: string): FicheCrat | null {
  const n = normaliser(nomProduit);
  return FICHES_CRAT.find((f) => n.startsWith(normaliser(f.substance))) ?? null;
}

export type TraitementPharma = {
  id: string;
  nom: string;
  posologie: string;
  origine: OrigineTraitementPharma;
  /** Date de début (AAAA-MM-JJ) ou null si imprécise. */
  debut: string | null;
  /** Libellé si la date est imprécise (ex. « Octobre »). */
  libelleDebut: string | null;
  fin: string | null;
  statutCrat: StatutCrat;
  fiche: FicheCrat | null;
};

export type TraitementHistorique = { id: string; nom: string; historique: string | null };

export type TraitementsPharma = {
  enCours: TraitementPharma[];
  historique: TraitementHistorique[];
};

export type StatutVerificationPharma = 'a_verifier' | 'validee' | 'ecartee';

/** Point d'analyse pharmaceutique proposé par l'IA, à valider ou écarter par le pharmacien. */
export type VerificationPharma = {
  id: string;
  type: string;
  titre: string;
  textePro: string;
  source: string;
  niveauPreuve: string;
  miseAJour: string;
  proposition: string | null;
  conclusion: string | null;
  statut: StatutVerificationPharma;
  /** Horodatage ISO de la validation / mise à l'écart. */
  valideLe: string | null;
  /** La décision a été prise par le pharmacien connecté. */
  parVous: boolean;
};

export type TransmissionPharma = {
  /** Ex. « Sage-femme [Nom] », « Dr [Nom] · diabétologue » */
  destinataires: string[];
  /** Nom de la patiente pour le message prérempli (« Mme Martin »). */
  civilite: string;
};

const base = (patienteId: string) => `/pro/pharmacien/patientes/${patienteId}`;

export const apiPharmacien = {
  traitements: (patienteId: string) => http.get<TraitementsPharma>(`${base(patienteId)}/traitements`),
  verifications: (patienteId: string) => http.get<VerificationPharma[]>(`${base(patienteId)}/verifications`),
  valider: (patienteId: string, verificationId: string, conclusion?: string) =>
    http.post<VerificationPharma>(`${base(patienteId)}/verifications/${verificationId}/valider`, { conclusion }),
  ecarter: (patienteId: string, verificationId: string) => http.post<VerificationPharma>(`${base(patienteId)}/verifications/${verificationId}/ecarter`),
  transmission: (patienteId: string) => http.get<TransmissionPharma>(`${base(patienteId)}/transmission`),
  envoyer: (patienteId: string, texte: string) => http.post<{ id: string; creeLe: string }>(`${base(patienteId)}/messages`, { texte }),
};
