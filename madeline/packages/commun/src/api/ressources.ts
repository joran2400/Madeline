/** Contrat API du module « ressources » (module 6 — maquette Ressources.dc.html). */
import { http } from './client';

export type TypeRessource = 'podcast' | 'article' | 'dietetique' | 'relaxation' | 'demarches';

export type Ressource = {
  id: string;
  type: TypeRessource;
  titre: string;
  /** Libellé de durée tel qu'affiché (« 18 min », « 5 min de lecture », « Fiche pratique »). */
  duree: string;
  /** Contenu audio / vidéo lisible dans le lecteur. */
  audio: boolean;
};

export const LIBELLES_TYPE_RESSOURCE: Record<TypeRessource, string> = {
  podcast: 'Podcast',
  article: 'Article',
  dietetique: 'Diététique',
  relaxation: 'Relaxation',
  demarches: 'Démarches',
};

export const apiRessources = {
  /** Liste des ressources, éventuellement filtrée par type. */
  lister: (type?: TypeRessource) => http.get<Ressource[]>(`/patiente/ressources${type ? `?type=${type}` : ''}`),
};
