/**
 * Module 2 — Dossier médical (Dossier.dc.html).
 * Documents classés par l'IA documentaire (catégorie corrigeable par la patiente), informations extraites
 * (le document original fait foi) et synthèse chronologique générée par des règles déterministes,
 * chaque ligne gardant la trace de ses sources (règle IA n° 6).
 */
import type { FastifyPluginAsync } from 'fastify';
import {
  aujourdhui,
  calculerTerme,
  dateLocale,
  estCategorieDocument,
  formaterTerme,
  jourMois,
  versIso,
  type CategorieDocument,
  type DetailDocumentDossier,
  type Dossier,
  type DocumentDossier,
  type InfoExtraiteDossier,
  type LigneSyntheseDossier,
  type SyntheseDossier,
} from '@madeline/commun';
import { executer, inserer, json, tous, un } from '../db.js';
import { ErreurHttp, exigerPatiente, idPatiente } from '../securite.js';
import { reformuler } from '../ia/redaction.js';

type LigneDocument = {
  id: string;
  titre: string;
  categorie: string;
  date: string;
  auteur: string;
  resume: string;
  infos: string;
  classe_par_ia: number;
  categorie_corrigee: number;
  fichier: string | null;
  signale: number;
};

function versDocument(d: LigneDocument): DocumentDossier {
  return {
    id: d.id,
    titre: d.titre,
    categorie: d.categorie as CategorieDocument,
    date: d.date,
    auteur: d.auteur,
    resume: d.resume,
    classeParIA: !!d.classe_par_ia,
    categorieCorrigee: !!d.categorie_corrigee,
    signale: !!d.signale,
    originalDisponible: !!d.fichier,
  };
}

function versInfos(brut: string): InfoExtraiteDossier[] {
  return json<[string, string][]>(brut, []).map(([cle, valeur]) => ({ cle, valeur }));
}

function versDetail(d: LigneDocument): DetailDocumentDossier {
  return { ...versDocument(d), infos: versInfos(d.infos) };
}

