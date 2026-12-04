/**
 * Module 3 — Mon bébé (Bebe.dc.html).
 * Règle IA n° 3 : uniquement les mesures VALIDÉES extraites des comptes rendus (table mesures_foetales,
 * validee = 1) et les courbes de référence. Aucune estimation n'est calculée à partir d'une image.
 */
import type { FastifyPluginAsync } from 'fastify';
import { aujourdhui, versIso, type Bebe, type ImageEcho, type MesureFoetale, type ProchaineEchoBebe } from '@madeline/commun';
import { tous, un } from '../db.js';
import { exigerPatiente, idPatiente } from '../securite.js';

function lireImages(patienteId: string): ImageEcho[] {
  return tous<{ id: string; libelle: string; date: string; terme: string; document_id: string | null; fichier: string | null }>(
    'SELECT id, libelle, date, terme, document_id, fichier FROM images_echo WHERE patiente_id = ? ORDER BY date DESC',
    [patienteId],
  ).map((i) => ({ id: i.id, libelle: i.libelle, date: i.date, terme: i.terme, documentId: i.document_id, imageDisponible: !!i.fichier }));
}

function lireMesures(patienteId: string): MesureFoetale[] {
  return tous<Record<string, string | number | null>>(
    `SELECT m.*, d.titre AS source FROM mesures_foetales m JOIN documents d ON d.id = m.document_id
     WHERE m.patiente_id = ? AND m.validee = 1 ORDER BY m.date DESC, m.sa_semaines DESC, m.sa_jours DESC`,
    [patienteId],
  ).map((m) => ({
    id: String(m.id),
    documentId: String(m.document_id),
    source: String(m.source),
    date: String(m.date),
    saSemaines: Number(m.sa_semaines),
    saJours: Number(m.sa_jours),
    pc: m.pc === null ? null : Number(m.pc),
    pa: m.pa === null ? null : Number(m.pa),
    lf: m.lf === null ? null : Number(m.lf),
    lcc: m.lcc === null ? null : Number(m.lcc),
    epf: m.epf === null ? null : Number(m.epf),
  }));
}

function prochaineEcho(patienteId: string): ProchaineEchoBebe | null {
  const e = un<{ titre: string; date: string | null; date_fin: string | null; libelle_quand: string | null }>(
    `SELECT titre, date, date_fin, libelle_quand FROM etapes
     WHERE patiente_id = ? AND type = 'echographie' AND statut IN ('confirme','prescrit','a_planifier')
     AND (date IS NULL OR COALESCE(date_fin, date) >= ?) ORDER BY date IS NULL, date LIMIT 1`,
    [patienteId, versIso(aujourdhui())],
  );
  return e ? { titre: e.titre, date: e.date, dateFin: e.date_fin, libelleQuand: e.libelle_quand } : null;
}

export const routes: FastifyPluginAsync = async (app) => {
  app.get('/patiente/bebe', { preHandler: exigerPatiente }, async (req): Promise<Bebe> => {
    const id = idPatiente(req);
    const p = un<{ dpa: string }>('SELECT dpa FROM patientes WHERE id = ?', [id])!;
    const mesures = lireMesures(id);
    // Dernière mesure validée : la plus récente portant un poids fœtal estimé, sinon la plus récente.
    const source = mesures.find((m) => m.epf !== null) ?? mesures[0] ?? null;
    return {
      dpa: p.dpa,
      images: lireImages(id),
      estimations: { epf: source?.epf ?? null, source },
      mesures,
      prochaineEcho: prochaineEcho(id),
    };
  });

  app.get('/patiente/bebe/images', { preHandler: exigerPatiente }, async (req) => lireImages(idPatiente(req)));
  app.get('/patiente/bebe/mesures', { preHandler: exigerPatiente }, async (req) => lireMesures(idPatiente(req)));
};
