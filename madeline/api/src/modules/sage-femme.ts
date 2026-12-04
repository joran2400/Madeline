/**
 * Module « sage-femme » (maquette SageFemme.dc.html).
 * Toutes les routes : /pro/patientes/:id/sage-femme/…, réservées aux sages-femmes, et chaque donnée
 * passe par `verifierAccesPro` avec sa catégorie (accès QR code valide + catégorie partagée + journal).
 *
 * IA de coordination : aucune IA générative. La synthèse est produite par des règles déterministes
 * à partir des seules données autorisées, chaque bloc garde sa source, et elle reste un brouillon
 * sans effet tant que la sage-femme ne l'a pas validée.
 */
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import {
  CATEGORIE_PARTAGE_DOCUMENT,
  aujourdhui,
  calculerTerme,
  dateLocale,
  decimal,
  formaterTerme,
  jjmm,
  jourMois,
  versIso,
  type AlerteSageFemme,
  type BlocSyntheseSageFemme,
  type CategoriePartage,
  type CoordinationSageFemme,
  type DocumentSageFemme,
  type ExamenSageFemme,
  type MesureFoetaleSageFemme,
  type MessageCoordinationSageFemme,
  type NumerosUrgenceSageFemme,
  type ReponseRechercheSageFemme,
  type SyntheseSageFemme,
  type VueGlobaleSageFemme,
} from '@madeline/commun';
import { executer, inserer, json, tous, un } from '../db.js';
import { accesProSiAutorise, ErreurHttp, exigerPro, verifierAccesPro } from '../securite.js';
import type { ContexteSeed } from '../seed.js';
import { reformuler } from '../ia/redaction.js';
import { rechercherParIA } from '../ia/recherche.js';

const SF = { preHandler: exigerPro('sage_femme') };
type P = { Params: { id: string } };

// ───────────── Accès ─────────────

/** Catégories partagées par la patiente avec ce professionnel (accès valides fusionnés), sans journaliser. */
function categoriesPartagees(req: FastifyRequest, patienteId: string): CategoriePartage[] {
  const lignes = tous<{ categories: string }>(
    'SELECT categories FROM acces WHERE patiente_id = ? AND pro_id = ? AND revoque = 0 AND expire_le > ?',
    [patienteId, req.user.sub, new Date().toISOString()],
  );
  return [...new Set(lignes.flatMap((l) => json<CategoriePartage[]>(l.categories, [])))];
}

/** Au moins un accès valide (données transverses : alertes, coordination). Journalise via la 1re catégorie. */
function exigerUnAcces(req: FastifyRequest, patienteId: string): CategoriePartage[] {
  const cats = categoriesPartagees(req, patienteId);
  if (!cats.length) throw new ErreurHttp(403, 'Aucun accès valide : demandez à la patiente de générer un nouveau QR code.');
  verifierAccesPro(req, patienteId, cats[0]);
  return cats;
}

function nomPro(id: string | null): string | null {
  if (!id) return null;
  const u = un<{ prenom: string; nom: string; structure: string | null; role: string }>('SELECT prenom, nom, structure, role FROM utilisateurs WHERE id = ?', [id]);
  if (!u) return null;
  return u.structure ?? `${u.prenom} ${u.nom}`;
}

const auj = () => versIso(aujourdhui());

// ───────────── Lectures communes ─────────────

type LignePatiente = { dpa: string; groupe_sanguin: string | null; rhesus: 'positif' | 'negatif' | null; toxo_immunisee: number | null; diabete_gestationnel_depuis: string | null; maternite_id: string | null; maternite_nom: string | null };

function lirePatiente(id: string): LignePatiente {
  const p = un<LignePatiente>('SELECT p.*, m.nom AS maternite_nom FROM patientes p LEFT JOIN maternites m ON m.id = p.maternite_id WHERE p.id = ?', [id]);
  if (!p) throw new ErreurHttp(404, 'Patiente introuvable.');
  return p;
}

type LigneEtape = { id: string; titre: string; type: ExamenSageFemme['type']; trimestre: number; date: string | null; heure: string | null; date_fin: string | null; libelle_quand: string | null; statut: ExamenSageFemme['statut']; prescrit: number };

function lireEtapes(id: string): LigneEtape[] {
  return tous<LigneEtape>('SELECT * FROM etapes WHERE patiente_id = ? ORDER BY trimestre, rowid', [id]);
}

function prochaineConsultation(id: string) {
  return (
    un<{ date: string; heure: string | null; titre: string }>(
      `SELECT date, heure, titre FROM etapes WHERE patiente_id = ? AND type = 'consultation' AND date >= ? AND statut IN ('confirme','prescrit') ORDER BY date LIMIT 1`,
      [id, auj()],
    ) ?? null
  );
}

