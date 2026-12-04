# Conventions de développement Madeline

À lire avec `CLAUDE.md` (règles IA, design system, données de santé) et `docs/BRIEF.md`.

## Organisation

```
api/                       Serveur (Node.js + Fastify + SQLite intégré à Node, TypeScript exécuté par tsx)
  src/schema.sql           Schéma central (tables partagées) — ne pas modifier sans nécessité
  src/modules/<m>.ts       Routes + seed d'un module (exporte `routes` et éventuellement `seed`)
  src/modules/<m>.sql      Tables propres à un module (facultatif, chargé après schema.sql)
  src/seed.ts              Données de démo principales (FICTIVES, reprises des maquettes)
  src/securite.ts          exigerPatiente, exigerPro(...), idPatiente, verifierAccesPro
  src/db.ts                tous, un, executer, inserer, transaction, json
packages/commun/src/       Partagé serveur + apps : theme, grossesse, dates, partage, api/*
  api/client.ts            http.get/post/put/patch/delete
  api/coeur.ts             Connexion, accueil, partage QR, patientes côté pro
  api/<m>.ts               Contrat d'un module : types + fonctions d'appel (`apiPlanning`, …)
apps/patiente/             App mobile Expo (Expo Router, `src/app/(onglets)/<m>.tsx`)
apps/pro/                  Espace pro web (Vite + React + React Router)
```

## Règles

- **Données fictives uniquement** (règle CLAUDE.md). Le seed reprend les maquettes.
- **Dates** : le seed décale toutes les dates de la maquette pour que le 25/11/2026 de la maquette
  corresponde à aujourd'hui. Dans un seed de module, utiliser `ctx.D('2026-11-19')` (date décalée),
  `ctx.H(date, 'HH:MM')` (horodatage), `ctx.jm()` (« 19 nov. ») et `ctx.dm()` (« 19/11 ») pour les textes.
  Côté écrans, toujours `aujourdhui()` et `calculerTerme(dpa, aujourdhui())` — jamais de date figée.
- **Mode démo** : l'API régénère la base à chaque démarrage (et à chaque redémarrage de `tsx watch`).
- **Accès pro** : toute route `/pro/patientes/:id/...` appelle `verifierAccesPro(req, id, categorie)`
  (vérifie l'accès QR valide + la catégorie partagée, et journalise la lecture).
- **IA** (Groq, `api/src/ia/`) : `demanderJson` (appel validé par zod), `reformuler` (rédaction de faits
  calculés, nombres vérifiés), `rechercherParIA`, `repondreParIA`. Toujours une solution de repli par règles.
  Pharmaceutique et organisation restent déterministes. Tous les contenus « IA » sont **toujours étiquetés** (puce lavande « IA … »),
  **sourcés**, et **sans effet tant qu'un humain n'a pas validé**. Une alerte de surveillance affiche
  qu'elle n'est ni un diagnostic ni une décision thérapeutique. L'IA ne modifie jamais un élément prescrit.
- **Fidélité à la maquette** : reproduire textes, couleurs, tailles, espacements et interactions des
  fichiers `maquette/ecrans/*.dc.html` ; comparer avec les prototypes `maquette/prototypes/*.html`.
- **Accessibilité** : cibles ≥ 44 px, `accessibilityRole` / `role`, libellés pour les boutons-icônes.
- **Noms** : code et commentaires en français, comme le reste du projet. Préfixer les types exportés
  par le nom du module pour éviter les collisions (`DocumentDossier`, `MesureFoetale`, …).

## App patiente

- Composants partagés : `src/composants/elements.tsx` (Carte, Puce, Bouton, BoutonIcone, PastilleIcone,
  styleCarte), `typo.tsx` (Texte, Titre, Marque, polices), `Icone.tsx` (`nom` ou `d` = tracé SVG de la maquette),
  `Etats.tsx` (Chargement, ErreurChargement). Composants propres à un module : `src/composants/<module>/`.
- Données : `useDonnees(apiXxx.lire)` (`src/donnees/useDonnees.ts`) ; mise à jour optimiste avec `muter`.
- Les écrans secondaires (diabète, médicaments, assistant, partage) gardent la barre d'onglets sans onglet actif.

## Espace pro

- Classes CSS des maquettes disponibles dans `apps/pro/src/styles.css` (`card`, `chip c-ia|c-al|c-ok|c-pr|c-mu`,
  `btn bp|bs|bg`, `side`, `content`, `stats`, `stat`, `grid2`, `al`, `field`, `q`, `tbl`, `note`…).
- Coquille : `EspacePro` (barre latérale, sélection de la patiente, saisie du code QR) +
  `EnTetePatiente` / `PuceAcces`. Données : `useDonnees` de `src/donnees.ts`.

## Lancer

```
npm install
npm run api        # API http://localhost:3001/api (comptes de démo affichés au démarrage)
npm run patiente   # app patiente dans le navigateur (ou patiente:mobile pour Expo Go)
npm run pro        # espace pro http://localhost:5173
npm run typecheck  # vérification TypeScript de tous les paquets
```
