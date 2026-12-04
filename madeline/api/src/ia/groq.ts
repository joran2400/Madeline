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
import type { z } from 'zod';

/** Modèle utilisé ; modifiable par la variable d'environnement `GROQ_MODELE`. */
export const MODELE_IA = process.env.GROQ_MODELE || 'openai/gpt-oss-120b';

/** Libellé conservé avec chaque contenu rédigé par l'IA (règle CLAUDE.md n° 6). */
export const REDACTION_IA = `IA générative (Groq · ${MODELE_IA})`;

let client: Groq | null = null;

export function iaActive(): boolean {
  return !!process.env.GROQ_API_KEY;
}

export function clientIA(): Groq {
  if (!client) client = new Groq({ timeout: 30_000, maxRetries: 1 });
  return client;
}

/** Journalise une erreur IA sans jamais écrire le contenu envoyé (données de santé). */
export function journaliserErreurIA(contexte: string, e: unknown) {
  if (e instanceof AuthenticationError) console.error(`[IA] ${contexte} : clé GROQ_API_KEY invalide.`);
  else if (e instanceof RateLimitError) console.error(`[IA] ${contexte} : limite de débit Groq atteinte.`);
  else if (e instanceof APIError) console.error(`[IA] ${contexte} : erreur API Groq ${e.status}.`);
  else console.error(`[IA] ${contexte} : ${(e as Error).message}`);
}

/**
 * Appel JSON validé : renvoie l'objet conforme au schéma, ou null (IA inactive, erreur réseau,
 * JSON invalide, format non conforme). L'appelant retombe alors sur ses règles.
 */
export async function demanderJson<S extends z.ZodTypeAny>(
  contexte: string,
  systeme: string,
  utilisateur: string,
  schema: S,
  maxTokens = 1500,
): Promise<z.infer<S> | null> {
  if (!iaActive()) return null;
  try {
    const r = await clientIA().chat.completions.create({
      model: MODELE_IA,
      temperature: 0.2,
      // Modèle à raisonnement : le budget couvre le raisonnement + la réponse JSON.
      reasoning_effort: 'low',
      max_completion_tokens: maxTokens + 2000,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systeme },
        { role: 'user', content: utilisateur },
      ],
    });
    const brut = r.choices[0]?.message?.content;
    if (!brut) return null;
    const lu = schema.safeParse(JSON.parse(brut));
    if (!lu.success) {
      console.error(`[IA] ${contexte} : réponse hors format, règles conservées.`);
      return null;
    }
    return lu.data;
  } catch (e) {
    journaliserErreurIA(contexte, e);
    return null;
  }
}
