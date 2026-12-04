/** Contrat API du module « planning » (types partagés serveur / clients + fonctions d'appel). */
import { http } from './client';
import type { RendezVousAccueil, StatutEtape, SuggestionIA } from './coeur';

export type TypeEtapePlanning = RendezVousAccueil['type'];

/** Demande de rendez-vous envoyée au cabinet (le rendez-vous n'est ajouté qu'après sa confirmation). */
export type DemandeRdvPlanning = {
  id: string;
  /** Horodatage local proposé : 'AAAA-MM-JJTHH:MM'. */
  creneau: string;
  lieu: string;
  statut: 'envoyee' | 'confirmee' | 'refusee';
};

export type EtapePlanning = {
  id: string;
  titre: string;
  type: TypeEtapePlanning;
  trimestre: 1 | 2 | 3;
  date: string | null;
  heure: string | null;
  /** Fin de fenêtre (ex. échographie à planifier entre deux dates). */
  dateFin: string | null;
  /** Libellé libre quand il n'y a pas de date (ex. « 8e mois »). */
  libelleQuand: string | null;
  professionnel: string | null;
  statut: StatutEtape;
  /** Élément du calendrier prescrit : jamais modifié par l'IA. */
  prescrit: boolean;
  /** Bouton « Prendre rendez-vous ». */
  reservable: boolean;
  /** Dernière demande de rendez-vous en cours pour cette étape. */
  demande: DemandeRdvPlanning | null;
};

export type PreferencesNotifications = {
  consultations: boolean;
  echographies: boolean;
  biologie: boolean;
  vaccinations: boolean;
};

export type Planning = {
  dpa: string;
  /** Trimestre en cours, calculé depuis la DPA et la date du jour. */
  trimestreCourant: 1 | 2 | 3;
  /** Éléments du dossier pris en compte par l'IA d'organisation (ex. « diabète gestationnel »). */
  contexteIA: string[];
  etapes: EtapePlanning[];
  /** Propositions de l'IA d'organisation (toutes, y compris acceptées ou ignorées). */
  suggestions: SuggestionIA[];
  preferences: PreferencesNotifications;
};

export type CreneauPlanning = {
  /** Horodatage local : 'AAAA-MM-JJTHH:MM'. */
  creneau: string;
  lieu: string;
};

export type CreneauxPlanning = { etapeId: string; titre: string; creneaux: CreneauPlanning[] };

export type ReponseDemandeRdv = { demande: DemandeRdvPlanning; message: string };

export const apiPlanning = {
  lire: () => http.get<Planning>('/patiente/planning'),
  accepterSuggestion: (id: string) => http.post<SuggestionIA>(`/patiente/planning/suggestions/${id}/accepter`),
  ignorerSuggestion: (id: string) => http.post<SuggestionIA>(`/patiente/planning/suggestions/${id}/ignorer`),
  creneaux: (etapeId: string) => http.get<CreneauxPlanning>(`/patiente/planning/etapes/${etapeId}/creneaux`),
  demanderRdv: (etapeId: string, c: CreneauPlanning) => http.post<ReponseDemandeRdv>(`/patiente/planning/etapes/${etapeId}/demandes`, c),
  modifierPreferences: (p: Partial<PreferencesNotifications>) => http.put<PreferencesNotifications>('/patiente/planning/preferences', p),
};
