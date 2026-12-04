/**
 * Module 5 — Médicaments (maquette : Medicaments.dc.html).
 * - Rappels de prise du jour (depuis `traitements.horaires`) ; cocher = enregistrer une prise.
 * - Vérifications de l'IA pharmaceutique : texte patiente, source, niveau de preuve, mise à jour ;
 *   la conclusion n'apparaît qu'une fois validée par le pharmacien (aucune réponse générative libre).
 * - Traitements en cours avec informations grossesse / allaitement (CRAT), historique.
 * L'IA ne modifie jamais un traitement prescrit.
 */
import type { FastifyPluginAsync } from 'fastify';
import {
  aujourdhui,
  dateLocale,
  jourMois,
  versIso,
  type Medicaments,
  type MedicamentsHistorique,
  type MedicamentsRappel,
  type MedicamentsTraitement,
  type MedicamentsVerification,
  type OrigineTraitement,
} from '@madeline/commun';
import { executer, inserer, json, tous, un } from '../db.js';
import { ErreurHttp, exigerPatiente, idPatiente } from '../securite.js';

type LigneTraitement = {
  id: string;
  nom: string;
  posologie: string;
  origine: OrigineTraitement;
  debut: string | null;
  fin: string | null;
  actif: number;
  horaires: string;
  info_grossesse: string | null;
  info_allaitement: string | null;
  historique: string | null;
};

const JOUR_MS = 86_400_000;
const ecartJours = (a: string, b: string) => Math.round((dateLocale(b).getTime() - dateLocale(a).getTime()) / JOUR_MS);

/** « jour 2 sur 7 » pour un traitement à durée déterminée. */
function jourDuTraitement(t: LigneTraitement, date: string): string | null {
  if (!t.debut || !t.fin) return null;
  const total = ecartJours(t.debut, t.fin) + 1;
  const n = ecartJours(t.debut, date) + 1;
  return total > 1 && n >= 1 && n <= total ? `jour ${n} sur ${total}` : null;
}

function enCours(t: LigneTraitement, date: string): boolean {
  return t.actif === 1 && (!t.debut || t.debut <= date) && (!t.fin || t.fin >= date);
}

function lireTraitements(patienteId: string): LigneTraitement[] {
  return tous<LigneTraitement>('SELECT * FROM traitements WHERE patiente_id = ? ORDER BY rowid', [patienteId]);
}

function rappelsDuJour(traitements: LigneTraitement[], date: string): MedicamentsRappel[] {
  const rappels: MedicamentsRappel[] = [];
  for (const t of traitements.filter((x) => enCours(x, date))) {
    const jour = jourDuTraitement(t, date);
    for (const h of json<{ heure: string; detail: string }[]>(t.horaires, [])) {
      const faite = !!un('SELECT 1 FROM prises WHERE traitement_id = ? AND date = ? AND heure = ?', [t.id, date, h.heure]);
      rappels.push({ traitementId: t.id, nom: t.nom, heure: h.heure, detail: [h.detail, jour].filter(Boolean).join(' · '), faite });
    }
  }
  return rappels.sort((a, b) => a.heure.localeCompare(b.heure));
}

function lireVerifications(patienteId: string): MedicamentsVerification[] {
  return tous<Record<string, string | null>>(
    `SELECT v.*, u.structure, u.prenom, u.nom FROM verifications_pharma v
     LEFT JOIN utilisateurs u ON u.id = v.valide_par
     WHERE v.patiente_id = ? AND v.statut IN ('a_verifier','validee')
     ORDER BY CASE v.statut WHEN 'a_verifier' THEN 0 ELSE 1 END, v.rowid`,
    [patienteId],
  ).map((v) => {
    const validee = v.statut === 'validee';
    return {
      id: v.id!,
      type: v.type!,
      titre: v.titre!,
      texte: v.texte_patiente!,
      source: v.source!,
      niveauPreuve: v.niveau_preuve!,
      miseAJour: v.mise_a_jour!,
      statut: validee ? 'validee' : 'a_verifier',
      // Seule la conclusion validée par le pharmacien est montrée (jamais la proposition de l'IA).
      conclusion: validee ? v.conclusion : null,
      validePar: validee ? (v.structure ?? ([v.prenom, v.nom].filter(Boolean).join(' ') || null)) : null,
      valideLe: validee && v.valide_le ? versIso(new Date(v.valide_le)) : null,
    };
  });
}