type LigneDocument = { id: string; titre: string; categorie: DocumentSageFemme['categorie']; date: string; auteur: string; resume: string; infos: string; signale: number };

function versDocument(d: LigneDocument): DocumentSageFemme {
  return { id: d.id, titre: d.titre, categorie: d.categorie, date: d.date, auteur: d.auteur, resume: d.resume, infos: json<[string, string][]>(d.infos, []), signale: !!d.signale };
}

/** Documents des catégories partagées (journalise chaque catégorie lue). */
function documentsAutorises(req: FastifyRequest, id: string) {
  const cats = categoriesPartagees(req, id);
  const lignes = tous<LigneDocument>('SELECT * FROM documents WHERE patiente_id = ? ORDER BY date DESC, rowid', [id]);
  const lues = new Set<CategoriePartage>();
  const documents: DocumentSageFemme[] = [];
  for (const d of lignes) {
    const cat = CATEGORIE_PARTAGE_DOCUMENT[d.categorie];
    if (!cats.includes(cat)) continue;
    if (!lues.has(cat)) {
      verifierAccesPro(req, id, cat);
      lues.add(cat);
    }
    documents.push(versDocument(d));
  }
  const toutes = [...new Set(Object.values(CATEGORIE_PARTAGE_DOCUMENT))] as CategoriePartage[];
  return { documents, nonPartagees: toutes.filter((c) => !cats.includes(c)) };
}

function termeA(dpa: string, date: string) {
  return calculerTerme(dpa, dateLocale(date.slice(0, 10)));
}

/** Titre sans précision entre parenthèses : « HGPO 75 g (24–28 SA) » → « HGPO 75 g ». */
function titreCourt(t: string) {
  return t.replace(/\s*\([^)]*\)\s*$/, '');
}

/** Première lettre en minuscule, sauf sigle (« HGPO »). */
function minuscule(t: string) {
  return t.length > 1 && t[1] === t[1].toLowerCase() ? t[0].toLowerCase() + t.slice(1) : t;
}

// ───────────── Synthèse de coordination (règles déterministes) ─────────────

const NON_PARTAGE = 'Non partagé par la patiente.';

