/** Contrats API du cœur : connexion, accueil patiente, partage QR code, liste des patientes côté pro. */
import type { CategoriePartage, TypePro } from '../partage';
import { http } from './client';

// ───── Connexion ─────

export type Utilisateur = {
  id: string;
  email: string;
  role: 'patiente' | TypePro;
  prenom: string;
  nom: string;
  structure: string | null;
  patienteId: string | null;
};

export type Session = { jeton: string; utilisateur: Utilisateur };

export const apiAuth = {
  connexion: (email: string, motDePasse: string) => http.post<Session>('/auth/connexion', { email, motDePasse }),
  moi: () => http.get<Utilisateur>('/auth/moi'),
  comptesDemo: () => http.get<{ motDePasse: string; comptes: Record<'patiente' | TypePro, string> }>('/auth/comptes-demo'),
};

// ───── Accueil patiente ─────

export type TacheAccueil = {
  /** Clé stable : 'glycemie:apres_dejeuner' ou 'prise:<traitementId>:<HH:MM>'. */
  cle: string;
  type: 'glycemie' | 'medicament';
  libelle: string;
  detail: string;
  heure: string;
  faite: boolean;
};

export type StatutEtape = 'realise' | 'confirme' | 'prescrit' | 'a_planifier' | 'semble_manquer' | 'a_aborder';

export type RendezVousAccueil = {
  id: string;
  titre: string;
  type: 'consultation' | 'echographie' | 'biologie' | 'vaccination';
  date: string | null;
  dateFin: string | null;
  heure: string | null;
  professionnel: string | null;
  statut: StatutEtape;
};

export type SuggestionIA = {
  id: string;
  fonction: 'organisation' | 'documentaire' | 'suivi' | 'pharmaceutique' | 'coordination' | 'conversationnelle';
  titre: string;
  explication: string;
  source: string;
  libelleAction: string | null;
  libelleResultat: string | null;
  statut: 'en_attente' | 'acceptee' | 'ignoree';
};

export type ContactUrgence = {
  maternite: string;
  numeroInformation: string;
  numeroUrgence: string;
  messageAlerte: string;
};

export type Accueil = {
  patiente: { prenom: string; nom: string; dpa: string };
  taches: TacheAccueil[];
  prochainsRendezVous: RendezVousAccueil[];
  suggestion: SuggestionIA | null;
  notificationsNonLues: number;
  medicamentsPointsAVerifier: number;
  contact: ContactUrgence;
};

export const apiAccueil = {
  lire: () => http.get<Accueil>('/patiente/accueil'),
  basculerTache: (cle: string, faite: boolean) => http.post<{ ok: true }>('/patiente/taches', { cle, faite }),
  contact: () => http.get<ContactUrgence>('/patiente/contact'),
};

// ───── Partage par QR code ─────

export type Partage = {
  id: string;
  code: string;
  typePro: TypePro;
  categories: CategoriePartage[];
  creeLe: string;
  expireLe: string;
  utilise: boolean;
};

export const apiPartage = {
  creer: (typePro: TypePro, categories: CategoriePartage[]) => http.post<Partage>('/patiente/partages', { typePro, categories }),
  actifs: () => http.get<Partage[]>('/patiente/partages'),
  revoquer: (id: string) => http.delete<void>(`/patiente/partages/${id}`),
  journal: () => http.get<{ le: string; ressource: string; role: TypePro; structure: string | null }[]>('/patiente/partages/journal'),
};

// ───── Côté professionnel ─────

export type PatienteListe = {
  id: string;
  prenom: string;
  nom: string;
  initiales: string;
  dpa: string;
  alertesAVerifier: number;
  acces: Partage;
};

export type ContexteClinique = {
  id: string;
  prenom: string;
  nom: string;
  initiales: string;
  dpa: string;
  groupeSanguin: string | null;
  rhesus: 'positif' | 'negatif' | null;
  toxoImmunisee: boolean | null;
  diabeteDepuis: string | null;
  maternite: string | null;
  prochaineConsultation: { date: string; heure: string | null; titre: string } | null;
  acces: { expireLe: string; categories: CategoriePartage[]; typePro: TypePro };
};

export const apiPro = {
  utiliserCode: (code: string) => http.post<Partage & { patienteId: string }>('/pro/acces', { code }),
  patientes: () => http.get<PatienteListe[]>('/pro/patientes'),
  contexte: (patienteId: string) => http.get<ContexteClinique>(`/pro/patientes/${patienteId}/contexte`),
};
