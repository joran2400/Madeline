/** Accueil patiente (Main.dc.html) : tâches du jour, prochains rendez-vous, suggestion IA, contact d'urgence. */
import type { FastifyPluginAsync } from 'fastify';
import { aujourdhui, decimal, heureFr, versIso, type Accueil, type ContactUrgence, type RendezVousAccueil, type SuggestionIA, type TacheAccueil } from '@madeline/commun';
import { executer, json, tous, un } from '../db.js';
import { ErreurHttp, exigerPatiente, idPatiente } from '../securite.js';

/** Rappels de glycémie (diabète gestationnel). */
export const RAPPELS_GLYCEMIE = [
  { moment: 'a_jeun', libelle: 'Glycémie à jeun', heure: '07:30' },
  { moment: 'apres_petit_dejeuner', libelle: 'Glycémie après le petit-déjeuner', heure: '09:00' },
  { moment: 'apres_dejeuner', libelle: 'Glycémie après le déjeuner', heure: '14:00' },
  { moment: 'apres_diner', libelle: 'Glycémie après le dîner', heure: '21:00' },
] as const;

/** Toutes les tâches du jour (rappels de glycémie + prises des traitements prescrits), triées par heure. */
export function tachesDuJour(patienteId: string, date = versIso(aujourdhui())): TacheAccueil[] {
  const patiente = un<{ diabete_gestationnel_depuis: string | null }>('SELECT diabete_gestationnel_depuis FROM patientes WHERE id = ?', [patienteId]);
  const cochees = new Set(tous<{ cle: string }>('SELECT cle FROM taches_faites WHERE patiente_id = ? AND date = ?', [patienteId, date]).map((t) => t.cle));
  const taches: TacheAccueil[] = [];

  if (patiente?.diabete_gestationnel_depuis) {
    for (const r of RAPPELS_GLYCEMIE) {
      const mesure = un<{ heure: string; valeur: number }>('SELECT heure, valeur FROM glycemies WHERE patiente_id = ? AND date = ? AND moment = ? ORDER BY heure DESC LIMIT 1', [patienteId, date, r.moment]);
      const cle = `glycemie:${r.moment}`;
      taches.push({
        cle,
        type: 'glycemie',
        libelle: r.libelle,
        heure: r.heure,
        faite: !!mesure || cochees.has(cle),
        detail: mesure ? `${heureFr(mesure.heure)} · ${decimal(mesure.valeur)} g/L` : `Rappel à ${heureFr(r.heure)}`,
      });
    }
  }

  const traitements = tous<{ id: string; nom: string; horaires: string }>(
    `SELECT id, nom, horaires FROM traitements WHERE patiente_id = ? AND actif = 1 AND origine = 'prescrit'
     AND (debut IS NULL OR debut <= ?) AND (fin IS NULL OR fin >= ?)`,
    [patienteId, date, date],
  );
  for (const t of traitements) {
    for (const h of json<{ heure: string; detail: string }[]>(t.horaires, [])) {
      const prise = un('SELECT 1 FROM prises WHERE traitement_id = ? AND date = ? AND heure = ?', [t.id, date, h.heure]);
      taches.push({ cle: `prise:${t.id}:${h.heure}`, type: 'medicament', libelle: t.nom, heure: h.heure, faite: !!prise, detail: `Rappel à ${heureFr(h.heure)} · ${h.detail.split(' · ')[0]}` });
    }
  }
  return taches.sort((a, b) => a.heure.localeCompare(b.heure));
}

/** Sélection de l'accueil : la dernière tâche faite, puis les deux suivantes à faire. */
function selectionAccueil(taches: TacheAccueil[]): TacheAccueil[] {
  const iDerniereFaite = taches.map((t) => t.faite).lastIndexOf(true);
  const avant = iDerniereFaite >= 0 ? [taches[iDerniereFaite]] : [];
  const aFaire = taches.filter((t, i) => !t.faite && i > iDerniereFaite).slice(0, 3 - avant.length);
  const choix = [...avant, ...aFaire];
  return choix.length ? choix : taches.slice(-3);
}

export function lireContact(patienteId: string): ContactUrgence {
  const m = un<{ nom: string; numero_information: string; numero_urgence: string; message_alerte: string }>(
    'SELECT m.* FROM maternites m JOIN patientes p ON p.maternite_id = m.id WHERE p.id = ?',
    [patienteId],
  );
  return {
    maternite: m?.nom ?? 'Maternité',
    numeroInformation: m?.numero_information ?? '',
    numeroUrgence: m?.numero_urgence ?? '15',
    messageAlerte: m?.message_alerte ?? 'En cas de doute, appelez sans attendre.',
  };
}

