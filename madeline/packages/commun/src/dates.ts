/** Utilitaires de dates (format français, dates locales sans fuseau). */
import { dateLocale } from './grossesse';

const MOIS_COURT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const JOURS_COURT = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];

/** Date du jour à minuit (heure locale). */
export function aujourdhui(): Date {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Date → « AAAA-MM-JJ » (heure locale). */
export function versIso(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const j = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${j}`;
}

export function ajouterJours(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

function enDate(d: Date | string): Date {
  return typeof d === 'string' ? dateLocale(d.slice(0, 10)) : d;
}

/** « 25 nov. 2026 » */
export function dateCourte(d: Date | string): string {
  const x = enDate(d);
  return `${x.getDate() === 1 ? '1er' : x.getDate()} ${MOIS_COURT[x.getMonth()]} ${x.getFullYear()}`;
}

/** « 25 nov. » */
export function jourMois(d: Date | string): string {
  const x = enDate(d);
  return `${x.getDate() === 1 ? '1er' : x.getDate()} ${MOIS_COURT[x.getMonth()]}`;
}

/** « Mer. 2 déc. » */
export function jourSemaine(d: Date | string): string {
  const x = enDate(d);
  return `${JOURS_COURT[x.getDay()]} ${x.getDate()} ${MOIS_COURT[x.getMonth()]}`;
}

/** « 25/11 » */
export function jjmm(d: Date | string): string {
  const x = enDate(d);
  return `${String(x.getDate()).padStart(2, '0')}/${String(x.getMonth() + 1).padStart(2, '0')}`;
}

/** « 01/03/2027 » */
export function jjmmaaaa(d: Date | string): string {
  const x = enDate(d);
  return `${jjmm(x)}/${x.getFullYear()}`;
}

/** Bloc date des listes de rendez-vous : { jour: '02', mois: 'DÉC.' } */
export function blocDate(d: Date | string): { jour: string; mois: string } {
  const x = enDate(d);
  return { jour: String(x.getDate()).padStart(2, '0'), mois: MOIS_COURT[x.getMonth()].toUpperCase() };
}

/** '14:00' → '14 h 00' */
export function heureFr(h: string): string {
  const [hh, mm] = h.split(':');
  return `${Number(hh)} h ${mm}`;
}

/** Valeur décimale à la française : 1.2 → '1,20' */
export function decimal(v: number, chiffres = 2): string {
  return v.toFixed(chiffres).replace('.', ',');
}
