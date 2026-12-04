/**
 * Client HTTP minimal partagé par l'app patiente et l'espace pro.
 * Chaque module ajoute ses fonctions dans packages/commun/src/api/<module>.ts.
 */

type Config = {
  urlBase: string;
  lireJeton: () => string | null | Promise<string | null>;
  /** Appelé quand le serveur répond 401 (session expirée). */
  surNonAutorise?: () => void;
};

let config: Config = { urlBase: 'http://localhost:3001/api', lireJeton: () => null };

export function configurerApi(c: Partial<Config>) {
  config = { ...config, ...c };
}

export function urlApi(): string {
  return config.urlBase;
}

export class ErreurApi extends Error {
  constructor(
    public statut: number,
    message: string,
  ) {
    super(message);
  }
}

async function requete<T>(methode: string, chemin: string, corps?: unknown): Promise<T> {
  const jeton = await config.lireJeton();
  const reponse = await fetch(`${config.urlBase}${chemin}`, {
    method: methode,
    headers: {
      ...(corps !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}),
    },
    body: corps !== undefined ? JSON.stringify(corps) : undefined,
  });
  if (reponse.status === 401) config.surNonAutorise?.();
  if (!reponse.ok) {
    let message = `Erreur ${reponse.status}`;
    try {
      const j = (await reponse.json()) as { message?: string };
      if (j.message) message = j.message;
    } catch {
      /* corps non JSON */
    }
    throw new ErreurApi(reponse.status, message);
  }
  if (reponse.status === 204) return undefined as T;
  return (await reponse.json()) as T;
}

export const http = {
  get: <T>(chemin: string) => requete<T>('GET', chemin),
  post: <T>(chemin: string, corps?: unknown) => requete<T>('POST', chemin, corps ?? {}),
  put: <T>(chemin: string, corps?: unknown) => requete<T>('PUT', chemin, corps ?? {}),
  patch: <T>(chemin: string, corps?: unknown) => requete<T>('PATCH', chemin, corps ?? {}),
  delete: <T>(chemin: string) => requete<T>('DELETE', chemin),
};
