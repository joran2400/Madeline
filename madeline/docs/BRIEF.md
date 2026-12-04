# Madeline — cahier des charges

Reprise fidèle des besoins exprimés et de la maquette validée. Les écrans de référence sont indiqués pour chaque partie (`maquette/ecrans/`).

## 1. Application patiente

### Module 1 — Organisation et planning de la grossesse (`Planning.dc.html`, `Main.dc.html`)
Objectif : ne plus oublier les étapes importantes du suivi.
- Calendrier personnalisé selon la date prévue d'accouchement.
- Rappels de consultations et d'échographies.
- Planification des prises de rendez-vous.
- Rappels des examens biologiques à réaliser.
- Notifications pour les vaccinations et examens recommandés.
- IA d'organisation : proposer un planning personnalisé selon le dossier médical et les recommandations applicables, identifier les échéances qui semblent manquer, aider à organiser les rendez-vous.
- Contrainte : l'IA ne modifie jamais seule un calendrier médical prescrit.

### Module 2 — Dossier médical centralisé (`Dossier.dc.html`)
Objectif : retrouver toutes les informations de santé de la grossesse dans un seul espace.
- Stockage des comptes rendus médicaux, résultats d'analyses, comptes rendus d'échographies, ordonnances et traitements, historique des consultations.
- Visualisation des documents et des images échographiques.
- IA documentaire : classer automatiquement les documents, extraire les informations importantes, générer une synthèse chronologique du suivi, aider les professionnels à retrouver rapidement une information.

### Module 3 — Suivi du développement du bébé (`Bebe.dc.html`)
Objectif : rendre le suivi plus compréhensible pour les parents.
- Visualisation des échographies, taille et poids fœtal estimés, historique des mesures, courbes de croissance adaptées au terme, explications accessibles des comptes rendus.
- IA : extraire les mesures des comptes rendus, les organiser dans le temps, faciliter leur visualisation.
- Contrainte : uniquement à partir des mesures échographiques validées et des courbes de référence, jamais d'une estimation automatique à partir d'une image.

### Module 4 — Suivi du diabète gestationnel (`Diabete.dc.html`)
Objectif : faciliter le suivi des femmes atteintes de diabète gestationnel.
- Enregistrement des glycémies, courbes, historique, suivi des rendez-vous et examens, partage des données pertinentes avec l'équipe soignante.
- IA de suivi : repérer les tendances, identifier les mesures dépassant les objectifs définis par l'équipe soignante, générer des synthèses pour les consultations, signaler les situations nécessitant une vérification professionnelle.
- Contrainte : distinguer clairement une alerte de surveillance d'un diagnostic ou d'une décision thérapeutique.

### Module 5 — Sécurisation des médicaments (`Medicaments.dc.html`)
Objectif : sécuriser les traitements pendant la grossesse et faciliter le conseil pharmaceutique.
- Liste des médicaments et compléments, historique des traitements, rappels de prise, informations sur les risques pendant la grossesse et l'allaitement, accès aux ressources spécialisées comme le CRAT.
- IA pharmaceutique : repérer les interactions potentielles, identifier les traitements à vérifier selon le terme, signaler les associations potentiellement à risque, aider le pharmacien à réaliser une analyse plus complète.
- Contrainte : pas de réponse générative libre ; s'appuyer sur des sources de référence actualisées, restituer leur niveau de preuve, renvoyer vers le CRAT ; le professionnel valide les conclusions.

### Module 6 — Ressources (`Ressources.dc.html`)
- Podcasts, articles et documentation sur la grossesse.
- Espace diététique.
- Espace relaxation et conseils.
- Démarches CAF et congés : déclaration de grossesse, prime à la naissance, congé maternité, congé paternité et d'accueil de l'enfant, congé parental et PreParE.

### Assistant (`Assistant.dc.html`)
- IA conversationnelle : répondre aux questions générales à partir de sources médicales fiables et orienter vers un professionnel si nécessaire.

### Partage par QR code (`Partage.dc.html`)
- Génération d'un QR code pour transmettre le dossier à un professionnel (sage-femme, biologiste, pharmacien).
- La patiente choisit les catégories partagées.
- Le QR code est valable 24 h.

### Numéro d'information et d'urgence
- Affiché côté patiente (accueil, assistant), géré depuis l'espace sage-femme.

## 2. Espaces professionnels

### Espace sage-femme (`SageFemme.dc.html`)
- Vue globale du suivi de grossesse.
- Accès aux résultats biologiques et comptes rendus autorisés.
- Suivi des examens et rendez-vous.
- Consultation de l'évolution des mesures fœtales.
- Alertes de suivi à vérifier.
- Coordination du suivi prénatal.
- Numéro d'information et d'urgence.
- IA de coordination : préparer une synthèse pertinente pour la prochaine consultation, validée par la sage-femme.

### Espace biologiste médical (`Biologiste.dc.html`)
- Consultation des prescriptions d'analyses pertinentes.
- Transmission sécurisée des résultats.
- Accès au contexte clinique utile et autorisé.
- Signalement des résultats nécessitant une communication ou une vérification.
- Fiabilité du suivi biologique.

### Espace pharmacien (`Pharmacien.dc.html`)
- Consultation des traitements pertinents.
- Vérification des interactions et risques médicamenteux.
- Accès aux informations nécessaires au conseil pharmaceutique.
- Transmission d'informations utiles à l'équipe soignante.
- Sécurisation médicamenteuse.

## 3. Les six fonctions de l'IA

| Fonction | Rôle | Garde-fou |
|---|---|---|
| Organisation | Repérer un examen de suivi qui semble ne pas avoir été réalisé | Ne modifie jamais un calendrier prescrit |
| Documentaire | Résumer et classer les comptes rendus, extraire les informations | Le document original fait foi |
| Suivi | Organiser les glycémies et repérer des tendances | Alerte de surveillance, jamais un diagnostic |
| Pharmaceutique | Repérer interactions et risques à vérifier | Sources et niveau de preuve affichés, validation par le pharmacien |
| Coordination | Préparer la synthèse de la prochaine consultation | Brouillon validé par le professionnel |
| Conversationnelle | Répondre aux questions générales | Sources fiables, orientation vers un professionnel |

## 4. Points d'attention avant une mise en production

Ces points ne sont pas des fonctionnalités ; ce sont des obligations à vérifier avec des spécialistes.
- **Hébergement** : les données de santé doivent être hébergées chez un hébergeur certifié HDS.
- **RGPD** : consentement, droits d'accès et de suppression, traçabilité des accès par QR code.
- **Dispositif médical** : un logiciel qui produit des alertes à partir de données de santé peut relever du règlement européen sur les dispositifs médicaux. À faire évaluer tôt.
- **Contenus médicaux** : calendrier, seuils, informations médicamenteuses et ressources à faire relire par des professionnels.

## 5. Ordre de réalisation conseillé

1. Socle : projet, design system, navigation, données fictives.
2. Application patiente, écran par écran, sans IA (données d'exemple).
3. Espaces professionnels, sans IA.
4. Partage par QR code et gestion des accès.
5. Back-end, authentification, stockage des documents.
6. Fonctions IA, une par une, avec leurs garde-fous.
