/**
 * Assistant conversationnel « Demander à Madeline » (maquette Assistant.dc.html).
 *
 * Ordre de réponse (règle CLAUDE.md n° 5) :
 * 1. situations urgentes détectées par des règles (jamais laissées au seul modèle) → 15 / maternité ;
 * 2. réponses relues de la maquette (personnalisées avec le planning) ;
 * 3. si GROQ_API_KEY est définie : l'IA (Groq), limité aux fiches sourcées de `ia/fiches.ts` ;
 * 4. sinon, ou sans fiche pertinente : refus prudent et orientation vers un professionnel.
 * Chaque réponse garde la trace de ses sources (table messages_assistant).
 */
import type { FastifyPluginAsync } from 'fastify';
import { aujourdhui, jourMois, versIso, type ConversationAssistant, type MessageAssistant } from '@madeline/commun';
import { inserer, json, tous, un } from '../db.js';
import { ErreurHttp, exigerPatiente, idPatiente } from '../securite.js';
import type { ContexteSeed } from '../seed.js';
import { lireContact } from './accueil.js';
import { iaActive } from '../ia/groq.js';
import { repondreParIA } from '../ia/assistant.js';

type Reponse = { texte: string; sources: string[]; orientation: string; urgent?: boolean };

/** Contexte utile aux orientations (dates de rendez-vous, numéro d'urgence). */
type Contexte = { patienteId: string; numeroUrgence: string };

