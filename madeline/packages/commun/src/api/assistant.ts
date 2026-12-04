/**
 * Contrat API de l'assistant conversationnel (maquette Assistant.dc.html).
 * Règle CLAUDE.md n° 5 : réponses issues d'une base sourcée côté serveur, sources citées,
 * refus quand aucune source fiable, orientation vers un professionnel (15 ou maternité en cas d'urgence).
 */
import { http } from './client';

export type MessageAssistant = {
  id: string;
  auteur: 'patiente' | 'assistant';
  texte: string;
  /** Sources citées (vide pour une question de la patiente ou un refus). */
  sources: string[];
  /** Orientation vers un professionnel. */
  orientation: string | null;
  /** Situation à signaler sans attendre (15 ou maternité). */
  urgent: boolean;
  creeLe: string;
};

export type ConversationAssistant = {
  prenom: string;
  messages: MessageAssistant[];
  /** Questions suggérées (celles pour lesquelles une réponse sourcée existe). */
  suggestions: string[];
};

export const apiAssistant = {
  lire: () => http.get<ConversationAssistant>('/patiente/assistant'),
  /** Envoie une question ; renvoie la question enregistrée et la réponse de l'assistant. */
  demander: (question: string) =>
    http.post<{ question: MessageAssistant; reponse: MessageAssistant }>('/patiente/assistant/questions', { question }),
};
