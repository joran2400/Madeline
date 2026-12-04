/**
 * Session de la patiente : jeton stocké de façon sécurisée (SecureStore sur téléphone,
 * localStorage dans le navigateur) et configuration du client API.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { apiAuth, configurerApi, type Utilisateur } from '@madeline/commun';

const CLE_JETON = 'madeline.jeton';

/**
 * Adresse de l'API : EXPO_PUBLIC_API_URL si défini, sinon la machine qui sert l'app
 * (le téléphone joint ainsi l'API de l'ordinateur de développement sur le même réseau).
 */
function urlApi(): string {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    // Version déployée : l'API est servie par le même serveur que l'app.
    if (process.env.NODE_ENV === 'production') return `${window.location.origin}/api`;
    return `http://${window.location.hostname}:3001/api`;
  }
  const hote = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${hote ?? 'localhost'}:3001/api`;
}

const stockage = {
  lire: async () => (Platform.OS === 'web' ? globalThis.localStorage?.getItem(CLE_JETON) ?? null : SecureStore.getItemAsync(CLE_JETON)),
  ecrire: async (v: string) => (Platform.OS === 'web' ? globalThis.localStorage?.setItem(CLE_JETON, v) : SecureStore.setItemAsync(CLE_JETON, v)),
  effacer: async () => (Platform.OS === 'web' ? globalThis.localStorage?.removeItem(CLE_JETON) : SecureStore.deleteItemAsync(CLE_JETON)),
};

let jetonCourant: string | null = null;

type EtatSession = {
  pret: boolean;
  utilisateur: Utilisateur | null;
  connecter: (email: string, motDePasse: string) => Promise<void>;
  deconnecter: () => Promise<void>;
};

const ContexteSession = createContext<EtatSession | null>(null);

export function FournisseurSession({ children }: { children: ReactNode }) {
  const [pret, setPret] = useState(false);
  const [utilisateur, setUtilisateur] = useState<Utilisateur | null>(null);

  const deconnecter = useCallback(async () => {
    jetonCourant = null;
    await stockage.effacer();
    setUtilisateur(null);
  }, []);

  useEffect(() => {
    configurerApi({ urlBase: urlApi(), lireJeton: () => jetonCourant, surNonAutorise: () => void deconnecter() });
    (async () => {
      jetonCourant = await stockage.lire();
      if (jetonCourant) {
        try {
          setUtilisateur(await apiAuth.moi());
        } catch {
          await deconnecter();
        }
      }
      setPret(true);
    })();
  }, [deconnecter]);

  const connecter = useCallback(async (email: string, motDePasse: string) => {
    const s = await apiAuth.connexion(email, motDePasse);
    if (s.utilisateur.role !== 'patiente') throw new Error("Ce compte est un compte professionnel : utilisez l'espace web professionnel.");
    jetonCourant = s.jeton;
    await stockage.ecrire(s.jeton);
    setUtilisateur(s.utilisateur);
  }, []);

  const valeur = useMemo(() => ({ pret, utilisateur, connecter, deconnecter }), [pret, utilisateur, connecter, deconnecter]);
  return <ContexteSession.Provider value={valeur}>{children}</ContexteSession.Provider>;
}

export function useSession(): EtatSession {
  const s = useContext(ContexteSession);
  if (!s) throw new Error('useSession doit être utilisé dans FournisseurSession');
  return s;
}
