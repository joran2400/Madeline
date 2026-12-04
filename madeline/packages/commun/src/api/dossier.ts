/** Contrat API du module « dossier » (Dossier.dc.html) : documents, informations extraites, synthèse chronologique. */
import { http } from './client';

export const CATEGORIES_DOCUMENT = [
  { id: 'comptes_rendus', libelle: 'Comptes rendus' },
  { id: 'analyses', libelle: 'Analyses' },
  { id: 'echographies', libelle: 'Échographies' },
  { id: 'ordonnances', libelle: 'Ordonnances' },
  { id: 'consultations', libelle: 'Consultations' },
] as const;

export type CategorieDocument = (typeof CATEGORIES_DOCUMENT)[number]['id'];

export function libelleCategorieDocument(c: CategorieDocument): string {
  return CATEGORIES_DOCUMENT.find((x) => x.id === c)?.libelle ?? c;
}

export function estCategorieDocument(c: unknown): c is CategorieDocument {
  return CATEGORIES_DOCUMENT.some((x) => x.id === c);
}

export type DocumentDossier = {
  id: string;
  titre: string;
  categorie: CategorieDocument;
  date: string;
  auteur: string;
  /** Information clé affichée dans la liste (extraite par l'IA documentaire). */
  resume: string;
  /** Catégorie attribuée automatiquement par l'IA documentaire. */
  classeParIA: boolean;
  /** La patiente a corrigé la catégorie proposée par l'IA. */
  categorieCorrigee: boolean;
  /** Résultat signalé par le laboratoire. */
  signale: boolean;
  /** Un fichier original (PDF / image) est disponible. Le document original fait foi. */
  originalDisponible: boolean;
};

export type InfoExtraiteDossier = { cle: string; valeur: string };

export type DetailDocumentDossier = DocumentDossier & {
  /** Informations extraites automatiquement : en cas de doute, le document original fait foi. */
  infos: InfoExtraiteDossier[];
};

/** Une ligne de la synthèse chronologique, toujours sourcée. */
export type LigneSyntheseDossier = {
  /** Date de l'événement (AAAA-MM-JJ), null pour « À venir ». */
  date: string | null;
  /** Libellé affiché, ex. « 21 août · 12 SA + 4 j » ou « À venir ». */
  quand: string;
  texte: string;
  /** Libellé court des sources, ex. « HGPO, NFS » ou « Planning ». */
  source: string;
  /** Documents sources (vide pour une ligne issue du planning). */
  documentIds: string[];
  type: 'important' | 'evenement' | 'a_venir';
};

export type SyntheseDossier = {
  id: string;
  /** Horodatage ISO de génération. */
  genereeLe: string;
  /** Brouillon tant qu'un professionnel ne l'a pas validée. */
  statut: 'brouillon' | 'validee' | 'envoyee';
  lignes: LigneSyntheseDossier[];
};

export type Dossier = {
  /** Nombre total de documents du dossier (sans filtre). */
  total: number;
  /** Documents correspondant au filtre / à la recherche, du plus récent au plus ancien. */
  documents: DocumentDossier[];
  /** Dernière synthèse générée, null si aucune. */
  synthese: SyntheseDossier | null;
};

export type FiltreDossier = { categorie?: CategorieDocument | null; recherche?: string };

function requeteFiltre(f: FiltreDossier = {}): string {
  const p: string[] = [];
  if (f.categorie) p.push(`categorie=${encodeURIComponent(f.categorie)}`);
  if (f.recherche?.trim()) p.push(`recherche=${encodeURIComponent(f.recherche.trim())}`);
  return p.length ? `?${p.join('&')}` : '';
}

export const apiDossier = {
  lire: (filtre?: FiltreDossier) => http.get<Dossier>(`/patiente/dossier${requeteFiltre(filtre)}`),
  document: (id: string) => http.get<DetailDocumentDossier>(`/patiente/documents/${encodeURIComponent(id)}`),
  corrigerCategorie: (id: string, categorie: CategorieDocument) =>
    http.patch<DetailDocumentDossier>(`/patiente/documents/${encodeURIComponent(id)}/categorie`, { categorie }),
  genererSynthese: () => http.post<SyntheseDossier>('/patiente/dossier/synthese'),
};
