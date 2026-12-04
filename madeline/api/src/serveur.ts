/**
 * Serveur API Madeline.
 * En mode démo (par défaut), la base est régénérée au démarrage avec des données fictives
 * calées sur la date du jour. MADELINE_DEMO=0 pour conserver la base entre deux démarrages.
 */
import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import statique from '@fastify/static';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { baseExiste, ouvrirBase } from './db.js';
import { modules } from './modules/index.js';
import { ErreurHttp } from './securite.js';
import { COMPTES_DEMO, MOT_DE_PASSE_DEMO, reinitialiserDemo } from './seed.js';

const PORT = Number(process.env.PORT ?? 3001);
const MODE_DEMO = process.env.MADELINE_DEMO !== '0';
const SECRET = process.env.MADELINE_SECRET_JWT ?? 'secret-de-developpement-a-changer';

if (!MODE_DEMO && SECRET === 'secret-de-developpement-a-changer') {
  console.warn('⚠️  MADELINE_SECRET_JWT non défini : à configurer avant toute mise en production.');
}

if (MODE_DEMO || !baseExiste()) {
  reinitialiserDemo();
  console.log('Base de démo régénérée (données fictives calées sur la date du jour).');
} else {
  ouvrirBase();
}

// Les journaux ne doivent jamais contenir de données de santé : on ne journalise ni corps ni réponses.
const app = Fastify({ logger: { level: 'warn' } });

await app.register(cors, { origin: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] });
await app.register(jwt, { secret: SECRET });

app.setErrorHandler((err, _req, rep) => {
  if (err instanceof ErreurHttp) return rep.code(err.statusCode).send({ message: err.message });
  const statut = (err as { statusCode?: number }).statusCode;
  if (statut && statut < 500) return rep.code(statut).send({ message: (err as Error).message });
  app.log.error(err);
  return rep.code(500).send({ message: 'Erreur interne du serveur.' });
});

// Toutes les routes de l'API sont servies sous /api.
await app.register(
  async (api) => {
    api.get('/sante', async () => ({ ok: true, demo: MODE_DEMO }));
    for (const m of modules) await api.register(m.routes);
  },
  { prefix: '/api' },
);

// Déploiement : si les apps web ont été construites (`npm run build`), le même serveur les sert :
// app patiente sur /, espace pro sur /pro/.
const racine = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const webPatiente = join(racine, 'apps', 'patiente', 'dist');
const webPro = join(racine, 'apps', 'pro', 'dist');
if (existsSync(webPro)) {
  await app.register(statique, { root: webPro, prefix: '/pro/', decorateReply: false, wildcard: false });
  app.get('/pro', (_req, rep) => rep.redirect('/pro/'));
}
if (existsSync(webPatiente)) await app.register(statique, { root: webPatiente, prefix: '/', wildcard: false });
// Navigation directe sur une page des apps (/planning, /pro/sage-femme…) : renvoyer la page d'entrée.
app.setNotFoundHandler((req, rep) => {
  const url = req.url.split('?')[0];
  if (req.method !== 'GET' || url.startsWith('/api/')) return rep.code(404).send({ message: 'Introuvable.' });
  if (url.startsWith('/pro/') && existsSync(webPro)) return rep.type('text/html').send(readFileSync(join(webPro, 'index.html')));
  if (existsSync(webPatiente)) return rep.type('text/html').send(readFileSync(join(webPatiente, 'index.html')));
  return rep.code(404).send({ message: 'Introuvable.' });
});

await app.listen({ port: PORT, host: '0.0.0.0' });
console.log(`API Madeline : http://localhost:${PORT}/api`);
if (MODE_DEMO) {
  console.log(`Comptes de démo (mot de passe « ${MOT_DE_PASSE_DEMO} ») :`);
  for (const [role, email] of Object.entries(COMPTES_DEMO)) console.log(`  ${role.padEnd(11)} ${email}`);
}
