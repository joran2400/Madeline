/** Utilitaires de l'espace sage-femme : catégories non partagées, formats d'affichage. */
import { ErreurApi, heureFr, jjmm } from '@madeline/commun';
import { useDonnees } from '@/donnees';

/** Résultat d'une lecture : la catégorie peut ne pas avoir été partagée par la patiente (403). */
export type Lecture<T> = { partage: true; donnees: T } | { partage: false; message: string };

export async function lire<T>(p: Promise<T>): Promise<Lecture<T>> {
  try {
    return { partage: true, donnees: await p };
  } catch (e) {
    if (e instanceof ErreurApi && e.statut === 403) return { partage: false, message: e.message };
    throw e;
  }
}

/** `useDonnees` qui transforme un refus 403 en « non partagé ». */
export function useLecture<T>(charger: () => Promise<T>, deps: unknown[]) {
  return useDonnees(() => lire(charger()), deps);
}

/** Bloc affiché à la place d'une section dont la catégorie n'est pas partagée. */
export function NonPartage({ message }: { message?: string }) {
  return (
    <div className="note" role="status" style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}>
      <span className="chip c-mu">Non partagé par la patiente</span>
      <span>{message && !/n'a pas partagé/.test(message) ? message : "La patiente n'a pas coché cette catégorie lors du partage par QR code."}</span>
    </div>
  );
}

export function EtatSection({ chargement, erreur }: { chargement: boolean; erreur: string | null }) {
  if (erreur) return <p className="erreur" role="alert">{erreur}</p>;
  if (chargement) return <p className="mut" style={{ fontSize: 13, fontWeight: 700 }}>Chargement…</p>;
  return null;
}

/** Horodatage ISO → « 25/11 · 9 h 40 », ou « À l'instant ». */
export function quandMessage(iso: string): string {
  const d = new Date(iso);
  if (Date.now() - d.getTime() < 60_000) return "À l'instant";
  return `${jjmm(d)} · ${heureFr(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`)}`;
}

/** « 0000000000 » → « 00 00 00 00 00 » (numéros français à 10 chiffres). */
export function formaterNumero(n: string | null): string {
  if (!n) return 'Non renseigné';
  const chiffres = n.replace(/\s/g, '');
  return /^\d{10}$/.test(chiffres) ? chiffres.replace(/(\d{2})(?=\d)/g, '$1 ') : n;
}
