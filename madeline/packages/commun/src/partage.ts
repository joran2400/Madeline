/** Catégories partageables par QR code (maquette Partage.dc.html et DesignSystem.dc.html). */
export const CATEGORIES_PARTAGE = [
  { id: 'comptes_rendus', titre: 'Comptes rendus médicaux', sousTitre: 'Consultations, diabétologie' },
  { id: 'analyses', titre: "Résultats d'analyses", sousTitre: 'Biologie de la grossesse' },
  { id: 'echographies', titre: 'Échographies et mesures', sousTitre: 'Images et biométries' },
  { id: 'traitements', titre: 'Ordonnances et traitements', sousTitre: 'Prescriptions, médicaments' },
  { id: 'glycemies', titre: 'Glycémies', sousTitre: 'Mesures et synthèses' },
  { id: 'planning', titre: 'Planning et rendez-vous', sousTitre: 'Examens réalisés et à venir' },
  { id: 'contexte', titre: 'Contexte clinique utile', sousTitre: 'Terme, groupe sanguin, diabète' },
] as const;

export type CategoriePartage = (typeof CATEGORIES_PARTAGE)[number]['id'];

export type TypePro = 'sage_femme' | 'biologiste' | 'pharmacien';

export const LIBELLES_PRO: Record<TypePro, string> = {
  sage_femme: 'Sage-femme',
  biologiste: 'Biologiste',
  pharmacien: 'Pharmacien',
};

/** Catégories cochées par défaut selon le professionnel (la patiente peut les modifier). */
export const CATEGORIES_PAR_DEFAUT: Record<TypePro, CategoriePartage[]> = {
  sage_femme: ['comptes_rendus', 'analyses', 'echographies', 'traitements', 'glycemies', 'planning', 'contexte'],
  biologiste: ['analyses', 'traitements', 'contexte'],
  pharmacien: ['traitements', 'contexte'],
};

/** Durée de validité d'un QR code (règle CLAUDE.md : 24 h). */
export const DUREE_ACCES_HEURES = 24;

/** Catégorie de partage correspondant à une catégorie de document du dossier. */
export const CATEGORIE_PARTAGE_DOCUMENT = {
  comptes_rendus: 'comptes_rendus',
  consultations: 'comptes_rendus',
  analyses: 'analyses',
  echographies: 'echographies',
  ordonnances: 'traitements',
} as const satisfies Record<string, CategoriePartage>;