function genererSynthese(req: FastifyRequest, id: string): { consultationLe: string | null; blocs: BlocSyntheseSageFemme[] } {
  const cats = categoriesPartagees(req, id);
  const ok = (c: CategoriePartage) => cats.includes(c) && !!accesProSiAutorise(req, id, c);
  const contexte = ok('contexte');
  const planning = ok('planning');
  const glycemies = ok('glycemies');
  const analyses = ok('analyses');
  const traitements = ok('traitements');
  const p = lirePatiente(id);
  const etapes = planning ? lireEtapes(id) : [];
  const consult = planning ? prochaineConsultation(id) : null;
  const blocs: BlocSyntheseSageFemme[] = [];
  const aujIso = auj();

  // 1. Terme et rendez-vous
  {
    const phrases: string[] = [];
    const categories: CategoriePartage[] = [];
    if (contexte) {
      categories.push('contexte');
      const t = termeA(p.dpa, consult?.date ?? aujIso);
      phrases.push(consult ? `${formaterTerme(t)} le jour de la consultation.` : `${formaterTerme(t)} aujourd'hui.`);
    }
    if (planning) {
      categories.push('planning');
      if (!consult) phrases.push('Aucune consultation à venir enregistrée.');
      for (const e of etapes.filter((e) => e.statut === 'prescrit' && e.date && e.date >= aujIso)) {
        phrases.push(`Prescrit : ${minuscule(titreCourt(e.titre))} le ${jjmm(e.date!)}.`);
      }
      for (const e of etapes.filter((e) => e.statut === 'a_planifier' && e.date && e.date_fin)) {
        const fenetre = contexte ? ` (${termeA(p.dpa, e.date!).semaines}–${termeA(p.dpa, e.date_fin!).semaines} SA)` : '';
        phrases.push(`À planifier : ${minuscule(titreCourt(e.titre))}${fenetre}, entre le ${jjmm(e.date!)} et le ${jjmm(e.date_fin!)}.`);
      }
    }
    blocs.push({ titre: 'Terme et rendez-vous', texte: phrases.join(' ') || NON_PARTAGE, source: categories.length ? [contexte && 'Contexte clinique', planning && 'Planning'].filter(Boolean).join(', ') : '—', categories });
  }

  // 2. Diabète gestationnel
  if (glycemies) {
    const obj = un<{ a_jeun_max: number; apres_repas_max: number; fixe_par: string; fixe_le: string }>('SELECT * FROM objectifs_glycemiques WHERE patiente_id = ?', [id]);
    const debut = obj?.fixe_le ?? versIso(new Date(aujourdhui().getTime() - 14 * 86_400_000));
    const mesures = tous<{ moment: string; valeur: number; date: string }>('SELECT moment, valeur, date FROM glycemies WHERE patiente_id = ? AND date >= ? ORDER BY date, heure', [id, debut]);
    let texte: string;
    if (!mesures.length) texte = p.diabete_gestationnel_depuis || obj ? 'Aucune glycémie enregistrée sur la période.' : 'Pas de diabète gestationnel connu.';
    else if (!obj) texte = `${mesures.length} glycémies enregistrées depuis le ${jjmm(debut)} ; aucun objectif fixé par l'équipe.`;
    else {
      const liste = (v: number[]) => v.map((x) => decimal(x)).join(' · ');
      const jeun = mesures.filter((m) => m.moment === 'a_jeun');
      const jeunHors = jeun.filter((m) => m.valeur > obj.a_jeun_max).map((m) => m.valeur);
      const phrases = [`Autosurveillance depuis le ${jjmm(debut)} :`];
      if (!jeun.length) phrases.push('aucune mesure à jeun.');
      else if (!jeunHors.length) phrases.push(`à jeun dans l'objectif (< ${decimal(obj.a_jeun_max)} g/L).`);
      else if (jeunHors.length * 2 < jeun.length) phrases.push(`à jeun dans l'objectif sauf ${jeunHors.length} valeur${jeunHors.length > 1 ? 's' : ''} (${liste(jeunHors)}).`);
      else phrases.push(`à jeun, ${jeunHors.length} valeurs sur ${jeun.length} au-dessus de ${decimal(obj.a_jeun_max)} g/L (${liste(jeunHors)}).`);
      const REPAS: [string, string][] = [['apres_petit_dejeuner', 'Après petit-déjeuner'], ['apres_dejeuner', 'Après déjeuner'], ['apres_diner', 'Après dîner']];
      let horsRepas = 0;
      for (const [moment, libelle] of REPAS) {
        const hors = mesures.filter((m) => m.moment === moment && m.valeur > obj.apres_repas_max).map((m) => m.valeur);
        if (hors.length) {
          horsRepas += hors.length;
          phrases.push(`${libelle} : ${hors.length} valeur${hors.length > 1 ? 's' : ''} au-dessus de ${decimal(obj.apres_repas_max)} g/L (${liste(hors)}).`);
        }
      }
      if (!horsRepas) phrases.push(`Après les repas : toutes les valeurs sous ${decimal(obj.apres_repas_max)} g/L.`);
      texte = phrases.join(' ');
    }
    blocs.push({
      titre: 'Diabète gestationnel',
      texte,
      source: `Glycémies de la patiente (${mesures.length} mesures)${obj ? ` ; objectifs fixés par ${obj.fixe_par} le ${jjmm(obj.fixe_le)}` : ''}`,
      categories: ['glycemies'],
    });
  } else blocs.push({ titre: 'Diabète gestationnel', texte: NON_PARTAGE, source: '—', categories: [] });

  // 3. Biologie
  {
    const phrases: string[] = [];
    const sources: string[] = [];
    const categories: CategoriePartage[] = [];
    if (analyses) {
      categories.push('analyses');
      const docs = tous<LigneDocument>("SELECT * FROM documents WHERE patiente_id = ? AND categorie = 'analyses' ORDER BY date DESC", [id]);
      const signales = docs.filter((d) => d.signale);
      for (const d of signales) {
        phrases.push(`${d.resume} (${titreCourt(d.titre)} du ${jjmm(d.date)}).`);
        sources.push(`${titreCourt(d.titre)} du ${jjmm(d.date)}`);
      }
      if (!signales.length && docs[0]) {
        phrases.push(`Dernier résultat : ${docs[0].titre} du ${jjmm(docs[0].date)}, ${minuscule(docs[0].resume)}.`);
        sources.push(`${docs[0].titre} du ${jjmm(docs[0].date)}`);
      }
      if (!docs.length) phrases.push('Aucun résultat d’analyse dans le dossier.');
    }
    if (planning) {
      for (const e of etapes.filter((e) => e.statut === 'semble_manquer' && e.type === 'biologie')) {
        if (!categories.includes('planning')) categories.push('planning');
        const immun = contexte && p.toxo_immunisee === 0 && /toxo/i.test(e.titre) ? ' (patiente non immunisée)' : '';
        phrases.push(`${titreCourt(e.titre)} non retrouvée dans le dossier${immun}.`);
        sources.push('planning');
      }
    }
    blocs.push({ titre: 'Biologie', texte: phrases.join(' ') || NON_PARTAGE, source: sources.join(', ') || '—', categories });
  }

  // 4. Traitements
  if (traitements) {
    const actifs = tous<{ nom: string; posologie_pro: string | null; posologie: string; origine: string; debut: string | null }>(
      'SELECT * FROM traitements WHERE patiente_id = ? AND actif = 1 AND (fin IS NULL OR fin >= ?) ORDER BY debut',
      [id, aujIso],
    );
    const recent = (d: string | null) => !!d && (aujourdhui().getTime() - dateLocale(d).getTime()) / 86_400_000 <= 14;
    const prescrits = actifs.filter((t) => t.origine === 'prescrit').map((t) => `${t.nom}${recent(t.debut) ? ` depuis le ${jjmm(t.debut!)}` : ''} (${t.posologie_pro ?? t.posologie})`);
    const autres = actifs.filter((t) => t.origine !== 'prescrit').map((t) => `${minuscule(t.nom)} (${t.origine === 'conseil_officinal' ? 'conseil officinal' : 'automédication'})`);
    const verifs = tous<{ titre: string }>("SELECT titre FROM verifications_pharma WHERE patiente_id = ? AND statut = 'a_verifier'", [id]);
    const phrases: string[] = [];
    phrases.push(prescrits.length ? `Prescrits : ${prescrits.join(' ; ')}.` : 'Aucun traitement prescrit en cours.');
    if (autres.length) phrases.push(`Également : ${autres.join(', ')}.`);
    for (const v of verifs) phrases.push(`Analyse pharmaceutique en cours : ${minuscule(v.titre)}.`);
    blocs.push({ titre: 'Traitements', texte: phrases.join(' '), source: verifs.length ? 'Module médicaments, pharmacien' : 'Module médicaments', categories: ['traitements'] });
  } else blocs.push({ titre: 'Traitements', texte: NON_PARTAGE, source: '—', categories: [] });

  // 5. Questions de la patiente
  if (planning) {
    const questions = tous<{ texte: string }>('SELECT texte FROM questions_consultation WHERE patiente_id = ? ORDER BY cree_le', [id]).map((q) => q.texte.replace(/[.?!\s]+$/, ''));
    const aAborder = etapes.filter((e) => e.statut === 'a_aborder').map((e) => titreCourt(e.titre));
    const toutes = [...new Set([...questions, ...aAborder])];
    blocs.push({ titre: 'Questions de la patiente', texte: toutes.length ? toutes.map((q) => `${q}.`).join(' ') : 'Aucune question enregistrée par la patiente.', source: 'Planning de la patiente', categories: ['planning'] });
  } else blocs.push({ titre: 'Questions de la patiente', texte: NON_PARTAGE, source: '—', categories: [] });

  return { consultationLe: consult?.date ?? null, blocs };
}

