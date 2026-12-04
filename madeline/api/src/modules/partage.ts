/**
 * Partage par QR code et accès des professionnels.
 * Règle : code valable 24 h, limité aux catégories cochées par la patiente ; chaque lecture est journalisée.
 */
import { randomInt } from 'node:crypto';
import type { FastifyPluginAsync } from 'fastify';
import { aujourdhui, versIso, CATEGORIES_PARTAGE, DUREE_ACCES_HEURES, type CategoriePartage, type TypePro } from '@madeline/commun';
import { executer, inserer, json, tous, un } from '../db.js';
import { ErreurHttp, exigerPatiente, exigerPro, idPatiente, verifierAccesPro } from '../securite.js';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TYPES_PRO: TypePro[] = ['sage_femme', 'biologiste', 'pharmacien'];

function genererCode(): string {
  const bloc = () => Array.from({ length: 3 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
  return `MDL-${bloc()}-${bloc()}`;
}

type LigneAcces = { id: string; patiente_id: string; code: string; type_pro: TypePro; categories: string; cree_le: string; expire_le: string; pro_id: string | null; utilise_le: string | null; revoque: number };

function versPartage(a: LigneAcces) {
  return { id: a.id, code: a.code, typePro: a.type_pro, categories: json<CategoriePartage[]>(a.categories, []), creeLe: a.cree_le, expireLe: a.expire_le, utilise: !!a.pro_id };
}

function initiales(prenom: string, nom: string) {
  return (prenom[0] + nom[0]).toUpperCase();
}

export const routes: FastifyPluginAsync = async (app) => {
  // ───── Côté patiente ─────

  app.post<{ Body: { typePro?: TypePro; categories?: CategoriePartage[] } }>('/patiente/partages', { preHandler: exigerPatiente }, async (req) => {
    const { typePro, categories = [] } = req.body;
    if (!typePro || !TYPES_PRO.includes(typePro)) throw new ErreurHttp(400, 'Professionnel inconnu.');
    const valides = CATEGORIES_PARTAGE.map((c) => c.id as CategoriePartage);
    const cats = [...new Set(categories)].filter((c) => valides.includes(c));
    if (!cats.length) throw new ErreurHttp(400, 'Cochez au moins une catégorie à partager.');
    const maintenant = new Date();
    const ligne = {
      patiente_id: idPatiente(req),
      code: genererCode(),
      type_pro: typePro,
      categories: cats,
      cree_le: maintenant.toISOString(),
      expire_le: new Date(maintenant.getTime() + DUREE_ACCES_HEURES * 3600_000).toISOString(),
    };
    const id = inserer('acces', ligne);
    return versPartage(un<LigneAcces>('SELECT * FROM acces WHERE id = ?', [id])!);
  });

  app.get('/patiente/partages', { preHandler: exigerPatiente }, async (req) => {
    return tous<LigneAcces>('SELECT * FROM acces WHERE patiente_id = ? AND revoque = 0 AND expire_le > ? ORDER BY cree_le DESC', [idPatiente(req), new Date().toISOString()]).map(versPartage);
  });

  app.delete<{ Params: { id: string } }>('/patiente/partages/:id', { preHandler: exigerPatiente }, async (req, rep) => {
    executer('UPDATE acces SET revoque = 1 WHERE id = ? AND patiente_id = ?', [req.params.id, idPatiente(req)]);
    return rep.code(204).send();
  });

  /** Traçabilité RGPD : qui a consulté quoi. */
  app.get('/patiente/partages/journal', { preHandler: exigerPatiente }, async (req) => {
    return tous(
      `SELECT j.le, j.ressource, u.role, u.structure FROM journal_acces j JOIN utilisateurs u ON u.id = j.pro_id
       WHERE j.patiente_id = ? ORDER BY j.le DESC LIMIT 100`,
      [idPatiente(req)],
    );
  });

  // ───── Côté professionnel ─────

  /** Le professionnel scanne (ou saisit) le code du QR code. */
  app.post<{ Body: { code?: string } }>('/pro/acces', { preHandler: exigerPro() }, async (req) => {
    const code = (req.body.code ?? '').trim().toUpperCase();
    const a = un<LigneAcces>('SELECT * FROM acces WHERE code = ?', [code]);
    if (!a || a.revoque || a.expire_le <= new Date().toISOString()) throw new ErreurHttp(404, 'Code invalide ou expiré.');
    if (a.type_pro !== req.user.role) throw new ErreurHttp(403, "Ce code a été généré pour un autre type de professionnel.");
    if (a.pro_id && a.pro_id !== req.user.sub) throw new ErreurHttp(403, 'Ce code a déjà été utilisé par un autre professionnel.');
    executer('UPDATE acces SET pro_id = ?, utilise_le = ? WHERE id = ?', [req.user.sub, new Date().toISOString(), a.id]);
    return { patienteId: a.patiente_id, ...versPartage(a) };
  });

  /** Patientes accessibles (accès valide) pour le professionnel connecté. */
  app.get('/pro/patientes', { preHandler: exigerPro() }, async (req) => {
    const lignes = tous<LigneAcces & { prenom: string; nom: string; dpa: string }>(
      `SELECT a.*, p.prenom, p.nom, p.dpa FROM acces a JOIN patientes p ON p.id = a.patiente_id
       WHERE a.pro_id = ? AND a.revoque = 0 AND a.expire_le > ? ORDER BY a.cree_le ASC`,
      [req.user.sub, new Date().toISOString()],
    );
    // Plusieurs accès valides pour une même patiente : on fusionne les catégories.
    const parPatiente = new Map<string, (typeof lignes)[number]>();
    for (const l of lignes) {
      const deja = parPatiente.get(l.patiente_id);
      if (!deja) parPatiente.set(l.patiente_id, { ...l });
      else {
        const cats = new Set([...json<string[]>(deja.categories, []), ...json<string[]>(l.categories, [])]);
        deja.categories = JSON.stringify([...cats]);
        if (l.expire_le > deja.expire_le) deja.expire_le = l.expire_le;
      }
    }
    return [...parPatiente.values()].map((l) => ({
        id: l.patiente_id,
        prenom: l.prenom,
        nom: l.nom,
        initiales: initiales(l.prenom, l.nom),
        dpa: l.dpa,
        // Seules les alertes des catégories partagées par la patiente sont comptées.
        alertesAVerifier: tous<{ categorie: string }>("SELECT categorie FROM alertes WHERE patiente_id = ? AND statut = 'a_verifier'", [l.patiente_id]).filter((a) =>
          json<string[]>(l.categories, []).includes(a.categorie),
        ).length,
        acces: versPartage(l),
      }));
  });

  /** Contexte clinique utile (catégorie « contexte »). */
  app.get<{ Params: { id: string } }>('/pro/patientes/:id/contexte', { preHandler: exigerPro() }, async (req) => {
    const acces = verifierAccesPro(req, req.params.id, 'contexte');
    const p = un<Record<string, string | number | null>>(
      `SELECT p.*, m.nom AS maternite_nom FROM patientes p LEFT JOIN maternites m ON m.id = p.maternite_id WHERE p.id = ?`,
      [req.params.id],
    )!;
    const prochaine = un<{ date: string; heure: string | null; titre: string }>(
      `SELECT date, heure, titre FROM etapes WHERE patiente_id = ? AND type = 'consultation' AND date >= ?
       AND statut IN ('confirme','prescrit') ORDER BY date LIMIT 1`,
      [req.params.id, versIso(aujourdhui())],
    );
    return {
      id: p.id,
      prenom: p.prenom,
      nom: p.nom,
      initiales: initiales(String(p.prenom), String(p.nom)),
      dpa: p.dpa,
      groupeSanguin: p.groupe_sanguin,
      rhesus: p.rhesus,
      toxoImmunisee: p.toxo_immunisee == null ? null : !!p.toxo_immunisee,
      diabeteDepuis: p.diabete_gestationnel_depuis,
      maternite: p.maternite_nom,
      prochaineConsultation: prochaine ?? null,
      acces: { expireLe: acces.expire_le, categories: acces.categories, typePro: acces.type_pro },
    };
  });
};
