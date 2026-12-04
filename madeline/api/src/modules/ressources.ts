/** Module 6 « Ressources » (maquette Ressources.dc.html) : podcasts, articles, diététique, relaxation, démarches CAF. */
import type { FastifyPluginAsync } from 'fastify';
import type { Ressource, TypeRessource } from '@madeline/commun';
import { inserer, tous } from '../db.js';
import { ErreurHttp, exigerPatiente } from '../securite.js';
import type { ContexteSeed } from '../seed.js';

const TYPES: TypeRessource[] = ['podcast', 'article', 'dietetique', 'relaxation', 'demarches'];

type LigneRessource = { id: string; type: TypeRessource; titre: string; duree: string; audio: number };

const versRessource = (r: LigneRessource): Ressource => ({ id: r.id, type: r.type, titre: r.titre, duree: r.duree, audio: !!r.audio });

export const routes: FastifyPluginAsync = async (app) => {
  app.get<{ Querystring: { type?: string } }>('/patiente/ressources', { preHandler: exigerPatiente }, async (req): Promise<Ressource[]> => {
    const { type } = req.query;
    if (type && !TYPES.includes(type as TypeRessource)) throw new ErreurHttp(400, 'Type de ressource inconnu.');
    const lignes = type
      ? tous<LigneRessource>('SELECT * FROM ressources WHERE type = ? ORDER BY ordre', [type])
      : tous<LigneRessource>('SELECT * FROM ressources ORDER BY ordre');
    return lignes.map(versRessource);
  });
};

/** Les 17 contenus de la maquette (relus par l'équipe de la maternité). */
export function seed(_ctx: ContexteSeed) {
  const contenus: [id: string, type: TypeRessource, titre: string, duree: string, audio: 0 | 1][] = [
    ['ressource-p1', 'podcast', 'Le 6e mois, semaine après semaine', '18 min', 1],
    ['ressource-r1', 'relaxation', 'Respiration guidée pour se détendre', '10 min', 1],
    ['ressource-d1', 'dietetique', 'Diabète gestationnel : composer ses repas', '6 min de lecture', 0],
    ['ressource-a1', 'article', 'Comprendre ses échographies', '5 min de lecture', 0],
    ['ressource-d2', 'dietetique', 'Idées de collations équilibrées', 'Fiche pratique', 0],
    ['ressource-p2', 'podcast', 'Préparer la naissance à deux', '24 min', 1],
    ['ressource-a2', 'article', 'La vaccination pendant la grossesse', '4 min de lecture', 0],
    ['ressource-d3', 'dietetique', 'Toxoplasmose : précautions alimentaires', '4 min de lecture', 0],
    ['ressource-r2', 'relaxation', 'Détente avant le coucher', '15 min', 1],
    ['ressource-d4', 'dietetique', 'Le fer dans l’alimentation', '4 min de lecture', 0],
    ['ressource-r3', 'relaxation', 'Étirements doux de grossesse (vidéo)', '12 min', 1],
    ['ressource-c1', 'demarches', 'Déclarer sa grossesse à la CAF et à l’Assurance maladie', 'Fiche pratique', 0],
    ['ressource-c2', 'demarches', 'Prime à la naissance : conditions et demande', 'Fiche pratique', 0],
    ['ressource-c3', 'demarches', 'Congé maternité : durée et indemnités', 'Fiche pratique', 0],
    ['ressource-c4', 'demarches', 'Congé paternité et d’accueil de l’enfant', 'Fiche pratique', 0],
    ['ressource-c5', 'demarches', 'Congé parental et PreParE', 'Fiche pratique', 0],
    ['ressource-a3', 'article', 'Les examens du 3e trimestre', '6 min de lecture', 0],
  ];
  contenus.forEach(([id, type, titre, duree, audio], ordre) => inserer('ressources', { id, type, titre, duree, audio, ordre }));
}
