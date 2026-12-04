# Kit de démarrage Madeline pour Claude Code

## Contenu

- `CLAUDE.md` : les règles que Claude Code relit à chaque session (design system, règles IA, méthode).
- `docs/BRIEF.md` : le cahier des charges complet, module par module.
- `maquette/ecrans/` : les 13 écrans de la maquette validée.
- `maquette/prototypes/` : les deux prototypes cliquables (patiente et espaces pro), à ouvrir dans un navigateur.
- `.gitignore` : les fichiers que Git doit ignorer (dépendances, secrets).

## 1. Installer les outils (une seule fois)

Vérifiez que Git est installé : `git --version`. Sinon : https://git-scm.com/downloads

Installez Claude Code (documentation : https://docs.claude.com/en/docs/claude-code/overview) :

- macOS, Linux ou WSL : `curl -fsSL https://claude.ai/install.sh | bash`
- Windows (PowerShell) : `irm https://claude.ai/install.ps1 | iex`
- Ou avec Node.js 18+ : `npm install -g @anthropic-ai/claude-code`

Vérifiez avec `claude --version`.

## 2. Mettre le projet sur GitHub

1. Sur github.com, créez un nouveau dépôt **privé** nommé `madeline`, sans README ni .gitignore.
2. Dans un terminal, placez-vous dans ce dossier dézippé, puis :

```
git init
git add .
git commit -m "Kit de démarrage Madeline : maquette, cahier des charges, consignes"
git branch -M main
git remote add origin https://github.com/VOTRE-COMPTE/madeline.git
git push -u origin main
```

## 3. Donner le kit à Claude Code

Dans le même dossier, lancez `claude`. À la première ouverture, connectez-vous avec votre compte Claude.
Claude Code lit automatiquement `CLAUDE.md`. Envoyez ensuite ce premier message :

```
Lis CLAUDE.md, docs/BRIEF.md et les écrans de maquette/ecrans/.
Je veux réaliser l'application Madeline à partir de cette maquette : une application mobile pour la patiente et un espace web pour les professionnels.

Avant d'écrire du code, propose-moi :
1. une architecture et des technologies adaptées (en expliquant tes choix simplement),
2. un plan découpé en étapes courtes, en suivant l'ordre de réalisation du BRIEF.

Commence ensuite par le socle et l'écran d'accueil de la patiente, avec des données fictives, et montre-moi le résultat avant de passer à la suite.
```

## 4. Ensuite, étape par étape

- Un message par écran ou par module : « Réalise l'écran Planning en suivant maquette/ecrans/Planning.dc.html ».
- Comparez à chaque fois avec le prototype dans `maquette/prototypes/`.
- À la fin de chaque étape validée : « Fais un commit et pousse sur GitHub ».
- Ne passez aux fonctions IA et aux vraies données qu'une fois l'interface terminée.
