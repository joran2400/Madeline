/**
 * Module « pharmacien » — espace du pharmacien (maquette Pharmacien.dc.html).
 * Accès uniquement via un QR code valide, limité à la catégorie « traitements » ; chaque lecture est journalisée.
 * L'IA pharmaceutique (règles + sources de référence, sans IA générative) propose ; le pharmacien valide ou écarte.
 * Une conclusion validée est ensuite visible par la patiente (module Médicaments, table verifications_pharma).
 */
import type { FastifyPluginAsync } from 'fastify';
import { aujourdhui, ficheCrat, versIso, type TraitementPharma, type TraitementsPharma, type TransmissionPharma, type VerificationPharma } from '@madeline/commun';
import { executer, inserer, tous, un } from '../db.js';
import { ErreurHttp, exigerPro, verifierAccesPro } from '../securite.js';
import type { ContexteSeed } from '../seed.js';

type LigneTraitement = {
  id: string;
  nom: string;
  posologie: string;
  posologie_pro: string | null;
  origine: TraitementPharma['origine'];
  debut: string | null;
  libelle_debut: string | null;
  fin: string | null;
  actif: number;
  historique: string | null;
};

type LigneVerification = {
  id: string;
  type: string;
  titre: string;
  texte_pro: string;
  source: string;
  niveau_preuve: string;
  mise_a_jour: string;
  proposition: string | null;
  conclusion: string | null;
  statut: VerificationPharma['statut'];
  valide_par: string | null;
  valide_le: string | null;
};

function versVerification(v: LigneVerification, proId: string): VerificationPharma {
  return {
    id: v.id,
    type: v.type,
    titre: v.titre,
    textePro: v.texte_pro,
    source: v.source,
    niveauPreuve: v.niveau_preuve,
    miseAJour: v.mise_a_jour,
    proposition: v.proposition,
    conclusion: v.conclusion,
    statut: v.statut,
    valideLe: v.valide_le,
    parVous: v.valide_par === proId,
  };
}

