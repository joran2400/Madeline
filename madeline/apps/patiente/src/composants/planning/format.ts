/** Mise en forme des étapes du planning (dates toujours calculées depuis les données). */
import {
  aujourdhui,
  calculerTerme,
  dateCourte,
  dateLocale,
  formaterTerme,
  heureFr,
  jourMois,
  jourSemaine,
  versIso,
  type EtapePlanning,
  type Statut,
} from '@madeline/commun';

/** Statut d'une étape → puce (même code couleur que le design system). */
export const STATUT_ETAPE: Record<EtapePlanning['statut'], { statut: Statut; libelle: string }> = {
  realise: { statut: 'valide', libelle: 'Réalisé' },
  confirme: { statut: 'valide', libelle: 'Confirmé' },
  prescrit: { statut: 'prescrit', libelle: 'Prescrit' },
  a_planifier: { statut: 'alerte', libelle: 'À planifier' },
  semble_manquer: { statut: 'ia', libelle: 'Semble manquer · IA' },
  a_aborder: { statut: 'info', libelle: 'À aborder en consultation' },
};

const capitaliser = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** « Mer. 2 déc. 2026 » */
function dateAvecJour(iso: string): string {
  return `${jourSemaine(iso)} ${iso.slice(0, 4)}`;
}

/** Jour seul (« 4 », « 1er ») pour les fenêtres dans un même mois. */
function jourSeul(iso: string): string {
  return jourMois(iso).split(' ')[0];
}

/**
 * Quand a lieu l'étape :
 * - fenêtre : « Entre le 4 et le 18 janv. 2027 » ;
 * - date passée : « 21 août 2026 · 12 SA + 4 j » ; date à venir : « Mer. 2 déc. 2026 · 10 h 30 » ;
 * - sinon le libellé saisi (« 8e mois », « Entre 34 et 38 SA »).
 * Le terme est affiché pour les étapes liées à une fenêtre de terme (titre en SA, déclaration) et les étapes à venir sans heure.
 */
export function quandEtape(e: EtapePlanning, dpa: string): string {
  if (e.date && e.dateFin) {
    const debut = e.date.slice(0, 7) === e.dateFin.slice(0, 7) ? jourSeul(e.date) : jourMois(e.date);
    return `Entre le ${debut} et le ${jourMois(e.dateFin)} ${e.dateFin.slice(0, 4)}`;
  }
  if (e.date) {
    const aVenir = e.date >= versIso(aujourdhui());
    const parties = [aVenir ? dateAvecJour(e.date) : dateCourte(e.date)];
    if (e.heure) parties.push(heureFr(e.heure));
    else if (aVenir || /\bSA\b/.test(e.titre) || /déclaration/i.test(e.titre)) parties.push(formaterTerme(calculerTerme(dpa, dateLocale(e.date))));
    return parties.join(' · ');
  }
  return e.libelleQuand ? capitaliser(e.libelleQuand) : '';
}

/** Créneau 'AAAA-MM-JJTHH:MM' → « Lun. 4 janv. · 9 h 15 » */
export function libelleCreneau(creneau: string): string {
  const [date, heure] = creneau.split('T');
  return `${jourSemaine(date)} · ${heureFr(heure)}`;
}
