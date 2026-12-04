import { useCallback, useEffect, useRef, useState } from 'react';

/** Charge des données depuis l'API ; `recharger` après une action, `muter` pour une mise à jour locale. */
export function useDonnees<T>(charger: () => Promise<T>, deps: unknown[] = []) {
  const [donnees, setDonnees] = useState<T | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(true);
  const ref = useRef(charger);
  ref.current = charger;

  const recharger = useCallback(async () => {
    try {
      setErreur(null);
      setDonnees(await ref.current());
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Erreur inconnue');
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    setChargement(true);
    void recharger();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { donnees, erreur, chargement, recharger, muter: setDonnees };
}
