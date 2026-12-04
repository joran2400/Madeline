/**
 * Authentification et contrôle d'accès.
 * - Patiente : n'accède qu'à son propre dossier.
 * - Professionnel : n'accède à une patiente que via un accès QR code valide (24 h),
 *   limité aux catégories cochées par la patiente. Chaque lecture est journalisée (RGPD).
 */
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { CategoriePartage, TypePro } from '@madeline/commun';
import { executer, inserer, json, tous } from './db.js';

export type Role = 'patiente' | TypePro;

export type Jeton = { sub: string; role: Role; patienteId: string | null };

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: Jeton;
    user: Jeton;
  }
}

export function hacherMotDePasse(motDePasse: string): string {
  const sel = randomBytes(16).toString('hex');
  return `${sel}:${scryptSync(motDePasse, sel, 32).toString('hex')}`;
}

export function verifierMotDePasse(motDePasse: string, stocke: string): boolean {
  const [sel, hash] = stocke.split(':');
  const calcule = scryptSync(motDePasse, sel, 32);
  return timingSafeEqual(calcule, Buffer.from(hash, 'hex'));
}

export class ErreurHttp extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

async function authentifier(req: FastifyRequest) {
  try {
    await req.jwtVerify();
  } catch {
    throw new ErreurHttp(401, 'Session expirée, veuillez vous reconnecter.');
  }
}

/** preHandler : utilisatrice patiente connectée. Utiliser ensuite `idPatiente(req)`. */
export async function exigerPatiente(req: FastifyRequest, _rep: FastifyReply) {
  await authentifier(req);
  if (req.user.role !== 'patiente' || !req.user.patienteId) throw new ErreurHttp(403, 'Réservé aux patientes.');
}

/** preHandler : professionnel connecté (optionnellement d'un type précis). */
export function exigerPro(...types: TypePro[]) {
  return async (req: FastifyRequest, _rep: FastifyReply) => {
    await authentifier(req);
    if (req.user.role === 'patiente') throw new ErreurHttp(403, 'Réservé aux professionnels.');
    if (types.length && !types.includes(req.user.role as TypePro)) throw new ErreurHttp(403, 'Espace non autorisé pour votre profession.');
  };
}

export function idPatiente(req: FastifyRequest): string {
  return req.user.patienteId!;
}

export type Acces = {
  id: string;
  patiente_id: string;
  type_pro: TypePro;
  categories: CategoriePartage[];
  expire_le: string;
};

/**
 * Vérifie qu'un professionnel a un accès valide à la patiente pour la catégorie demandée,
 * et journalise la lecture. Lève 403 sinon.
 */
export function verifierAccesPro(req: FastifyRequest, patienteId: string, categorie: CategoriePartage): Acces {
  // Un professionnel peut avoir plusieurs accès valides (plusieurs QR codes) : on retient celui qui couvre la catégorie.
  const lignes = tous<Record<string, string>>(
    `SELECT * FROM acces WHERE patiente_id = ? AND pro_id = ? AND revoque = 0 AND expire_le > ? ORDER BY expire_le DESC`,
    [patienteId, req.user.sub, new Date().toISOString()],
  );
  if (!lignes.length) throw new ErreurHttp(403, 'Aucun accès valide : demandez à la patiente de générer un nouveau QR code.');
  const tousLesAcces: Acces[] = lignes.map((l) => ({
    id: l.id,
    patiente_id: l.patiente_id,
    type_pro: l.type_pro as TypePro,
    categories: json<CategoriePartage[]>(l.categories, []),
    expire_le: l.expire_le,
  }));
  const acces = tousLesAcces.find((a) => a.categories.includes(categorie));
  if (!acces) throw new ErreurHttp(403, `La patiente n'a pas partagé cette catégorie (${categorie}).`);
  inserer('journal_acces', {
    acces_id: acces.id,
    pro_id: req.user.sub,
    patiente_id: patienteId,
    ressource: `${req.method} ${req.routeOptions.url ?? req.url}`,
    le: new Date().toISOString(),
  });
  return acces;
}

/** Variante qui renvoie null au lieu de lever une erreur (pour afficher « non partagé »). */
export function accesProSiAutorise(req: FastifyRequest, patienteId: string, categorie: CategoriePartage): Acces | null {
  try {
    return verifierAccesPro(req, patienteId, categorie);
  } catch (e) {
    if (e instanceof ErreurHttp && e.statusCode === 403) return null;
    throw e;
  }
}

/** Révoque les accès expirés (nettoyage). */
export function purgerAccesExpires() {
  executer('UPDATE acces SET revoque = 1 WHERE revoque = 0 AND expire_le <= ?', [new Date().toISOString()]);
}
