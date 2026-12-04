/** Connexion des professionnels (hors maquette : style du design system). */
import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { apiAuth, LIBELLES_PRO, type TypePro } from '@madeline/commun';
import { ROUTE_PAR_ROLE, useSession } from '@/session';

export function Connexion() {
  const { utilisateur, connecter } = useSession();
  const naviguer = useNavigate();
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [demo, setDemo] = useState<{ motDePasse: string; comptes: Partial<Record<TypePro, string>> } | null>(null);

  useEffect(() => {
    apiAuth
      .comptesDemo()
      .then((d) => setDemo({ motDePasse: d.motDePasse, comptes: { sage_femme: d.comptes.sage_femme, biologiste: d.comptes.biologiste, pharmacien: d.comptes.pharmacien } }))
      .catch(() => setDemo(null));
  }, []);

  if (utilisateur && utilisateur.role !== 'patiente') return <Navigate to={ROUTE_PAR_ROLE[utilisateur.role]} replace />;

  const valider = async (e: FormEvent) => {
    e.preventDefault();
    setErreur(null);
    try {
      const u = await connecter(email, motDePasse);
      if (u.role !== 'patiente') naviguer(ROUTE_PAR_ROLE[u.role]);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Connexion impossible.');
    }
  };

  return (
    <div className="centre">
      <div style={{ width: '100%', maxWidth: 440, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div>
          <p className="serif" style={{ fontSize: 24, fontStyle: 'italic', fontWeight: 500, color: '#C2336A' }}>
            Madeline
          </p>
          <h1 className="serif" style={{ fontSize: 34, fontWeight: 700, lineHeight: '40px' }}>
            Espace professionnel
          </h1>
          <p className="mut" style={{ fontSize: 14, fontWeight: 700 }}>
            Sage-femme · biologiste médical · pharmacien
          </p>
        </div>
        <form className="card" onSubmit={valider}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontWeight: 800, fontSize: 13 }}>
            Adresse e-mail
            <input className="champ" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontWeight: 800, fontSize: 13 }}>
            Mot de passe
            <input className="champ" type="password" autoComplete="current-password" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} required />
          </label>
          {erreur && (
            <p className="erreur" role="alert">
              {erreur}
            </p>
          )}
          <button className="btn bp" type="submit">
            Se connecter
          </button>
        </form>
        {demo && (
          <div className="card" style={{ background: '#F7EEF2', boxShadow: 'none', gap: 10 }}>
            <p style={{ fontWeight: 800, fontSize: 13 }}>Comptes de démonstration (données fictives) · mot de passe « {demo.motDePasse} »</p>
            <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
              {(Object.entries(demo.comptes) as [TypePro, string][]).map(([role, mail]) => (
                <button
                  key={role}
                  className="btn bg"
                  type="button"
                  onClick={() => {
                    setEmail(mail);
                    setMotDePasse(demo.motDePasse);
                  }}
                >
                  {LIBELLES_PRO[role]}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
