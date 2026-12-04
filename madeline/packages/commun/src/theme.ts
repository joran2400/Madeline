/**
 * Design system Madeline — source : maquette/ecrans/DesignSystem.dc.html.
 * Partagé entre l'application patiente (Expo) et l'espace professionnel (web).
 */

export const couleurs = {
  rose: '#C2336A', // actions
  roseSurvol: '#A82A5B',
  rosePoudre: '#FCE4EC', // surfaces
  roseDoux: '#F3C6D7', // accents
  blush: '#FFF5F7', // fond
  prune: '#3D1F33', // texte
  mauve: '#7A5A6C', // texte secondaire
  mauveFonce: '#5E4352',
  lien: '#B0285F',
  blanc: '#FFFFFF',
  bordure: '#EBCFDB',
  bordureIA: '#E3D9F7',
  anneauInactif: '#D9B8C7',
  fondNote: '#F7EEF2',
  roseClairSurPrune: '#F6E3EB',
  peche: { fond: '#FFEBDD', texte: '#8A3B12' },
} as const;

/** Les statuts gardent toujours le même code couleur (règle du design system). */
export const statuts = {
  /** Proposition de l'IA, sans effet tant qu'une personne ne l'a pas acceptée. */
  ia: { fond: '#EFEAFB', texte: '#553A99' },
  /** Alerte de surveillance : à vérifier par un professionnel, jamais un diagnostic. */
  alerte: { fond: '#FFEFD9', texte: '#7A4100' },
  /** Validé par un professionnel. */
  valide: { fond: '#E2F3EE', texte: '#1D6152' },
  /** Prescrit par l'équipe soignante : l'IA ne peut pas le modifier. */
  prescrit: { fond: '#FCE4EC', texte: '#9C2356' },
  /** Information neutre. */
  info: { fond: '#F3EAEE', texte: '#5E4352' },
} as const;

export type Statut = keyof typeof statuts;

export const rayons = { xl: 24, l: 20, m: 16, s: 14, pilule: 999 } as const;

export const espacements = { xxs: 4, xs: 8, s: 12, m: 16, l: 20, xl: 28 } as const;

/** Cible tactile minimale (accessibilité). */
export const cibleTactile = 44;

/** Écran patiente de référence. */
export const ecranReference = { largeur: 390, hauteur: 844 } as const;

export const ombres = {
  carte: '0px 1px 2px rgba(61,31,51,0.05), 0px 6px 18px rgba(194,51,106,0.08)',
  boutonIcone: '0px 2px 10px rgba(194,51,106,0.10)',
  barreOnglets: '0px -4px 18px rgba(194,51,106,0.10)',
} as const;
