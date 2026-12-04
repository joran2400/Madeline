/**
 * Calculs de terme à partir de la date prévue d'accouchement (DPA).
 * La maquette (26 SA + 2 j, J-96 avant le 1er mars) suppose DPA = début théorique + 280 jours (40 SA).
 *
 * ⚠️ À faire valider par un professionnel avant mise en production (BRIEF §4) : en France, le terme
 * est souvent fixé à 41 SA (287 jours), ce qui changerait cette constante.
 */

const JOUR_MS = 24 * 60 * 60 * 1000;
const DUREE_GROSSESSE_JOURS = 280;

/** Analyse une date "AAAA-MM-JJ" en date locale à minuit (évite les décalages de fuseau). */
export function dateLocale(iso: string): Date {
  const [a, m, j] = iso.split('-').map(Number);
  return new Date(a, m - 1, j);
}

function joursEntre(debut: Date, fin: Date): number {
  return Math.round((fin.getTime() - debut.getTime()) / JOUR_MS);
}

export type Terme = {
  semaines: number;
  jours: number;
  /** Jours restants avant la DPA. */
  joursRestants: number;
  /** Avancement de 0 à 1. */
  progression: number;
  /** Mois de grossesse (1 à 9). */
  mois: number;
  /** Trimestre (1 à 3). */
  trimestre: 1 | 2 | 3;
};

/** Début (en SA) des mois 2 à 9 — correspondance usuelle SA / mois de grossesse. */
const DEBUT_MOIS_SA = [7, 11, 15, 20, 24, 28, 32, 37];

export function calculerTerme(dpaIso: string, aujourdhui: Date): Terme {
  const dpa = dateLocale(dpaIso);
  const joursRestants = joursEntre(aujourdhui, dpa);
  const ecoules = DUREE_GROSSESSE_JOURS - joursRestants;
  const semaines = Math.floor(ecoules / 7);
  const jours = ecoules % 7;
  const mois = 1 + DEBUT_MOIS_SA.filter((sa) => semaines >= sa).length;
  const trimestre = semaines < 15 ? 1 : semaines < 28 ? 2 : 3;
  return {
    semaines,
    jours,
    joursRestants,
    progression: Math.min(1, Math.max(0, ecoules / DUREE_GROSSESSE_JOURS)),
    mois,
    trimestre,
  };
}

export function ordinal(n: number): string {
  return n === 1 ? '1er' : `${n}e`;
}

export function formaterTerme(t: Terme): string {
  return t.jours > 0 ? `${t.semaines} SA + ${t.jours} j` : `${t.semaines} SA`;
}

const MOIS_LONG = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_COURT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const JOURS_COURT = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];

/** « 1er mars 2027 » */
export function dateLongue(d: Date): string {
  return `${d.getDate() === 1 ? '1er' : d.getDate()} ${MOIS_LONG[d.getMonth()]} ${d.getFullYear()}`;
}

/** « Mer. 25 nov. » */
export function dateDuJour(d: Date): string {
  return `${JOURS_COURT[d.getDay()]} ${d.getDate()} ${MOIS_COURT[d.getMonth()]}`;
}
