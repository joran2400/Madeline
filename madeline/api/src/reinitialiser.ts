/** `npm run api:reset` : régénère la base de démo (données fictives calées sur la date du jour). */
import { CHEMIN_DB } from './db.js';
import { reinitialiserDemo } from './seed.js';

reinitialiserDemo();
console.log(`Base de démo régénérée : ${CHEMIN_DB}`);
