import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import type { TypePro } from '@madeline/commun';
import { Connexion } from '@/pages/Connexion';
import { EspaceSageFemme } from '@/espaces/sage-femme/EspaceSageFemme';
import { EspaceBiologiste } from '@/espaces/biologiste/EspaceBiologiste';
import { EspacePharmacien } from '@/espaces/pharmacien/EspacePharmacien';
import { FournisseurSession, ROUTE_PAR_ROLE, useSession } from '@/session';
import './styles.css';

/** Réserve une route à un métier ; redirige vers la connexion ou vers l'espace du bon métier. */
function Reserve({ role, children }: { role: TypePro; children: ReactNode }) {
  const { pret, utilisateur } = useSession();
  if (!pret) return null;
  if (!utilisateur || utilisateur.role === 'patiente') return <Navigate to="/connexion" replace />;
  if (utilisateur.role !== role) return <Navigate to={ROUTE_PAR_ROLE[utilisateur.role]} replace />;
  return <>{children}</>;
}

createRoot(document.getElementById('racine')!).render(
  <StrictMode>
    <FournisseurSession>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route path="/connexion" element={<Connexion />} />
          <Route path="/sage-femme" element={<Reserve role="sage_femme"><EspaceSageFemme /></Reserve>} />
          <Route path="/biologiste" element={<Reserve role="biologiste"><EspaceBiologiste /></Reserve>} />
          <Route path="/pharmacien" element={<Reserve role="pharmacien"><EspacePharmacien /></Reserve>} />
          <Route path="*" element={<Navigate to="/connexion" replace />} />
        </Routes>
      </BrowserRouter>
    </FournisseurSession>
  </StrictMode>,
);