export function versSuggestion(s: Record<string, string>): SuggestionIA {
  return {
    id: s.id,
    fonction: s.fonction as SuggestionIA['fonction'],
    titre: s.titre,
    explication: s.explication,
    source: s.source,
    libelleAction: s.libelle_action ?? null,
    libelleResultat: s.libelle_resultat ?? null,
    statut: s.statut as SuggestionIA['statut'],
  };
}

export const routes: FastifyPluginAsync = async (app) => {
  app.get('/patiente/accueil', { preHandler: exigerPatiente }, async (req): Promise<Accueil> => {
    const id = idPatiente(req);
    const p = un<{ prenom: string; nom: string; dpa: string }>('SELECT prenom, nom, dpa FROM patientes WHERE id = ?', [id])!;
    const auj = versIso(aujourdhui());

    const rdv = tous<Record<string, string | null>>(
      `SELECT * FROM etapes WHERE patiente_id = ? AND date IS NOT NULL AND COALESCE(date_fin, date) >= ?
       AND statut IN ('confirme','prescrit','a_planifier') ORDER BY date LIMIT 3`,
      [id, auj],
    ).map(
      (e): RendezVousAccueil => ({
        id: e.id!,
        titre: e.titre!,
        type: e.type as RendezVousAccueil['type'],
        date: e.date,
        dateFin: e.date_fin,
        heure: e.heure,
        professionnel: e.professionnel,
        statut: e.statut as RendezVousAccueil['statut'],
      }),
    );

    const suggestion = un<Record<string, string>>(
      "SELECT * FROM suggestions_ia WHERE patiente_id = ? AND ecran = 'accueil' AND statut = 'en_attente' ORDER BY cree_le DESC LIMIT 1",
      [id],
    );

    return {
      patiente: p,
      taches: selectionAccueil(tachesDuJour(id, auj)),
      prochainsRendezVous: rdv,
      suggestion: suggestion ? versSuggestion(suggestion) : null,
      notificationsNonLues: Number(un<{ n: number }>("SELECT COUNT(*) n FROM suggestions_ia WHERE patiente_id = ? AND statut = 'en_attente'", [id])!.n),
      medicamentsPointsAVerifier: Number(un<{ n: number }>("SELECT COUNT(*) n FROM verifications_pharma WHERE patiente_id = ? AND statut = 'a_verifier'", [id])!.n),
      contact: lireContact(id),
    };
  });

  app.get('/patiente/contact', { preHandler: exigerPatiente }, async (req) => lireContact(idPatiente(req)));

  /** Coche / décoche une tâche du jour. Les prises de médicaments sont enregistrées dans `prises`. */
  app.post<{ Body: { cle?: string; faite?: boolean } }>('/patiente/taches', { preHandler: exigerPatiente }, async (req) => {
    const id = idPatiente(req);
    const { cle = '', faite = true } = req.body;
    const date = versIso(aujourdhui());
    if (cle.startsWith('prise:')) {
      // 'prise:<traitementId>:<HH:MM>'
      const reste = cle.slice('prise:'.length);
      const traitementId = reste.slice(0, reste.indexOf(':'));
      const heure = reste.slice(reste.indexOf(':') + 1);
      const t = un('SELECT 1 FROM traitements WHERE id = ? AND patiente_id = ?', [traitementId, id]);
      if (!t || !/^\d{2}:\d{2}$/.test(heure)) throw new ErreurHttp(400, 'Tâche inconnue.');
      if (faite) {
        executer('INSERT OR IGNORE INTO prises (id, traitement_id, date, heure, faite_le) VALUES (lower(hex(randomblob(16))), ?, ?, ?, ?)', [traitementId, date, heure, new Date().toISOString()]);
      } else {
        executer('DELETE FROM prises WHERE traitement_id = ? AND date = ? AND heure = ?', [traitementId, date, heure]);
      }
    } else if (cle.startsWith('glycemie:')) {
      if (faite) {
        executer('INSERT OR IGNORE INTO taches_faites (patiente_id, date, cle) VALUES (?, ?, ?)', [id, date, cle]);
      } else {
        executer('DELETE FROM taches_faites WHERE patiente_id = ? AND date = ? AND cle = ?', [id, date, cle]);
      }
    } else {
      throw new ErreurHttp(400, 'Tâche inconnue.');
    }
    return { ok: true as const };
  });
};
