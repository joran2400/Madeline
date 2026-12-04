/**
 * Accès à l'IA générative (Groq) — côté serveur uniquement.
 *
 * - Activée seulement si `GROQ_API_KEY` est définie ; sinon l'application garde ses règles
 *   déterministes (aucune fonction ne dépend de l'IA pour marcher).
 * - Aucune donnée identifiante n'est envoyée : ni nom, ni date de naissance, ni identifiant.
 *   Avant toute mise en production avec de vraies patientes : analyse RGPD/HDS de ce transfert
 *   (Groq traite les requêtes hors de l'UE et n'est pas un hébergeur certifié HDS).
 */
import Groq, { APIError, AuthenticationError, RateLimitError } from 'groq-sdk';

/** Modèle utilisé ; modifiable par la variable d'environnement `GROQ_MODELE`. */
export const MODELE_IA = process.env.GROQ_MODELE || 'llama-3.3-70b-versatile';

let client: Groq | null = null;

export function iaActive(): boolean {
  return !!process.env.GROQ_API_KEY;
}

export function clientIA(): Groq {
  if (!client) client = new Groq({ timeout: 30_000, maxRetries: 1 });
  return client;
}

/** Journalise une erreur IA sans jamais écrire le contenu de la question (données de santé). */
export function journaliserErreurIA(contexte: string, e: unknown) {
  if (e instanceof AuthenticationError) console.error(`[IA] ${contexte} : clé GROQ_API_KEY invalide.`);
  else if (e instanceof RateLimitError) console.error(`[IA] ${contexte} : limite de débit Groq atteinte.`);
  else if (e instanceof APIError) console.error(`[IA] ${contexte} : erreur API Groq ${e.status}.`);
  else console.error(`[IA] ${contexte} : ${(e as Error).message}`);
}
