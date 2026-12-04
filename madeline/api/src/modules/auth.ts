import type { FastifyPluginAsync } from 'fastify';
import { un } from '../db.js';
import { ErreurHttp, verifierMotDePasse, type Role } from '../securite.js';
import { COMPTES_DEMO, MOT_DE_PASSE_DEMO } from '../seed.js';

type LigneUtilisateur = { id: string; email: string; mot_de_passe: string; role: Role; prenom: string; nom: string; structure: string | null; patiente_id: string | null };

function versUtilisateur(u: LigneUtilisateur) {
  return { id: u.id, email: u.email, role: u.role, prenom: u.prenom, nom: u.nom, structure: u.structure, patienteId: u.patiente_id };
}

export const routes: FastifyPluginAsync = async (app) => {
  app.post<{ Body: { email?: string; motDePasse?: string } }>('/auth/connexion', async (req) => {
    const email = (req.body.email ?? '').trim().toLowerCase();
    const u = un<LigneUtilisateur>('SELECT * FROM utilisateurs WHERE email = ?', [email]);
    if (!u || !verifierMotDePasse(req.body.motDePasse ?? '', u.mot_de_passe)) {
      throw new ErreurHttp(401, 'Adresse e-mail ou mot de passe incorrect.');
    }
    const jeton = app.jwt.sign({ sub: u.id, role: u.role, patienteId: u.patiente_id }, { expiresIn: '12h' });
    return { jeton, utilisateur: versUtilisateur(u) };
  });

  app.get('/auth/moi', async (req) => {
    try {
      await req.jwtVerify();
    } catch {
      throw new ErreurHttp(401, 'Session expirée, veuillez vous reconnecter.');
    }
    const u = un<LigneUtilisateur>('SELECT * FROM utilisateurs WHERE id = ?', [req.user.sub]);
    if (!u) throw new ErreurHttp(401, 'Compte introuvable.');
    return versUtilisateur(u);
  });

  /** Comptes fictifs affichés sur les écrans de connexion, en mode démo uniquement. */
  app.get('/auth/comptes-demo', async () => {
    if (process.env.MADELINE_DEMO === '0') throw new ErreurHttp(404, 'Indisponible.');
    return { motDePasse: MOT_DE_PASSE_DEMO, comptes: COMPTES_DEMO };
  });
};