export const routes: FastifyPluginAsync = async (app) => {
  const proPharma = { preHandler: exigerPro('pharmacien') };

  /** Traitements en cours (posologie pro, origine, statut CRAT) et historique. */
  app.get<{ Params: { id: string } }>('/pro/pharmacien/patientes/:id/traitements', proPharma, async (req): Promise<TraitementsPharma> => {
    const id = req.params.id;
    verifierAccesPro(req, id, 'traitements');
    const jour = versIso(aujourdhui());
    const lignes = tous<LigneTraitement>('SELECT * FROM traitements WHERE patiente_id = ? ORDER BY rowid', [id]);
    const enCours = lignes.filter((t) => t.actif === 1 && (!t.fin || t.fin >= jour));
    const passes = lignes.filter((t) => !enCours.includes(t));
    return {
      enCours: enCours.map((t) => {
        const fiche = ficheCrat(t.nom);
        return {
          id: t.id,
          nom: t.nom,
          posologie: t.posologie_pro ?? t.posologie,
          origine: t.origine,
          debut: t.debut,
          libelleDebut: t.libelle_debut,
          fin: t.fin,
          statutCrat: fiche?.statut ?? 'a_verifier',
          fiche,
        };
      }),
      historique: passes.map((t) => ({ id: t.id, nom: t.nom, historique: t.historique })),
    };
  });

  /** Interactions et risques à vérifier (propositions de l'IA pharmaceutique, sourcées). */
  app.get<{ Params: { id: string } }>('/pro/pharmacien/patientes/:id/verifications', proPharma, async (req): Promise<VerificationPharma[]> => {
    const id = req.params.id;
    verifierAccesPro(req, id, 'traitements');
    return tous<LigneVerification>(
      `SELECT * FROM verifications_pharma WHERE patiente_id = ? ORDER BY rowid`,
      [id],
    ).map((v) => versVerification(v, req.user.sub));
  });

  const decider = (decision: 'validee' | 'ecartee') =>
    async function (req: import('fastify').FastifyRequest<{ Params: { id: string; vid: string }; Body: { conclusion?: string } }>): Promise<VerificationPharma> {
      const { id, vid } = req.params;
      verifierAccesPro(req, id, 'traitements');
      const v = un<LigneVerification>('SELECT * FROM verifications_pharma WHERE id = ? AND patiente_id = ?', [vid, id]);
      if (!v) throw new ErreurHttp(404, 'Vérification introuvable.');
      if (v.statut !== 'a_verifier') throw new ErreurHttp(409, 'Cette vérification a déjà été traitée.');
      const conclusion = decision === 'validee' ? (req.body?.conclusion?.trim() || v.proposition) : null;
      if (decision === 'validee' && !conclusion) throw new ErreurHttp(400, 'Saisissez la conclusion à valider.');
      const le = new Date().toISOString();
      executer('UPDATE verifications_pharma SET statut = ?, conclusion = ?, valide_par = ?, valide_le = ? WHERE id = ?', [decision, conclusion, req.user.sub, le, vid]);
      return versVerification({ ...v, statut: decision, conclusion, valide_par: req.user.sub, valide_le: le }, req.user.sub);
    };

  /** Le pharmacien valide la conclusion (proposition de l'IA, éventuellement modifiée). */
  app.post<{ Params: { id: string; vid: string }; Body: { conclusion?: string } }>('/pro/pharmacien/patientes/:id/verifications/:vid/valider', proPharma, decider('validee'));
  /** Le pharmacien écarte la proposition de l'IA (rien n'est transmis à la patiente). */
  app.post<{ Params: { id: string; vid: string }; Body: { conclusion?: string } }>('/pro/pharmacien/patientes/:id/verifications/:vid/ecarter', proPharma, decider('ecartee'));

  /** Destinataires de la transmission à l'équipe soignante. */
  app.get<{ Params: { id: string } }>('/pro/pharmacien/patientes/:id/transmission', proPharma, async (req): Promise<TransmissionPharma> => {
    const id = req.params.id;
    verifierAccesPro(req, id, 'traitements');
    const p = un<{ nom: string }>('SELECT nom FROM patientes WHERE id = ?', [id])!;
    const sagesFemmes = tous<{ nom: string }>(
      `SELECT DISTINCT u.nom FROM acces a JOIN utilisateurs u ON u.id = a.pro_id WHERE a.patiente_id = ? AND a.type_pro = 'sage_femme'`,
      [id],
    ).map((u) => `Sage-femme ${u.nom}`);
    const diabeto = un<{ fixe_par: string }>('SELECT fixe_par FROM objectifs_glycemiques WHERE patiente_id = ?', [id]);
    return {
      destinataires: [...sagesFemmes, ...(diabeto ? [`${diabeto.fixe_par} · diabétologue`] : [])],
      civilite: `Mme ${p.nom}`,
    };
  });

  /** Message à l'équipe soignante (messagerie de coordination). */
  app.post<{ Params: { id: string }; Body: { texte?: string } }>('/pro/pharmacien/patientes/:id/messages', proPharma, async (req) => {
    const id = req.params.id;
    verifierAccesPro(req, id, 'traitements');
    const texte = (req.body?.texte ?? '').trim();
    if (!texte) throw new ErreurHttp(400, 'Le message est vide.');
    if (texte.length > 4000) throw new ErreurHttp(400, 'Message trop long.');
    const u = un<{ structure: string | null; nom: string }>('SELECT structure, nom FROM utilisateurs WHERE id = ?', [req.user.sub])!;
    const creeLe = new Date().toISOString();
    const mid = inserer('messages_coordination', { patiente_id: id, auteur_id: req.user.sub, auteur_libelle: u.structure ?? `Pharmacien ${u.nom}`, texte, cree_le: creeLe });
    return { id: mid, creeLe };
  });
};

/** Données de démo propres au module : aucune (le seed principal contient traitements et vérifications). */
export function seed(_ctx: ContexteSeed) {}
