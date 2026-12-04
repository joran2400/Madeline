/**
 * Accès à la base de données.
 * Développement : SQLite intégré à Node.js (aucune installation). Production : PostgreSQL chez un
 * hébergeur certifié HDS — les requêtes sont écrites en SQL standard pour faciliter la migration.
 */
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = dirname(fileURLToPath(import.meta.url));
export const CHEMIN_DB = process.env.MADELINE_DB ?? join(ici, '..', 'donnees', 'madeline.db');

let db: DatabaseSync | null = null;

export function ouvrirBase(): DatabaseSync {
  if (db) return db;
  mkdirSync(dirname(CHEMIN_DB), { recursive: true });
  db = new DatabaseSync(CHEMIN_DB);
  db.exec('PRAGMA foreign_keys = ON;');
  return db;
}

/** Supprime la base et recrée le schéma vide. */
export function recreerBase(): DatabaseSync {
  if (db) {
    db.close();
    db = null;
  }
  for (const suffixe of ['', '-wal', '-shm']) {
    if (existsSync(CHEMIN_DB + suffixe)) rmSync(CHEMIN_DB + suffixe);
  }
  const base = ouvrirBase();
  base.exec(readFileSync(join(ici, 'schema.sql'), 'utf8'));
  // Tables propres à un module : src/modules/<module>.sql (facultatif).
  const dossierModules = join(ici, 'modules');
  for (const f of readdirSync(dossierModules).filter((n) => n.endsWith('.sql')).sort()) {
    base.exec(readFileSync(join(dossierModules, f), 'utf8'));
  }
  return base;
}

export function baseExiste(): boolean {
  return existsSync(CHEMIN_DB);
}

type Params = Record<string, SQLInputValue> | SQLInputValue[];

function lier(sql: string, params?: Params) {
  const stmt = ouvrirBase().prepare(sql);
  return { stmt, args: params === undefined ? [] : Array.isArray(params) ? params : [params] };
}

/** Toutes les lignes. Paramètres nommés (`:nom`) via un objet, ou positionnels (`?`) via un tableau. */
export function tous<T = Record<string, unknown>>(sql: string, params?: Params): T[] {
  const { stmt, args } = lier(sql, params);
  return stmt.all(...(args as SQLInputValue[])) as T[];
}

/** Première ligne ou undefined. */
export function un<T = Record<string, unknown>>(sql: string, params?: Params): T | undefined {
  const { stmt, args } = lier(sql, params);
  return stmt.get(...(args as SQLInputValue[])) as T | undefined;
}

/** INSERT / UPDATE / DELETE. Renvoie le nombre de lignes modifiées. */
export function executer(sql: string, params?: Params): number {
  const { stmt, args } = lier(sql, params);
  return Number(stmt.run(...(args as SQLInputValue[])).changes);
}

/** Tables dont la clé primaire n'est pas une colonne `id`. */
const TABLES_SANS_ID = new Set(['taches_faites', 'objectifs_glycemiques']);

/** Insère un objet dans une table (les clés sont les noms de colonnes). Les objets/tableaux sont sérialisés en JSON. */
export function inserer(table: string, ligne: Record<string, unknown>): string {
  const valeurs: Record<string, SQLInputValue> = {};
  const id = (ligne.id as string | undefined) ?? (TABLES_SANS_ID.has(table) ? undefined : randomUUID());
  const complet = id ? { id, ...ligne } : ligne;
  for (const [k, v] of Object.entries(complet)) {
    valeurs[k] =
      v === undefined || v === null
        ? null
        : typeof v === 'boolean'
          ? v ? 1 : 0
          : typeof v === 'object'
            ? JSON.stringify(v)
            : (v as SQLInputValue);
  }
  const cols = Object.keys(valeurs);
  ouvrirBase()
    .prepare(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map((c) => ':' + c).join(', ')})`)
    .run(valeurs);
  return id ?? '';
}

/** Exécute une fonction dans une transaction. */
export function transaction<T>(fn: () => T): T {
  const base = ouvrirBase();
  base.exec('BEGIN');
  try {
    const r = fn();
    base.exec('COMMIT');
    return r;
  } catch (e) {
    base.exec('ROLLBACK');
    throw e;
  }
}

/** Analyse une colonne JSON. */
export function json<T>(valeur: unknown, defaut: T): T {
  if (typeof valeur !== 'string') return defaut;
  try {
    return JSON.parse(valeur) as T;
  } catch {
    return defaut;
  }
}

export const nouvelId = randomUUID;