/** Minuscules, sans accents ni apostrophes typographiques : la correspondance tolère les fautes d'accent. */
export function normaliser(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’`]/g, "'")
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Termine une phrase par un point sans doubler celui d'une abréviation (« 2 déc. »). */
const finPhrase = (t: string) => (t.endsWith('.') ? t : `${t}.`);

const orientationUrgente = (c: Contexte) => `Contactez dès maintenant votre maternité ou appelez le ${c.numeroUrgence}.`;

/** Date de la consultation diététique de démo (fixée par le seed, décalée comme le reste des données). */
let dateConsultationDietetique: string | null = null;

/** Prochaine consultation confirmée ou prescrite du planning. */
function prochaineConsultation(patienteId: string): string | null {
  const e = un<{ date: string }>(
    `SELECT date FROM etapes WHERE patiente_id = ? AND type = 'consultation' AND date >= ? AND statut IN ('confirme','prescrit') ORDER BY date LIMIT 1`,
    [patienteId, versIso(aujourdhui())],
  );
  return e?.date ?? null;
}

/**
 * Situations à signaler sans attendre — testées AVANT la base de réponses.
 * Une fausse alerte vaut mieux qu'une urgence manquée : les motifs sont volontairement larges.
 */
const URGENCES: { motif: (q: string) => boolean; reponse: (c: Contexte) => Reponse }[] = [
  {
    // « Mon bébé bouge moins », « je ne sens plus le bébé bouger », « moins de mouvements »…
    motif: (q) => /\b(bouge\w*|remue\w*|mouvements?)\b/.test(q) && /\b(moins|plus|pas|peu|diminu\w*|arret\w*|rarement)\b/.test(q),
    reponse: (c) => ({
      texte: 'Une diminution des mouvements de votre bébé doit être signalée sans attendre, même en dehors des heures de consultation.',
      sources: ['CNGOF'],
      orientation: orientationUrgente(c),
      urgent: true,
    }),
  },
  {
    motif: (q) => /saign|hemorrag|(pertes?|ecoulements?) de sang|\bdu sang\b|pertes? (rouges|brunes|marron)/.test(q),
    reponse: (c) => ({
      texte: 'Des saignements pendant la grossesse doivent être signalés sans attendre, même s’ils sont peu abondants ou sans douleur.',
      sources: ['CNGOF'],
      orientation: orientationUrgente(c),
      urgent: true,
    }),
  },
  {
    motif: (q) => /contraction|ventre (se )?(durcit|dur\b|tendu)/.test(q),
    reponse: (c) => ({
      texte: 'Des contractions régulières, douloureuses ou rapprochées avant le terme doivent être signalées sans attendre : seule une consultation permet de les évaluer.',
      sources: ['CNGOF', 'HAS'],
      orientation: orientationUrgente(c),
      urgent: true,
    }),
  },
  {
    motif: (q) => /pertes? (de |d'|d )?(liquide|eau)|poche des eaux|perd(s|u)? (du |de l'|de l |des )?(liquide|eau)|ecoulement (de |d')?(liquide|eau)|rupture (de la )?poche/.test(q),
    reponse: (c) => ({
      texte: 'Une perte de liquide, même en petite quantité, peut correspondre à une rupture de la poche des eaux et doit être signalée sans attendre.',
      sources: ['CNGOF'],
      orientation: orientationUrgente(c),
      urgent: true,
    }),
  },
  {
    motif: (q) => /(douleurs?|mal)\b.*\b(intense|violente|tres forte|insupportable|brutale)/.test(q),
    reponse: (c) => ({
      texte: 'Une douleur intense ou brutale, en particulier au ventre, doit être signalée sans attendre.',
      sources: ['CNGOF'],
      orientation: orientationUrgente(c),
      urgent: true,
    }),
  },
  {
    motif: (q) => /fievre|temperature (elevee|haute)|\b(38|39|40)([.,]\d)? ?(°|degres?)/.test(q),
    reponse: (c) => ({
      texte: 'Une fièvre pendant la grossesse (38 °C ou plus) doit être signalée sans attendre pour en rechercher la cause.',
      sources: ['CNGOF', 'HAS'],
      orientation: orientationUrgente(c),
      urgent: true,
    }),
  },
  {
    motif: (q) =>
      /vision (trouble|floue)|mouches devant|eclairs devant/.test(q) || (/(maux|mal) (de|a la) tete|cephalee/.test(q) && /(vision|voir|yeux|flou|mouches|eclairs|gonfl|oedeme)/.test(q)),
    reponse: (c) => ({
      texte: 'Des maux de tête associés à des troubles de la vision ou à des gonflements doivent être signalés sans attendre.',
      sources: ['HAS', 'CNGOF'],
      orientation: orientationUrgente(c),
      urgent: true,
    }),
  },
  {
    motif: (q) => /\b(chute|tombee?|choc|coup)\b.*\bventre\b|\baccident\b/.test(q),
    reponse: (c) => ({
      texte: 'Après une chute, un choc sur le ventre ou un accident, une consultation est nécessaire sans attendre, même si vous vous sentez bien.',
      sources: ['CNGOF'],
      orientation: orientationUrgente(c),
      urgent: true,
    }),
  },
];

/** Base de réponses sourcées (maquette Assistant.dc.html), dans l'ordre des suggestions. */
const BASE: { question: string; motif: RegExp; reponse: (c: Contexte) => Reponse }[] = [
  {
    question: 'Puis-je prendre du paracétamol ?',
    motif: /paracetamol|doliprane|dafalgan|efferalgan|ibuprofen|advil|nurofen|spedifen|anti-?inflammatoire|antidouleur|anti-douleur|antalgique/,
    reponse: () => ({
      texte:
        'Le paracétamol est l’antalgique de référence pendant la grossesse, à la dose efficace la plus faible et sur la durée la plus courte. Les anti-inflammatoires comme l’ibuprofène sont contre-indiqués à partir de 24 SA.',
      sources: ['CRAT', 'ANSM'],
      orientation: 'Si la douleur persiste, parlez-en à votre pharmacien ou à votre sage-femme.',
    }),
  },
  {
    question: 'Quand se faire vacciner contre la coqueluche ?',
    motif: /coqueluche/,
    reponse: (c) => {
      const date = prochaineConsultation(c.patienteId);
      return {
        texte: 'La vaccination contre la coqueluche est recommandée à chaque grossesse, de préférence entre 20 et 36 SA, pour protéger le nouveau-né dès la naissance.',
        sources: ['HAS'],
        orientation: date
          ? `Votre sage-femme peut vous la prescrire : pensez à en parler lors de votre consultation du ${finPhrase(jourMois(date))}`
          : 'Votre sage-femme peut vous la prescrire : pensez à en parler lors de votre prochaine consultation.',
      };
    },
  },
  {
    question: 'Quelles collations avec mon diabète ?',
    motif: /collation|gouter|en-?cas|grignot/,
    reponse: () => ({
      texte:
        'Des collations associant un féculent ou un fruit à un produit laitier aident à répartir les glucides dans la journée. Votre plan alimentaire reste celui défini avec votre diététicienne.',
      sources: ['HAS', 'Fiche maternité'],
      orientation:
        dateConsultationDietetique && dateConsultationDietetique >= versIso(aujourdhui())
          ? `Votre consultation diététique est prévue le ${finPhrase(jourMois(dateConsultationDietetique))}`
          : 'Votre diététicienne pourra adapter ces conseils à votre plan alimentaire.',
    }),
  },
  {
    // Réponse urgente de la maquette : la détection est faite par URGENCES[0].
    question: 'Mon bébé bouge moins, est-ce normal ?',
    motif: /a^/,
    reponse: (c) => URGENCES[0].reponse(c),
  },
];

const REFUS: Reponse = {
  texte: 'Je n’ai pas trouvé de réponse fiable à cette question dans mes sources validées. Je préfère ne pas répondre plutôt que de risquer une information inexacte.',
  sources: [],
  orientation: 'Je vous conseille d’en parler à votre sage-femme lors de votre prochaine consultation.',
};

/** Construit la réponse : urgence d'abord, puis base relue, puis IA sourcée, sinon refus. */
export async function repondre(question: string, c: Contexte): Promise<Reponse> {
  const q = normaliser(question);
  const urgence = URGENCES.find((u) => u.motif(q));
  if (urgence) return urgence.reponse(c);
  const entree = BASE.find((b) => b.motif.test(q));
  if (entree) return entree.reponse(c);
  if (!iaActive()) return REFUS;
  const ia = await repondreParIA(question);
  if (!ia || ia.decision === 'refus') return REFUS;
  if (ia.decision === 'urgence') {
    return {
      texte: ia.texte.trim() || 'Ce que vous décrivez doit être signalé sans attendre à un professionnel.',
      sources: ia.sources,
      orientation: orientationUrgente(c),
      urgent: true,
    };
  }
  return { texte: ia.texte, sources: ia.sources, orientation: ia.orientation || REFUS.orientation };
}

type LigneMessage = { id: string; auteur: 'patiente' | 'assistant'; texte: string; sources: string; orientation: string | null; urgent: number; cree_le: string };

const versMessage = (m: LigneMessage): MessageAssistant => ({
  id: m.id,
  auteur: m.auteur,
  texte: m.texte,
  sources: json<string[]>(m.sources, []),
  orientation: m.orientation,
  urgent: !!m.urgent,
  creeLe: m.cree_le,
});

function enregistrer(patienteId: string, auteur: 'patiente' | 'assistant', texte: string, r?: Reponse): MessageAssistant {
  const id = inserer('messages_assistant', {
    patiente_id: patienteId,
    auteur,
    texte,
    sources: r?.sources ?? [],
    orientation: r?.orientation ?? null,
    urgent: r?.urgent ? 1 : 0,
    cree_le: new Date().toISOString(),
  });
  return versMessage(un<LigneMessage>('SELECT * FROM messages_assistant WHERE id = ?', [id])!);
}

export const routes: FastifyPluginAsync = async (app) => {
  app.get('/patiente/assistant', { preHandler: exigerPatiente }, async (req): Promise<ConversationAssistant> => {
    const id = idPatiente(req);
    const p = un<{ prenom: string }>('SELECT prenom FROM patientes WHERE id = ?', [id])!;
    const messages = tous<LigneMessage>('SELECT * FROM messages_assistant WHERE patiente_id = ? ORDER BY cree_le, rowid', [id]).map(versMessage);
    return { prenom: p.prenom, messages, suggestions: BASE.map((b) => b.question) };
  });

  app.post<{ Body: { question?: string } }>('/patiente/assistant/questions', { preHandler: exigerPatiente }, async (req) => {
    const id = idPatiente(req);
    const texte = (req.body?.question ?? '').trim();
    if (!texte) throw new ErreurHttp(400, 'Posez votre question.');
    if (texte.length > 500) throw new ErreurHttp(400, 'Votre question est trop longue (500 caractères au maximum).');
    const r = await repondre(texte, { patienteId: id, numeroUrgence: lireContact(id).numeroUrgence || '15' });
    const question = enregistrer(id, 'patiente', texte);
    const reponse = enregistrer(id, 'assistant', r.texte, r);
    return { question, reponse };
  });
};

/** Données de démo : consultation diététique de la maquette (30 nov.). L'historique démarre vide. */
export function seed(ctx: ContexteSeed) {
  dateConsultationDietetique = ctx.D('2026-11-30');
}