type LigneSynthese = { id: string; contenu: string; statut: 'brouillon' | 'validee'; valide_par: string | null; valide_le: string | null; cree_le: string };
type ContenuSynthese = { consultationLe: string | null; blocs: BlocSyntheseSageFemme[]; modifiee?: boolean; documentId?: string | null; redaction?: string | null };

function versSynthese(s: LigneSynthese, cats: CategoriePartage[]): SyntheseSageFemme {
  const c = json<ContenuSynthese>(s.contenu, { consultationLe: null, blocs: [] });
  return {
    id: s.id,
    consultationLe: c.consultationLe,
    // Un bloc dont une catégorie n'est plus partagée n'est plus affiché.
    blocs: c.blocs.map((b) => (b.categories.every((x) => cats.includes(x)) ? b : { ...b, texte: NON_PARTAGE, source: '—', categories: [] })),
    statut: s.statut,
    modifiee: !!c.modifiee,
    valideePar: nomPro(s.valide_par),
    valideeLe: s.valide_le,
    documentId: c.documentId ?? null,
    creeLe: s.cree_le,
  };
}

function lireSynthese(patienteId: string, syntheseId: string): LigneSynthese {
  const s = un<LigneSynthese>("SELECT * FROM syntheses WHERE id = ? AND patiente_id = ? AND type = 'consultation'", [syntheseId, patienteId]);
  if (!s) throw new ErreurHttp(404, 'Synthèse introuvable.');
  return s;
}

// ───────────── Recherche documentaire (IA documentaire, déterministe) ─────────────

const MOTS_VIDES = new Set(['derniere', 'dernier', 'statut', 'quel', 'quelle', 'quels', 'quelles', 'est', 'les', 'des', 'une', 'pour', 'avec', 'dans', 'sur', 'par', 'son', 'ses', 'resultat', 'valeur', 'taux', 'niveau', 'patiente', 'combien', 'quoi', 'comment', 'date', 'elle']);
const SYNONYMES: Record<string, string> = { hb: 'hemoglobine', toxo: 'toxoplasmose', epf: 'poids', pc: 'perimetre', tension: 'tension', ta: 'tension', groupe: 'groupe', rhesus: 'groupe', rh: 'groupe' };