/** Minuscules sans accents, pour une recherche tolérante (« hemoglobine » trouve « Hémoglobine »). */
function normaliser(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function documentsDe(patienteId: string): LigneDocument[] {
  return tous<LigneDocument>('SELECT * FROM documents WHERE patiente_id = ? ORDER BY date DESC, rowid ASC', [patienteId]);
}

function lireDocument(patienteId: string, id: string): LigneDocument {
  const d = un<LigneDocument>('SELECT * FROM documents WHERE id = ? AND patiente_id = ?', [id, patienteId]);
  if (!d) throw new ErreurHttp(404, 'Document introuvable.');
  return d;
}

function lireSynthese(patienteId: string): SyntheseDossier | null {
  const s = un<{ id: string; contenu: string; statut: string; cree_le: string }>(
    "SELECT id, contenu, statut, cree_le FROM syntheses WHERE patiente_id = ? AND type = 'dossier' ORDER BY cree_le DESC LIMIT 1",
    [patienteId],
  );
  if (!s) return null;
  return { id: s.id, genereeLe: s.cree_le, statut: s.statut as SyntheseDossier['statut'], lignes: json<LigneSyntheseDossier[]>(s.contenu, []) };
}

// ───── IA documentaire : synthèse chronologique (règles déterministes, sourcées) ─────

/** Libellé court d'un document pour la mention « Source : … ». */
export function libelleSource(titre: string): string {
  const t = titre
    .replace(/^Compte rendu — /, 'CR ')
    .replace(/échographie du (\d)(?:er|e) trimestre/i, 'échographie T$1')
    .replace(/^consultation de /i, '')
    .replace(/^CR consultation de /, 'CR ')
    .replace(/^Consultation prénatale du /, 'Consultation du ')
    .replace(/^Numération formule sanguine$/, 'NFS')
    .replace(/^HGPO.*$/, 'HGPO')
    .replace(/^Ordonnance — .*$/, 'ordonnance');
  return t;
}

const sansParentheses = (s: string) => s.replace(/\s*\(.*\)\s*$/, '');

/** Phrase(s) tirée(s) d'un document à partir de sa catégorie et des informations extraites. */
function phrasesDocument(d: LigneDocument): string[] {
  const infos = new Map(versInfos(d.infos).map((i) => [i.cle, i.valeur]));
  const phrases: string[] = [];
  if (d.categorie === 'analyses') {
    const groupe = infos.get('Groupe sanguin');
    const toxo = infos.get('Toxoplasmose');
    if (groupe || toxo) {
      const parts = [groupe ? `Groupe ${groupe}` : null, toxo ? (/non immunis/i.test(toxo) ? 'non immunisée contre la toxoplasmose' : `toxoplasmose : ${toxo.toLowerCase()}`) : null];
      phrases.push(parts.filter(Boolean).join(', ') + '.');
    }
    const conclusion = infos.get('Conclusion');
    if (conclusion) phrases.push(/\(médecin\)/i.test(conclusion) ? `${sansParentheses(conclusion)} retenu par le médecin.` : `Conclusion : ${conclusion}.`);
    if (d.signale) {
      const hb = infos.get('Hémoglobine');
      phrases.push(hb ? `Hémoglobine à ${hb} signalée par le laboratoire.` : `${d.titre} : résultat signalé par le laboratoire.`);
    }
    if (!phrases.length) phrases.push(`${d.titre} : ${d.resume}.`);
  } else if (d.categorie === 'echographies') {
    const nom = d.titre.match(/échographie du \d(?:er|e) trimestre/i)?.[0] ?? 'Échographie';
    const debut = nom.charAt(0).toUpperCase() + nom.slice(1);
    if (infos.has('Longueur crânio-caudale')) phrases.push(`${debut} réalisée, datation de la grossesse.`);
    else if (infos.has('Périmètre crânien') || infos.has('Poids fœtal estimé')) phrases.push(`${debut} : biométries reportées dans le compte rendu.`);
    else phrases.push(`${debut} réalisée.`);
  } else if (d.categorie === 'ordonnances') {
    const medicament = infos.get('Médicament');
    if (infos.has('Matériel') && /glyc/i.test(d.titre + (infos.get('Matériel') ?? ''))) phrases.push("Mise en place de l'autosurveillance glycémique");
    else if (medicament) phrases.push(`Traitement prescrit : ${medicament.charAt(0).toLowerCase()}${medicament.slice(1)}.`);
    else phrases.push(`${d.titre}.`);
  } else if (d.categorie === 'comptes_rendus') {
    if (infos.has('Objectif à jeun') || infos.has('Objectif 2 h après repas')) phrases.push("objectifs fixés par l'équipe.");
    else phrases.push(`${d.titre} : ${d.resume}.`);
  } else {
    // consultations
    const ta = infos.get('Tension artérielle');
    const hu = infos.get('Hauteur utérine');
    const details = [ta ? `tension ${ta}` : null, hu ? `hauteur utérine ${hu}` : null].filter(Boolean).join(', ');
    phrases.push(details ? `${sansParentheses(d.titre)} : ${details}.` : `${d.titre}.`);
  }
  return phrases;
}

/** Assemble les phrases d'une même date en un texte lisible. */
function assembler(phrases: string[]): string {
  let texte = '';
  for (const p of phrases) {
    if (!texte) texte = p;
    else if (/[.]$/.test(texte)) texte += ' ' + p.charAt(0).toUpperCase() + p.slice(1);
    else texte += ', ' + p;
  }
  if (!/[.]$/.test(texte)) texte += '.';
  return texte;
}

/** Ordre de lecture dans une même journée : conclusions avant les signalements, ordonnances après les comptes rendus. */
const ORDRE_CATEGORIE: Record<string, number> = { analyses: 0, echographies: 1, consultations: 2, ordonnances: 3, comptes_rendus: 4 };

export function construireSynthese(patienteId: string, jour = aujourdhui()): LigneSyntheseDossier[] {
  const p = un<{ dpa: string }>('SELECT dpa FROM patientes WHERE id = ?', [patienteId]);
  if (!p) throw new ErreurHttp(404, 'Patiente introuvable.');
  const docs = documentsDe(patienteId).reverse(); // du plus ancien au plus récent
  const parDate = new Map<string, LigneDocument[]>();
  for (const d of docs) parDate.set(d.date, [...(parDate.get(d.date) ?? []), d]);

  const lignes: LigneSyntheseDossier[] = [];
  let derniereSemaine = -1;
  let premier = true;
  for (const [date, groupe] of [...parDate.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    groupe.sort((a, b) => {
      const ca = a.categorie === 'analyses' ? (a.signale ? 1 : 0) : 0;
      const cb = b.categorie === 'analyses' ? (b.signale ? 1 : 0) : 0;
      return ORDRE_CATEGORIE[a.categorie] - ORDRE_CATEGORIE[b.categorie] || ca - cb;
    });
    const terme = calculerTerme(p.dpa, dateLocale(date));
    const echo = groupe.find((d) => d.categorie === 'echographies');
    const termeEcho = echo ? versInfos(echo.infos).find((i) => i.cle === 'Terme')?.valeur : undefined;
    // Terme : celui du compte rendu d'échographie s'il existe, sinon la semaine d'aménorrhée (affichée une fois par semaine).
    let quandTerme: string | null = null;
    if (echo) quandTerme = termeEcho ?? formaterTerme(terme);
    else if (terme.semaines !== derniereSemaine) quandTerme = `${terme.semaines} SA`;
    derniereSemaine = terme.semaines;

    const phrases = groupe.flatMap(phrasesDocument);
    if (premier) phrases.unshift('Début du suivi.');
    const important = premier || groupe.some((d) => d.signale || versInfos(d.infos).some((i) => i.cle === 'Conclusion'));
    premier = false;

    const sources = [...new Set(groupe.map((d) => libelleSource(d.titre)))].sort((a, b) => Number(a === 'ordonnance') - Number(b === 'ordonnance'));
    lignes.push({
      date,
      quand: quandTerme ? `${jourMois(date)} · ${quandTerme}` : jourMois(date),
      texte: assembler(phrases),
      source: sources.join(', '),
      documentIds: groupe.map((d) => d.id),
      type: important ? 'important' : 'evenement',
    });
  }

  // À venir : prochains rendez-vous datés du planning (confirmés ou prescrits).
  const avenir = tous<{ titre: string; date: string }>(
    `SELECT titre, date FROM etapes WHERE patiente_id = ? AND date IS NOT NULL AND date >= ?
     AND statut IN ('confirme','prescrit') ORDER BY date LIMIT 2`,
    [patienteId, versIso(jour)],
  );
  if (avenir.length) {
    const morceaux = avenir.map((e, i) => {
      const t = sansParentheses(e.titre);
      return `${i === 0 ? t : t.charAt(0).toLowerCase() + t.slice(1)} le ${jourMois(e.date)}`;
    });
    const texteAVenir = morceaux.join(', ');
    lignes.push({ date: null, quand: 'À venir', texte: texteAVenir.endsWith('.') ? texteAVenir : texteAVenir + '.', source: 'Planning', documentIds: [], type: 'a_venir' });
  }
  return lignes;
}

// ───── Routes ─────

export const routes: FastifyPluginAsync = async (app) => {
  /** Liste des documents (filtre par catégorie, recherche texte) + dernière synthèse. */
  app.get<{ Querystring: { categorie?: string; recherche?: string } }>('/patiente/dossier', { preHandler: exigerPatiente }, async (req): Promise<Dossier> => {
    const id = idPatiente(req);
    const { categorie, recherche } = req.query;
    if (categorie && !estCategorieDocument(categorie)) throw new ErreurHttp(400, 'Catégorie inconnue.');
    const tousDocs = documentsDe(id);
    const termes = normaliser(recherche ?? '').split(/\s+/).filter(Boolean);
    const documents = tousDocs
      .filter((d) => !categorie || d.categorie === categorie)
      .filter((d) => {
        if (!termes.length) return true;
        const texte = normaliser([d.titre, d.auteur, d.resume, ...versInfos(d.infos).flatMap((i) => [i.cle, i.valeur])].join(' '));
        return termes.every((t) => texte.includes(t));
      })
      .map(versDocument);
    return { total: tousDocs.length, documents, synthese: lireSynthese(id) };
  });

  /** Détail d'un document avec les informations extraites. */
  app.get<{ Params: { id: string } }>('/patiente/documents/:id', { preHandler: exigerPatiente }, async (req): Promise<DetailDocumentDossier> =>
    versDetail(lireDocument(idPatiente(req), req.params.id)),
  );

  /** Correction par la patiente de la catégorie proposée par l'IA. */
  app.patch<{ Params: { id: string }; Body: { categorie?: string } }>(
    '/patiente/documents/:id/categorie',
    { preHandler: exigerPatiente },
    async (req): Promise<DetailDocumentDossier> => {
      const id = idPatiente(req);
      const doc = lireDocument(id, req.params.id);
      const { categorie } = req.body ?? {};
      if (!estCategorieDocument(categorie)) throw new ErreurHttp(400, 'Catégorie inconnue.');
      executer('UPDATE documents SET categorie = ?, categorie_corrigee = 1 WHERE id = ? AND patiente_id = ?', [categorie, doc.id, id]);
      return versDetail(lireDocument(id, doc.id));
    },
  );

  /** Génère (ou régénère) la synthèse chronologique « IA documentaire ». Brouillon, étiqueté IA, sourcé. */
  app.post('/patiente/dossier/synthese', { preHandler: exigerPatiente }, async (req): Promise<SyntheseDossier> => {
    const id = idPatiente(req);
    const lignes = construireSynthese(id);
    // IA documentaire : rédaction de la chronologie (chiffres et dates vérifiés, sinon texte des règles).
    const r = await reformuler('synthèse du dossier', 'la patiente elle-même (langage simple, phrases courtes, sans jargon)', lignes.map((l) => l.texte));
    lignes.forEach((l, i) => {
      if (r.ia[i]) Object.assign(l, { texte: r.textes[i], redaction: r.redaction });
    });
    inserer('syntheses', { patiente_id: id, type: 'dossier', contenu: lignes, generee_par: 'ia', statut: 'brouillon', cree_le: new Date().toISOString() });
    return lireSynthese(id)!;
  });
};
