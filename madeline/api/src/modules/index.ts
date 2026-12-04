/**
 * Registre des modules de l'API. Chaque module exporte `routes` (plugin Fastify)
 * et, s'il en a besoin, `seed(ctx)` pour compléter les données de démo.
 */
import type { FastifyPluginAsync } from 'fastify';
import type { ContexteSeed } from '../seed.js';
import * as auth from './auth.js';
import * as partage from './partage.js';
import * as accueil from './accueil.js';
import * as planning from './planning.js';
import * as dossier from './dossier.js';
import * as bebe from './bebe.js';
import * as diabete from './diabete.js';
import * as medicaments from './medicaments.js';
import * as ressources from './ressources.js';
import * as assistant from './assistant.js';
import * as sageFemme from './sage-femme.js';
import * as biologiste from './biologiste.js';
import * as pharmacien from './pharmacien.js';

type Module = { routes: FastifyPluginAsync; seed?: (ctx: ContexteSeed) => void };

export const modules: Module[] = [auth, partage, accueil, planning, dossier, bebe, diabete, medicaments, ressources, assistant, sageFemme, biologiste, pharmacien];

export const seedsModules = modules.flatMap((m) => (m.seed ? [m.seed] : []));
