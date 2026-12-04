# Madeline — architecture et plan de réalisation

## 1. Architecture

```
madeline/
├── apps/
│   ├── patiente/        Application mobile patiente (Expo / React Native, iOS + Android + web)
│   └── pro/             Espace web professionnel (React + Vite)
├── packages/
│   └── commun/          Partagé : design system, types, calculs de terme, données fictives
├── api/                 Back-end (Node.js + Fastify ; SQLite en développement, PostgreSQL HDS en production)
├── docs/                BRIEF, architecture
└── maquette/            Maquette validée (source de vérité visuelle)
```

Un seul dépôt (« monorepo » avec les workspaces npm) : la patiente et les pros affichent les mêmes données
avec les mêmes couleurs de statut ; on écrit ces règles **une seule fois** dans `packages/commun`.

### Choix des technologies

| Besoin | Choix | Pourquoi, simplement |
|---|---|---|
| App mobile patiente | **Expo + React Native + TypeScript** | Un seul code pour iPhone et Android, testable instantanément sur son téléphone (Expo Go) ou dans un navigateur. |
| Navigation patiente | **Expo Router** | Un fichier = un écran (`src/app/planning.tsx` → écran Planning) ; facile à suivre. |
| Espace pro (web) | **React + Vite + TypeScript** | Même langage et même logique que l'app patiente ; application web rapide, sans serveur de rendu inutile. |
| Code partagé | **packages/commun** | Couleurs, statuts (IA / alerte / validé / prescrit), types et données fictives identiques partout. |
| Back-end | **Node.js + Fastify (TypeScript)** ; base **SQLite intégrée à Node** en développement, **PostgreSQL** en production | Même langage partout ; rien à installer pour développer ; SQL standard pour migrer vers PostgreSQL chez un hébergeur **certifié HDS**. |
| Connexion | Jeton signé (JWT, 12 h), mots de passe hachés (scrypt) | Patiente : son seul dossier. Professionnel : uniquement les patientes qui lui ont présenté un QR code valide. |
| Partage QR code (étape 4) | Jeton signé, expirant à 24 h, limité aux catégories cochées | Le jeton est vérifié par le serveur ; chaque accès est journalisé (RGPD). |
| IA (étape 6) | **Groq** (modèle Llama, offre gratuite), appelé côté serveur uniquement | Les garde-fous (urgences détectées par règles, réponses limitées aux fiches sourcées, refus) sont appliqués par le serveur, jamais par le téléphone. |

## 2. Plan par étapes courtes (ordre du BRIEF §5)

**Étape 1 — Socle** ✅
1. Monorepo, app Expo, package commun (design system, données fictives).
2. Navigation patiente (barre à 5 onglets + écrans secondaires).
3. Écran d'accueil patiente (`Main.dc.html`).

**Étape 2 — App patiente sans IA** ✅
4. Planning (`Planning.dc.html`)
5. Dossier médical (`Dossier.dc.html`)
6. Mon bébé (`Bebe.dc.html`)
7. Diabète gestationnel (`Diabete.dc.html`)
8. Médicaments (`Medicaments.dc.html`)
9. Ressources (`Ressources.dc.html`)
10. Assistant (`Assistant.dc.html`) — interface seule, réponses d'exemple
11. Partage par QR code (`Partage.dc.html`) — interface seule

**Étape 3 — Espaces professionnels sans IA** ✅
12. App web `apps/pro` : mise en page commune (menu latéral, fiche patiente)
13. Espace sage-femme (`SageFemme.dc.html`), dont le numéro d'information et d'urgence
14. Espace biologiste (`Biologiste.dc.html`)
15. Espace pharmacien (`Pharmacien.dc.html`)

**Étape 4 — Partage par QR code et accès** ✅
16. Génération du jeton 24 h + catégories, lecture côté pro, journal des accès

**Étape 5 — Back-end** ✅ (en démo : SQLite local, documents sans fichiers réels)
17. API, base de données, authentification patiente et professionnels
18. Stockage des documents et images ; remplacement des données fictives

**Étape 6 — IA, une fonction à la fois, avec ses garde-fous** ✅ (Groq, si `GROQ_API_KEY` est définie)
Principe : **les règles calculent les faits, l'IA rédige, le serveur vérifie** (sinon le texte des règles est conservé).
19. Organisation — règles uniquement (le calendrier prescrit n'est jamais touché ; suggestions validées par la patiente)
20. Documentaire — synthèse chronologique du dossier rédigée par l'IA ; recherche sage-femme en langage naturel
    (documents autorisés uniquement, documents cités vérifiés, aucun nombre inventé)
21. Suivi glycémique — synthèse envoyée à l'équipe rédigée par l'IA (mêmes nombres exigés)
22. Pharmaceutique — règles et données de référence uniquement (règle n° 4 : pas de réponse générative sans base CRAT)
23. Coordination — synthèse de consultation sage-femme rédigée par l'IA (brouillon validé par la sage-femme)
24. Conversationnelle — assistant limité aux fiches sourcées de `api/src/ia/fiches.ts`, urgences par règles

## 3. Lancer le projet

```
npm install          # à la racine, une seule fois
npm run api          # API http://localhost:3001/api — affiche les comptes de démo
npm run patiente     # app patiente dans le navigateur (cadre 390 × 844)
npm run patiente:mobile   # QR code à scanner avec Expo Go (téléphone sur le même Wi-Fi)
npm run pro          # espace professionnel http://localhost:5173
```

Comptes de démo (mot de passe `madeline`) : `lea.martin@demo.madeline.fr` (patiente),
`sage-femme@demo.madeline.fr`, `biologiste@demo.madeline.fr`, `pharmacien@demo.madeline.fr`.

**Mode démo** : à chaque démarrage, l'API régénère une base de données fictives dont toutes les dates
sont calées sur le jour même (terme, rendez-vous, glycémies…). Pour conserver les données saisies
entre deux démarrages : `MADELINE_DEMO=0 npm run api` (et `npm run api:reset` pour repartir de zéro).

## Points à faire valider

- **Terme** : la maquette suppose 280 jours (40 SA) entre le début de grossesse et le terme prévu ;
  en France on retient souvent 41 SA. Constante dans `packages/commun/src/grossesse.ts`.
- **Dates** : toujours calculées depuis la date du jour ; les données de démo reprennent la maquette en
  décalant ses dates (le 25/11/2026 de la maquette devient « aujourd'hui »).
- **IA** : Groq si `GROQ_API_KEY` est définie (fichier `api/.env`, voir `api/.env.example`), code dans `api/src/ia/`.
  Assistant : urgences par règles → réponses relues → IA limitée aux fiches sourcées (à faire relire par
  l'équipe médicale) → sinon refus. Synthèses : l'IA reformule les faits calculés ; un texte dont les nombres
  diffèrent est rejeté. Aucun nom ni identifiant n'est envoyé, mais des données de santé (fictives) le sont :
  analyse RGPD/HDS indispensable avant de vraies patientes. Le modèle utilisé est conservé avec chaque synthèse.
- **Déploiement de démo** : `render.yaml` (Render, offre gratuite) : un seul service sert l'API (`/api`),
  l'app patiente (`/`) et l'espace pro (`/pro/`). Données fictives uniquement (hébergement non HDS).