function versTraitement(t: LigneTraitement): MedicamentsTraitement {
  return { id: t.id, nom: t.nom, posologie: t.posologie, origine: t.origine, infoGrossesse: t.info_grossesse, infoAllaitement: t.info_allaitement };
}

function historique(traitements: LigneTraitement[], date: string): MedicamentsHistorique[] {
  return traitements
    .filter((t) => t.actif === 0 || (t.fin != null && t.fin < date) || t.historique != null)
    .map((t): MedicamentsHistorique => {
      const termine = t.actif === 0 || (t.fin != null && t.fin < date);
      const periode = t.debut && t.fin ? `${jourMois(t.debut)} → ${jourMois(t.fin)}` : t.debut ? `Depuis le ${jourMois(t.debut)}` : '';
      return { id: t.id, nom: t.nom, detail: t.historique ?? periode, etat: termine ? 'termine' : 'ponctuel' };
    })
    .sort((a, b) => (a.etat === b.etat ? 0 : a.etat === 'termine' ? -1 : 1));
}

export const routes: FastifyPluginAsync = async (app) => {
  app.get('/patiente/medicaments', { preHandler: exigerPatiente }, async (req): Promise<Medicaments> => {
    const id = idPatiente(req);
    const date = versIso(aujourdhui());
    const traitements = lireTraitements(id);
    return {
      date,
      rappels: rappelsDuJour(traitements, date),
      verifications: lireVerifications(id),
      traitements: traitements.filter((t) => enCours(t, date) || (t.actif === 1 && t.debut != null && t.debut > date)).map(versTraitement),
      historique: historique(traitements, date),
    };
  });

  /** Coche / décoche une prise du jour. */
  app.post<{ Body: { traitementId?: string; heure?: string; faite?: boolean } }>(
    '/patiente/medicaments/prises',
    { preHandler: exigerPatiente },
    async (req) => {
      const id = idPatiente(req);
      const { traitementId = '', heure = '', faite = true } = req.body;
      const date = versIso(aujourdhui());
      const t = un<LigneTraitement>('SELECT * FROM traitements WHERE id = ? AND patiente_id = ?', [traitementId, id]);
      if (!t || !enCours(t, date) || !json<{ heure: string }[]>(t.horaires, []).some((h) => h.heure === heure)) {
        throw new ErreurHttp(400, 'Rappel de prise inconnu.');
      }
      if (faite) {
        executer('INSERT OR IGNORE INTO prises (id, traitement_id, date, heure, faite_le) VALUES (lower(hex(randomblob(16))), ?, ?, ?, ?)', [traitementId, date, heure, new Date().toISOString()]);
      } else {
        executer('DELETE FROM prises WHERE traitement_id = ? AND date = ? AND heure = ?', [traitementId, date, heure]);
      }
      return { ok: true as const };
    },
  );

  /**
   * Ajout par la patiente d'un médicament ou complément pris sans ordonnance (automédication).
   * Aucune information grossesse / allaitement n'est inventée : elle reste « à vérifier avec votre pharmacien ».
   */
  app.post<{ Body: { nom?: string; posologie?: string } }>(
    '/patiente/medicaments/traitements',
    { preHandler: exigerPatiente },
    async (req): Promise<MedicamentsTraitement> => {
      const id = idPatiente(req);
      const nom = (req.body.nom ?? '').trim();
      const posologie = (req.body.posologie ?? '').trim() || 'Si besoin';
      if (nom.length < 2 || nom.length > 80) throw new ErreurHttp(400, 'Indiquez le nom du médicament ou du complément.');
      if (posologie.length > 120) throw new ErreurHttp(400, 'Posologie trop longue.');
      const tid = inserer('traitements', { patiente_id: id, nom, posologie, origine: 'automedication', debut: versIso(aujourdhui()), actif: 1, horaires: [] });
      return versTraitement(un<LigneTraitement>('SELECT * FROM traitements WHERE id = ?', [tid])!);
    },
  );
};
