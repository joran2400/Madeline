import { couleurs, statuts, type TypeRessource } from '@madeline/commun';

/** Tracés et couleurs par type de contenu (maquette Ressources.dc.html). */
export const STYLE_RESSOURCE: Record<TypeRessource, { d: string; fond: string; couleur: string }> = {
  podcast: { d: 'M4 15v-3a8 8 0 0 1 16 0v3M4 15h3v5H4zM17 15h3v5h-3z', fond: statuts.prescrit.fond, couleur: statuts.prescrit.texte },
  article: { d: 'M6 3h8l5 5v13H6zM14 3v5h5M9 13h6M9 17h6', fond: couleurs.peche.fond, couleur: couleurs.peche.texte },
  dietetique: { d: 'M5 19c0-9 6-14 14-14 0 8-5 14-14 14zM5 19l8-8', fond: statuts.valide.fond, couleur: statuts.valide.texte },
  relaxation: { d: 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z', fond: statuts.ia.fond, couleur: statuts.ia.texte },
  demarches: { d: 'M3 10l9-6 9 6M5 10v9M19 10v9M9 10v9M15 10v9M3 21h18', fond: couleurs.peche.fond, couleur: couleurs.peche.texte },
};

/** Durée en secondes d'un contenu audio (« 18 min » → 1080). */
export function dureeSecondes(duree: string): number {
  const m = /(\d+)\s*min/.exec(duree);
  return m ? Number(m[1]) * 60 : 0;
}

/** 412 → « 6:52 ». */
export function minutesSecondes(s: number): string {
  const t = Math.max(0, Math.round(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}
