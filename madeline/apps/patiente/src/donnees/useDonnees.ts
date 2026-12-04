import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

/**
 * Charge des données depuis l'API, et les recharge quand l'écran redevient visible.
 * `muter` permet une mise à jour optimiste locale (ex. cocher une tâche).
 */
export function useDonnees<T>(charger: () => Promise<T>) {
  const [donnees, setDonnees] = useState<T | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(true);
  const refCharger = useRef(charger);
  refCharger.current = charger;

  const recharger = useCallback(async () => {
    try {
      setErreur(null);
      setDonnees(await refCharger.current());
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Erreur inconnue');
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    void recharger();
  }, [recharger]);

  // Recharge au retour sur l'écran (sans afficher à nouveau le chargement).
  const premierFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (premierFocus.current) {
        premierFocus.current = false;
        return;
      }
      void recharger();
    }, [recharger]),
  );

  return { donnees, erreur, chargement, recharger, muter: setDonnees };
}