function normaliser(t: string) {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function mots(t: string): string[] {
  return normaliser(t)
    .split(/[^a-z0-9]+/)
    .map((m) => SYNONYMES[m] ?? m)
    .filter((m) => m.length >= 3 && !MOTS_VIDES.has(m));
}

/** Deux mots se correspondent s'ils partagent leurs 6 premières lettres (objectif / objectifs, glycemie / glycemique). */
function correspond(a: string, b: string) {
  const n = Math.min(6, a.length, b.length);
  return n >= 3 && a.slice(0, n) === b.slice(0, n) && (n === 6 || a === b);
}

function rechercher(question: string, documents: DocumentSageFemme[]): ReponseRechercheSageFemme {
  const q = mots(question);
  const aucun: ReponseRechercheSageFemme = { fonction: 'documentaire', trouve: false, reponse: 'Aucune information correspondante dans les documents autorisés.', source: '—' };
  if (!q.length) return aucun;
  type Trouve = { doc: DocumentSageFemme; cle: string; valeur: string; score: number };
  const trouves: Trouve[] = [];
  for (const doc of documents) {
    // Tous les mots de la question doivent figurer dans le document (titre, résumé, informations extraites).
    const motsDoc = mots([doc.titre, doc.resume, ...doc.infos.flat()].join(' '));
    if (!q.every((m) => motsDoc.some((x) => correspond(x, m)))) continue;
    const motsTitre = mots(`${doc.titre} ${doc.resume}`);
    for (const [cle, valeur] of doc.infos) {
      const motsCle = mots(cle);
      let score = 0;
      for (const m of q) {
        if (motsCle.some((x) => correspond(x, m))) score += 2;
        else if (motsTitre.some((x) => correspond(x, m))) score += 1;
      }
      if (score >= 2) trouves.push({ doc, cle, valeur, score });
    }
  }
  if (!trouves.length) return aucun;
  const max = Math.max(...trouves.map((t) => t.score));
  const retenus = trouves.filter((t) => t.score === max);
  const parDoc = new Map<string, Trouve[]>();
  for (const t of retenus) parDoc.set(t.doc.id, [...(parDoc.get(t.doc.id) ?? []), t]);
  const groupes = [...parDoc.values()].slice(0, 3); // documents déjà triés du plus récent au plus ancien
  const phrase = (g: Trouve[]) => `${g.map((t) => `${t.cle} : ${t.valeur}`).join(' ; ')} (${jjmm(g[0].doc.date)})`;
  const [premier, ...anciens] = groupes;
  const reponse = phrase(premier) + (anciens.length ? `. Précédemment : ${anciens.map(phrase).join(' · ')}` : '') + '.';
  return { fonction: 'documentaire', trouve: true, reponse, source: groupes.map((g) => `${g[0].doc.titre} du ${jjmm(g[0].doc.date)}`).join(', ') };
}

// ───────────── Routes ─────────────

const TELEPHONE = /^[0-9+ ().-]{2,20}$/;

export const routes: FastifyPluginAsync = async (app) => {
  const prefixe = '/pro/patientes/:id/sage-femme';

  /** Vue globale : terme, DPA, groupe/rhésus, diabète (contexte) et prochaine consultation (planning). */
  app.get<P>(`${prefixe}/vue`, SF, async (req): Promise<VueGlobaleSageFemme> => {
    const id = req.params.id;
    const categories = exigerUnAcces(req, id);
    const contextePartage = categories.includes('contexte') && !!accesProSiAutorise(req, id, 'contexte');
    const p = lirePatiente(id);
    const planningPartage = categories.includes('planning') && !!accesProSiAutorise(req, id, 'planning');
    const c = <T,>(v: T) => (contextePartage ? v : null);
    return {
      contextePartage,
      dpa: c(p.dpa),
      groupeSanguin: c(p.groupe_sanguin),
      rhesus: c(p.rhesus),
      toxoImmunisee: c(p.toxo_immunisee == null ? null : !!p.toxo_immunisee),
      diabeteDepuis: c(p.diabete_gestationnel_depuis),
      maternite: c(p.maternite_nom),
      prochaineConsultation: planningPartage ? prochaineConsultation(id) : null,
      planningPartage,
      categories,
    };
  });

  /** Alertes de surveillance, limitées aux catégories partagées. */
  app.get<P>(`${prefixe}/alertes`, SF, async (req) => {
    const id = req.params.id;
    const cats = exigerUnAcces(req, id);
    const lignes = tous<{ id: string; titre: string; texte: string; origine: string; categorie: CategoriePartage; icone: AlerteSageFemme['icone']; statut: AlerteSageFemme['statut']; verifie_par: string | null; verifie_le: string | null }>(
      "SELECT * FROM alertes WHERE patiente_id = ? ORDER BY CASE statut WHEN 'a_verifier' THEN 0 ELSE 1 END, cree_le DESC, rowid",
      [id],
    );
    const visibles = lignes.filter((a) => cats.includes(a.categorie));
    for (const c of new Set(visibles.map((a) => a.categorie))) verifierAccesPro(req, id, c);
    return {
      alertes: visibles.map((a): AlerteSageFemme => ({
        id: a.id,
        titre: a.titre,
        texte: a.texte,
        origine: a.origine,
        categorie: a.categorie,
        icone: a.icone,
        statut: a.statut,
        verifiePar: nomPro(a.verifie_par),
        verifieParMoi: a.verifie_par === req.user.sub,
        verifieLe: a.verifie_le,
      })),
      masquees: lignes.length - visibles.length,
    };
  });

  /** « Marquer comme vérifiée » : la vérification est tracée (qui, quand). */
  app.post<{ Params: { id: string; alerteId: string } }>(`${prefixe}/alertes/:alerteId/verifier`, SF, async (req): Promise<AlerteSageFemme> => {
    const { id, alerteId } = req.params;
    const a = un<{ categorie: CategoriePartage; statut: string }>('SELECT categorie, statut FROM alertes WHERE id = ? AND patiente_id = ?', [alerteId, id]);
    if (!a) throw new ErreurHttp(404, 'Alerte introuvable.');
    verifierAccesPro(req, id, a.categorie);
    if (a.statut !== 'verifiee') executer("UPDATE alertes SET statut = 'verifiee', verifie_par = ?, verifie_le = ? WHERE id = ?", [req.user.sub, new Date().toISOString(), alerteId]);
    const l = un<Record<string, string | null>>('SELECT * FROM alertes WHERE id = ?', [alerteId])!;
    return {
      id: alerteId,
      titre: l.titre!,
      texte: l.texte!,
      origine: l.origine!,
      categorie: l.categorie as CategoriePartage,
      icone: l.icone as AlerteSageFemme['icone'],
      statut: 'verifiee',
      verifiePar: nomPro(l.verifie_par),
      verifieParMoi: l.verifie_par === req.user.sub,
      verifieLe: l.verifie_le,
    };
  });

  /** Dernière synthèse de consultation (brouillon ou validée), ou null. */
  app.get<P>(`${prefixe}/synthese`, SF, async (req) => {
    const id = req.params.id;
    const cats = exigerUnAcces(req, id);
    const s = un<LigneSynthese>("SELECT * FROM syntheses WHERE patiente_id = ? AND type = 'consultation' ORDER BY cree_le DESC, rowid DESC LIMIT 1", [id]);
    return s ? versSynthese(s, cats) : null;
  });

  /** « Préparer la synthèse » : brouillon IA de coordination, à partir des seules données autorisées. */
  app.post<P>(`${prefixe}/synthese`, SF, async (req) => {
    const id = req.params.id;
    const cats = exigerUnAcces(req, id);
    const contenu = genererSynthese(req, id);
    // IA de coordination : rédaction fluide des faits calculés (chiffres vérifiés, sinon texte des règles).
    const partages = contenu.blocs.map((b) => (b.texte === NON_PARTAGE ? '' : b.texte));
    const r = await reformuler('synthèse sage-femme', 'une sage-femme qui prépare sa consultation (style de transmission clinique, concis)', partages);
    contenu.blocs = contenu.blocs.map((b, i) => (r.ia[i] ? { ...b, texte: r.textes[i] } : b));
    // Un seul brouillon à la fois : le précédent (non validé) est remplacé.
    executer("DELETE FROM syntheses WHERE patiente_id = ? AND type = 'consultation' AND statut = 'brouillon'", [id]);
    const sid = inserer('syntheses', { patiente_id: id, type: 'consultation', contenu: { ...contenu, modifiee: false, documentId: null, redaction: r.redaction ?? 'règles déterministes' }, generee_par: 'ia', statut: 'brouillon', cree_le: new Date().toISOString() });
    return versSynthese(lireSynthese(id, sid), cats);
  });

  /** « Modifier » : la sage-femme corrige le texte des blocs du brouillon (les sources sont conservées). */
  app.put<{ Params: { id: string; sid: string }; Body: { blocs?: { titre: string; texte: string }[] } }>(`${prefixe}/synthese/:sid`, SF, async (req) => {
    const { id, sid } = req.params;
    const cats = exigerUnAcces(req, id);
    const s = lireSynthese(id, sid);
    if (s.statut !== 'brouillon') throw new ErreurHttp(409, 'Synthèse déjà validée : elle ne peut plus être modifiée.');
    const c = json<ContenuSynthese>(s.contenu, { consultationLe: null, blocs: [] });
    const nouveaux = req.body.blocs ?? [];
    if (nouveaux.length !== c.blocs.length) throw new ErreurHttp(400, 'Blocs de synthèse invalides.');
    c.blocs = c.blocs.map((b, i) => {
      const texte = String(nouveaux[i]?.texte ?? '').trim();
      if (!texte) throw new ErreurHttp(400, `Le bloc « ${b.titre} » ne peut pas être vide.`);
      if (texte.length > 2000) throw new ErreurHttp(400, 'Texte trop long.');
      return { ...b, texte };
    });
    c.modifiee = true;
    executer('UPDATE syntheses SET contenu = ? WHERE id = ?', [JSON.stringify(c), sid]);
    return versSynthese(lireSynthese(id, sid), cats);
  });

  /** « Valider et ajouter au dossier » : validation par la sage-femme, puis ajout au dossier médical. */
  app.post<{ Params: { id: string; sid: string } }>(`${prefixe}/synthese/:sid/valider`, SF, async (req) => {
    const { id, sid } = req.params;
    const cats = exigerUnAcces(req, id);
    const s = lireSynthese(id, sid);
    if (s.statut === 'validee') return versSynthese(s, cats);
    const c = json<ContenuSynthese>(s.contenu, { consultationLe: null, blocs: [] });
    const maintenant = new Date().toISOString();
    const u = un<{ prenom: string; nom: string; structure: string | null }>('SELECT prenom, nom, structure FROM utilisateurs WHERE id = ?', [req.user.sub]);
    c.documentId = inserer('documents', {
      patiente_id: id,
      titre: c.consultationLe ? `Synthèse — consultation du ${jourMois(c.consultationLe)}` : 'Synthèse — prochaine consultation',
      categorie: 'consultations',
      date: auj(),
      auteur: u ? `Sage-femme ${u.nom}` : 'Sage-femme',
      resume: "Préparée par l'IA de coordination, validée par la sage-femme",
      infos: c.blocs.map((b) => [b.titre, b.texte]),
      classe_par_ia: 0,
    });
    executer("UPDATE syntheses SET statut = 'validee', valide_par = ?, valide_le = ?, contenu = ? WHERE id = ?", [req.user.sub, maintenant, JSON.stringify(c), sid]);
    return versSynthese(lireSynthese(id, sid), cats);
  });

  /** Examens et rendez-vous (planning). Le terme n'est calculé que si le contexte est partagé. */
  app.get<P>(`${prefixe}/examens`, SF, async (req): Promise<ExamenSageFemme[]> => {
    const id = req.params.id;
    verifierAccesPro(req, id, 'planning');
    const dpa = accesProSiAutorise(req, id, 'contexte') ? lirePatiente(id).dpa : null;
    return lireEtapes(id).map((e) => {
      let terme: string | null = null;
      if (dpa && e.date && e.date_fin) terme = `${termeA(dpa, e.date).semaines}–${termeA(dpa, e.date_fin).semaines} SA`;
      else if (dpa && e.date) terme = `${termeA(dpa, e.date).semaines} SA`;
      return { id: e.id, titre: e.titre, type: e.type, date: e.date, heure: e.heure, dateFin: e.date_fin, libelleQuand: e.libelle_quand, terme, statut: e.statut, prescrit: !!e.prescrit };
    });
  });

  /** Mesures fœtales validées, extraites des comptes rendus (jamais d'estimation sur image). */
  app.get<P>(`${prefixe}/mesures`, SF, async (req): Promise<MesureFoetaleSageFemme[]> => {
    const id = req.params.id;
    verifierAccesPro(req, id, 'echographies');
    return tous<{ id: string; date: string; sa_semaines: number; sa_jours: number; pc: number | null; pa: number | null; lf: number | null; lcc: number | null; epf: number | null; doc: string }>(
      'SELECT m.*, d.titre AS doc FROM mesures_foetales m JOIN documents d ON d.id = m.document_id WHERE m.patiente_id = ? AND m.validee = 1 ORDER BY m.date DESC',
      [id],
    ).map((m) => ({ id: m.id, date: m.date, saSemaines: m.sa_semaines, saJours: m.sa_jours, pc: m.pc, pa: m.pa, lf: m.lf, lcc: m.lcc, epf: m.epf, document: m.doc }));
  });

  /** Résultats et comptes rendus des catégories autorisées. */
  app.get<P>(`${prefixe}/documents`, SF, async (req) => {
    exigerUnAcces(req, req.params.id);
    return documentsAutorises(req, req.params.id);
  });

  /** Recherche question / réponse dans les documents autorisés (réponses sourcées). */
  app.post<{ Params: { id: string }; Body: { question?: string } }>(`${prefixe}/recherche`, SF, async (req) => {
    exigerUnAcces(req, req.params.id);
    const question = String(req.body.question ?? '').trim().slice(0, 300);
    const documents = documentsAutorises(req, req.params.id).documents;
    const exacte = rechercher(question, documents);
    if (exacte.trouve || !question) return exacte;
    return (await rechercherParIA(question, documents)) ?? exacte;
  });

  /** Coordination du suivi prénatal : équipe et transmissions. */
  app.get<P>(`${prefixe}/coordination`, SF, async (req): Promise<CoordinationSageFemme> => {
    const id = req.params.id;
    exigerUnAcces(req, id);
    return {
      equipe: tous<{ libelle: string; role: string }>('SELECT libelle, role FROM equipe_suivi WHERE patiente_id = ? ORDER BY ordre', [id]),
      messages: tous<{ id: string; auteur_id: string | null; auteur_libelle: string; texte: string; cree_le: string }>(
        'SELECT * FROM messages_coordination WHERE patiente_id = ? ORDER BY cree_le DESC',
        [id],
      ).map((m): MessageCoordinationSageFemme => ({ id: m.id, auteur: m.auteur_libelle, deMoi: m.auteur_id === req.user.sub, texte: m.texte, creeLe: m.cree_le })),
    };
  });

  app.post<{ Params: { id: string }; Body: { texte?: string } }>(`${prefixe}/coordination`, SF, async (req): Promise<MessageCoordinationSageFemme> => {
    const id = req.params.id;
    exigerUnAcces(req, id);
    const texte = String(req.body.texte ?? '').trim();
    if (!texte) throw new ErreurHttp(400, 'Écrivez une transmission avant de l’envoyer.');
    if (texte.length > 2000) throw new ErreurHttp(400, 'Transmission trop longue (2 000 caractères maximum).');
    const u = un<{ prenom: string; nom: string }>('SELECT prenom, nom FROM utilisateurs WHERE id = ?', [req.user.sub]);
    const creeLe = new Date().toISOString();
    const auteur = `Sage-femme ${u?.nom ?? ''}`.trim();
    const mid = inserer('messages_coordination', { patiente_id: id, auteur_id: req.user.sub, auteur_libelle: auteur, texte, cree_le: creeLe });
    return { id: mid, auteur, deMoi: true, texte, creeLe };
  });

  /** Numéros d'information et d'urgence (le numéro de la maternité est celui affiché dans l'app patiente). */
  const lireNumeros = (req: FastifyRequest, id: string): NumerosUrgenceSageFemme => {
    const p = lirePatiente(id);
    const m = p.maternite_id ? un<{ nom: string; numero_information: string; numero_urgence: string; modifie_le: string | null }>('SELECT * FROM maternites WHERE id = ?', [p.maternite_id]) : undefined;
    if (!m) throw new ErreurHttp(404, 'Aucune maternité associée à cette patiente.');
    const cabinet = un<{ numero: string }>('SELECT numero FROM numeros_cabinet WHERE id = ?', [req.user.sub]);
    return { maternite: m.nom, numeroUrgence: m.numero_urgence, numeroMaternite: m.numero_information, numeroCabinet: cabinet?.numero ?? null, modifieLe: m.modifie_le };
  };

  app.get<P>(`${prefixe}/urgence`, SF, async (req) => {
    verifierAccesPro(req, req.params.id, 'contexte');
    return lireNumeros(req, req.params.id);
  });

  app.put<{ Params: { id: string }; Body: { numeroMaternite?: string; numeroCabinet?: string } }>(`${prefixe}/urgence`, SF, async (req) => {
    const id = req.params.id;
    verifierAccesPro(req, id, 'contexte');
    const maternite = String(req.body.numeroMaternite ?? '').trim();
    const cabinet = String(req.body.numeroCabinet ?? '').trim();
    if (!TELEPHONE.test(maternite) || (maternite.match(/\d/g) ?? []).length < 2) throw new ErreurHttp(400, 'Numéro de la maternité invalide.');
    if (cabinet && (!TELEPHONE.test(cabinet) || (cabinet.match(/\d/g) ?? []).length < 2)) throw new ErreurHttp(400, 'Numéro du cabinet invalide.');
    const maintenant = new Date().toISOString();
    const p = lirePatiente(id);
    executer('UPDATE maternites SET numero_information = ?, modifie_par = ?, modifie_le = ? WHERE id = ?', [maternite, req.user.sub, maintenant, p.maternite_id]);
    executer('DELETE FROM numeros_cabinet WHERE id = ?', [req.user.sub]);
    if (cabinet) inserer('numeros_cabinet', { id: req.user.sub, numero: cabinet, modifie_le: maintenant });
    return lireNumeros(req, id);
  });
};

/** Données de démo propres au module (exécuté après le seed principal). Fictives. */
export function seed(ctx: ContexteSeed) {
  const { ids } = ctx;
  const equipe: [string, string][] = [['Dr [Nom]', 'diabétologue'], ['[Nom]', 'diététicienne'], ['Laboratoire [Nom]', ''], ['Pharmacie [Nom]', '']];
  equipe.forEach(([libelle, role], ordre) => inserer('equipe_suivi', { patiente_id: ids.lea, libelle, role, ordre }));
  inserer('numeros_cabinet', { id: ids.uSageFemme, numero: '0000000000', modifie_le: new Date().toISOString() });
}
