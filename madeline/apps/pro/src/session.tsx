/** Session du professionnel (jeton en sessionStorage : effacé à la fermeture du navigateur). */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { apiAuth, configurerApi, type Utilisateur } from '@madeline/commun';

const CLE = 'madeline.pro.jeton';
// Version déployée : API servie par le même serveur (même origine) ; en développement : port 3001.
const URL_API = import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? `${window.location.origin}/api` : `http://${window.location.hostname}:3001/api`);

type EtatSession = {
  pret: boolean;
  utilisateur: Utilisateur | null;
  connecter: (email: string, motDePasse: string) => Promise<Utilisateur>;
  deconnecter: () => void;
};

const Ctx = createContext<EtatSession | null>(null);

export function FournisseurSession({ children }: { children: ReactNode }) {
  const [pret, setPret] = useState(false);
  const [utilisateur, setUtilisateur] = useState<Utilisateur | null>(null);

  const deconnecter = useCallback(() => {
    sessionStorage.removeItem(CLE);
    setUtilisateur(null);
  }, []);

  useEffect(() => {
    configurerApi({ urlBase: URL_API, lireJeton: () => sessionStorage.getItem(CLE), surNonAutorise: deconnecter });
    if (!sessionStorage.getItem(CLE)) {
      setPret(true);
      return;
    }
    apiAuth
      .moi()
      .then(setUtilisateur)
      .catch(deconnecter)
      .finally(() => setPret(true));
  }, [deconnecter]);

  const connecter = useCallback(async (email: string, motDePasse: string) => {
    const s = await apiAuth.connexion(email, motDePasse);
    if (s.utilisateur.role === 'patiente') throw new Error("Ce compte est un compte patiente : utilisez l'application mobile Madeline.");
    sessionStorage.setItem(CLE, s.jeton);
    setUtilisateur(s.utilisateur);
    return s.utilisateur;
  }, []);

  const valeur = useMemo(() => ({ pret, utilisateur, connecter, deconnecter }), [pret, utilisateur, connecter, deconnecter]);
  return <Ctx.Provider value={valeur}>{children}</Ctx.Provider>;
}

export function useSession() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSession hors FournisseurSession');
  return s;
}

export const ROUTE_PAR_ROLE = { sage_femme: '/sage-femme', biologiste: '/biologiste', pharmacien: '/pharmacien' } as const;
