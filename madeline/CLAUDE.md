# Madeline — instructions pour Claude Code

Madeline est une application de suivi de grossesse avec IA : une application patiente et trois espaces professionnels (sage-femme, biologiste médical, pharmacien).

## Sources de vérité

- `docs/BRIEF.md` : le cahier des charges fonctionnel. Ne pas ajouter de fonctionnalité qui n'y figure pas sans le demander.
- `maquette/ecrans/*.dc.html` : la maquette validée, écran par écran. Elle fait foi pour la mise en page, les textes, les couleurs et les interactions.
- `maquette/prototypes/*.html` : les mêmes écrans en prototype cliquable. Les ouvrir dans un navigateur pour voir le comportement attendu.

### Lire un fichier `.dc.html`

Chaque écran est du HTML/CSS ordinaire avec une petite syntaxe de gabarit :
- `{{ valeur }}` affiche une valeur calculée dans le script en bas du fichier ;
- `<sc-for list="{{liste}}" as="x">` répète un bloc pour chaque élément ;
- `<sc-if value="{{condition}}">` affiche un bloc seulement si la condition est vraie ;
- le script `class Component extends DCLogic { renderVals() { … } }` contient les données d'exemple et l'état (`this.state`, `this.setState`).

Reproduire le rendu et le comportement dans les composants du projet ; ne pas réutiliser cette syntaxe telle quelle.

## Design system (extrait de `maquette/ecrans/DesignSystem.dc.html`)

- Couleurs : rose Madeline `#C2336A` (actions), rose poudré `#FCE4EC`, fond blush `#FFF5F7`, prune `#3D1F33` (texte), mauve `#7A5A6C` (texte secondaire).
- Statuts, toujours avec le même code couleur :
  - lavande `#EFEAFB` / `#553A99` : proposition de l'IA, à valider ;
  - ambre `#FFEFD9` / `#7A4100` : alerte de surveillance, à vérifier par un professionnel ;
  - menthe `#E2F3EE` / `#1D6152` : validé par un professionnel ;
  - rose `#FCE4EC` / `#9C2356` : prescrit par l'équipe soignante.
- Typographie : Playfair Display (titres, marque en italique), Nunito (texte).
- Cibles tactiles ≥ 44 px, contraste texte ≥ 4,5:1, écran patiente de référence 390 × 844.

## Règles IA non négociables

1. L'IA ne modifie jamais seule un élément prescrit (calendrier, traitement, objectifs glycémiques). Elle propose ; un humain valide.
2. Une alerte de surveillance n'est ni un diagnostic ni une décision thérapeutique, et l'interface doit le dire.
3. La croissance fœtale s'appuie uniquement sur les mesures validées des comptes rendus et sur les courbes de référence, jamais sur une estimation à partir d'une image.
4. L'IA pharmaceutique s'appuie sur des sources de référence actualisées (CRAT, ANSM…), affiche la source et le niveau de preuve, et le pharmacien valide la conclusion.
5. L'IA conversationnelle répond à partir de sources fiables, cite ses sources, refuse quand elle n'en a pas et oriente vers un professionnel (15 ou maternité en cas d'urgence).
6. Chaque contenu produit par l'IA est étiqueté comme tel et garde la trace de sa source.

## Données de santé

- Ne jamais mettre de vraies données patientes dans le code, les tests ou les logs : utiliser des données fictives.
- Le partage avec un professionnel passe par un QR code valable 24 h, limité aux catégories cochées par la patiente.
- Avant toute mise en production : hébergement certifié HDS, conformité RGPD, et analyse du statut de dispositif médical (voir `docs/BRIEF.md`).

## Méthode de travail

- Avancer module par module, en commençant par l'interface avec des données fictives, puis brancher les données et l'IA.
- Proposer un plan avant chaque gros chantier et attendre la validation.
- Comparer chaque écran réalisé avec le prototype correspondant avant de le déclarer terminé.
