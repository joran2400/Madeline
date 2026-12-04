/**
 * Contrat API du module « bebe » (Bebe.dc.html).
 * Règle non négociable : la croissance fœtale s'appuie uniquement sur les mesures VALIDÉES des comptes rendus
 * et sur les courbes de référence — jamais sur une estimation calculée à partir d'une image.
 */
import { http } from './client';

export type ImageEcho = {
  id: string;
  /** Ex. « Écho T2 ». */
  libelle: string;
  date: string;
  /** Ex. « 22 SA + 3 j » (terme reporté dans le compte rendu). */
  terme: string;
  documentId: string | null;
  /** Une image a été transmise par le cabinet d'échographie (sinon : vignette d'illustration). */
  imageDisponible: boolean;
};

/** Mesures validées extraites d'un compte rendu d'échographie (mm, EPF en g). */
export type MesureFoetale = {
  id: string;
  documentId: string;
  /** Titre du compte rendu source. */
  source: string;
  date: string;
  saSemaines: number;
  saJours: number;
  pc: number | null;
  pa: number | null;
  lf: number | null;
  lcc: number | null;
  epf: number | null;
};

export type EstimationsBebe = {
  /** Poids fœtal estimé (g) reporté dans le dernier compte rendu validé qui en contient un. */
  epf: number | null;
  /** Mesure source (compte rendu) des estimations. */
  source: MesureFoetale | null;
};

export type ProchaineEchoBebe = { titre: string; date: string | null; dateFin: string | null; libelleQuand: string | null };

export type Bebe = {
  /** Date prévue d'accouchement : le terme du jour est recalculé côté écran. */
  dpa: string;
  /** Images transmises, de la plus récente à la plus ancienne. */
  images: ImageEcho[];
  estimations: EstimationsBebe;
  /** Mesures validées, de la plus récente à la plus ancienne. */
  mesures: MesureFoetale[];
  /** Prochaine échographie prévue au planning. */
  prochaineEcho: ProchaineEchoBebe | null;
};

export const apiBebe = {
  lire: () => http.get<Bebe>('/patiente/bebe'),
  images: () => http.get<ImageEcho[]>('/patiente/bebe/images'),
  mesures: () => http.get<MesureFoetale[]>('/patiente/bebe/mesures'),
};

// ───── Courbes de référence (10e–90e percentile), reprises de la maquette ─────

export type CleCourbeBebe = 'PC' | 'PA' | 'LF' | 'EPF';

export type CourbeReferenceBebe = {
  nom: string;
  unite: 'mm' | 'g';
  /** Haut de l'axe des ordonnées. */
  max: number;
  /** 10e et 90e percentiles aux termes `SA_REFERENCE_BEBE`. */
  bas: number[];
  haut: number[];
  champ: 'pc' | 'pa' | 'lf' | 'epf';
};

/** Termes (SA) des points des courbes de référence. */
export const SA_REFERENCE_BEBE = [12, 16, 20, 24, 28, 32, 36, 40] as const;

export const COURBES_REFERENCE_BEBE: Record<CleCourbeBebe, CourbeReferenceBebe> = {
  PC: { nom: 'Périmètre crânien', unite: 'mm', max: 380, champ: 'pc', bas: [65, 115, 165, 205, 245, 280, 305, 320], haut: [80, 135, 185, 230, 270, 305, 335, 355] },
  PA: { nom: 'Périmètre abdominal', unite: 'mm', max: 380, champ: 'pa', bas: [50, 95, 140, 180, 220, 255, 290, 320], haut: [65, 115, 160, 205, 250, 290, 330, 365] },
  LF: { nom: 'Longueur fémorale', unite: 'mm', max: 85, champ: 'lf', bas: [6, 18, 30, 40, 49, 57, 64, 70], haut: [10, 23, 35, 46, 55, 63, 71, 78] },
  EPF: { nom: 'Poids fœtal estimé', unite: 'g', max: 4000, champ: 'epf', bas: [10, 90, 290, 560, 950, 1500, 2300, 2900], haut: [25, 130, 380, 740, 1250, 1950, 2900, 3800] },
};

/**
 * Taille moyenne de référence (cm, tête-talons) selon le terme, à partir de 20 SA.
 * Repère issu des courbes de référence (pas une mesure de l'échographie, pas un calcul sur image).
 */
const TAILLE_REFERENCE_CM: [sa: number, cm: number][] = [
  [20, 25.6], [22, 27.8], [24, 30], [26, 35.6], [28, 37.6], [30, 39.9], [32, 42.4], [34, 45], [36, 47.4], [38, 49.8], [40, 51.2],
];

/** Taille de référence au terme donné (interpolée), null avant 20 SA. */
export function tailleReferenceCm(saSemaines: number, saJours = 0): number | null {
  const sa = saSemaines + saJours / 7;
  if (sa < 20 || sa > 41) return null;
  for (let i = 0; i < TAILLE_REFERENCE_CM.length - 1; i++) {
    const [a, ta] = TAILLE_REFERENCE_CM[i];
    const [b, tb] = TAILLE_REFERENCE_CM[i + 1];
    if (sa >= a && sa <= b) return ta + ((tb - ta) * (sa - a)) / (b - a);
  }
  return TAILLE_REFERENCE_CM[TAILLE_REFERENCE_CM.length - 1][1];
}
