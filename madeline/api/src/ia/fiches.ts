/**
 * Base de connaissances de l'assistant conversationnel (règle CLAUDE.md n° 5).
 *
 * L'IA ne répond QU'À PARTIR de ces fiches : chacune résume une recommandation publique et porte sa
 * source. À faire relire et dater par l'équipe médicale avant toute mise en production ; ajouter une
 * fiche ici suffit pour étendre ce que l'assistant sait dire.
 */
export type Fiche = { id: string; titre: string; sources: string[]; contenu: string };

export const FICHES: Fiche[] = [
  {
    id: 'antalgiques',
    titre: 'Douleur, fièvre : paracétamol et anti-inflammatoires',
    sources: ['CRAT', 'ANSM'],
    contenu:
      "Le paracétamol est l'antalgique de référence pendant toute la grossesse, à la dose efficace la plus faible et sur la durée la plus courte. Les anti-inflammatoires non stéroïdiens (ibuprofène, kétoprofène, aspirine à dose anti-inflammatoire…) sont contre-indiqués à partir du début du 6e mois (24 SA) car toxiques pour le fœtus, et déconseillés avant sauf avis médical. Ne pas prendre de médicament sans avis d'un professionnel (médecin, sage-femme, pharmacien), y compris en automédication ou en phytothérapie.",
  },
  {
    id: 'medicaments',
    titre: 'Médicaments en général',
    sources: ['CRAT'],
    contenu:
      "Pendant la grossesse, tout médicament, y compris sans ordonnance, à base de plantes ou d'huiles essentielles, doit être validé par un médecin, une sage-femme ou un pharmacien. Ne jamais arrêter ni modifier seule un traitement prescrit : en parler à l'équipe qui l'a prescrit. Le CRAT (Centre de référence sur les agents tératogènes) est la référence des professionnels sur ce sujet.",
  },
  {
    id: 'coqueluche',
    titre: 'Vaccination contre la coqueluche',
    sources: ['HAS'],
    contenu:
      "La vaccination contre la coqueluche est recommandée à chaque grossesse, à partir du 2e trimestre et de préférence entre 20 et 36 SA. Les anticorps transmis protègent le nouveau-né pendant ses premiers mois, avant qu'il puisse être vacciné. Elle peut être prescrite et réalisée par une sage-femme, un médecin ou un pharmacien.",
  },
  {
    id: 'grippe-covid',
    titre: 'Vaccination contre la grippe et le Covid-19',
    sources: ['HAS', 'Santé publique France'],
    contenu:
      "La grossesse augmente le risque de forme grave de grippe et de Covid-19. La vaccination contre la grippe saisonnière est recommandée aux femmes enceintes pendant la campagne, quel que soit le trimestre. La vaccination contre le Covid-19 est également recommandée pendant la grossesse lors des campagnes. En parler à sa sage-femme, son médecin ou son pharmacien.",
  },
  {
    id: 'toxoplasmose',
    titre: 'Toxoplasmose (femme non immunisée)',
    sources: ['HAS', 'Santé publique France'],
    contenu:
      "Si la sérologie montre que vous n'êtes pas immunisée, une prise de sang est faite chaque mois. Précautions : bien cuire la viande (y compris surgelée), laver soigneusement fruits, légumes et herbes aromatiques, se laver les mains après avoir manipulé de la viande crue, de la terre ou des légumes, porter des gants pour jardiner, éviter de changer la litière du chat (ou avec des gants, litière changée chaque jour), éviter les viandes fumées, marinées ou grillées peu cuites.",
  },
  {
    id: 'listeriose',
    titre: 'Listériose et alimentation',
    sources: ['Santé publique France', 'ANSES'],
    contenu:
      "Pour prévenir la listériose, éviter pendant la grossesse : fromages au lait cru (préférer les fromages à pâte pressée cuite comme le comté, sans la croûte), charcuteries à la coupe, rillettes, pâtés et foie gras, poissons fumés, coquillages crus, surimi, tarama, graines germées crues. Bien cuire viandes et poissons, réchauffer soigneusement les restes et plats cuisinés, respecter les dates limites, nettoyer régulièrement le réfrigérateur. Consulter en cas de fièvre.",
  },
  {
    id: 'poisson',
    titre: 'Poisson, fruits de mer et sushis',
    sources: ['ANSES', 'Santé publique France'],
    contenu:
      "Pendant la grossesse, il est recommandé de manger du poisson deux fois par semaine, dont un poisson gras (saumon, maquereau, sardine, hareng), bien cuit à cœur : il apporte des oméga-3 utiles au développement du bébé. À éviter : poissons crus ou peu cuits (sushis, sashimis, tartares, ceviche, carpaccio), poissons fumés (saumon ou truite fumés), coquillages crus, surimi et tarama. Limiter les poissons prédateurs pouvant contenir du mercure (espadon, marlin, requin, lamproie) et ne pas consommer plus d'une fois par semaine de thon frais ou de poissons sauvages d'eau douce comme l'anguille ou le brochet.",
  },
  {
    id: 'cafeine',
    titre: 'Café, thé et caféine',
    sources: ['EFSA', 'ANSES'],
    contenu:
      "Pendant la grossesse, il est recommandé de limiter la caféine à 200 mg par jour au maximum, soit environ deux tasses de café filtre. La caféine se trouve aussi dans le thé, certains sodas, le chocolat et les boissons énergisantes, à éviter pendant la grossesse. Les cafés et thés décaféinés ainsi que la plupart des tisanes peuvent être consommés ; demander l'avis d'un professionnel pour les tisanes à base de plantes médicinales.",
  },
  {
    id: 'alcool',
    titre: 'Alcool',
    sources: ['Santé publique France'],
    contenu:
      "Par précaution, zéro alcool pendant toute la grossesse (et pendant l'allaitement) : il n'existe pas de consommation sans risque pour le bébé. L'alcool passe le placenta et peut entraîner des troubles du développement. En cas de difficulté pour arrêter, en parler à sa sage-femme ou à son médecin, sans crainte d'être jugée ; Alcool Info Service : 0 980 980 930 (appel anonyme et gratuit).",
  },
  {
    id: 'tabac',
    titre: 'Tabac',
    sources: ['HAS', 'Santé publique France'],
    contenu:
      "Arrêter de fumer est bénéfique à tout moment de la grossesse, pour la mère comme pour le bébé. Les substituts nicotiniques (patchs, gommes…) peuvent être utilisés pendant la grossesse, avec l'accompagnement d'un professionnel ; la sage-femme peut les prescrire. Tabac Info Service : 39 89.",
  },
  {
    id: 'activite-physique',
    titre: 'Activité physique',
    sources: ['HAS'],
    contenu:
      "En l'absence de contre-indication médicale, une activité physique régulière et modérée est recommandée pendant la grossesse (marche, natation, vélo d'appartement, gymnastique douce), par exemple 30 minutes la plupart des jours. Éviter les sports avec risque de chute ou de choc (sports de combat, ski, équitation…) et la plongée sous-marine. Arrêter et consulter en cas de saignement, contractions, perte de liquide, douleur, malaise ou essoufflement inhabituel. L'activité physique aide aussi à l'équilibre glycémique en cas de diabète gestationnel.",
  },
  {
    id: 'nausees',
    titre: 'Nausées et vomissements',
    sources: ['CNGOF'],
    contenu:
      "Les nausées sont fréquentes au premier trimestre et diminuent en général vers 14-16 SA. Conseils : fractionner les repas, manger un peu dès le lever, éviter les odeurs et aliments qui déclenchent les nausées, bien s'hydrater par petites quantités. Consulter si les vomissements empêchent de s'alimenter ou de boire, s'il y a une perte de poids, des urines foncées ou un malaise.",
  },
  {
    id: 'diabete-collations',
    titre: 'Diabète gestationnel : repas et collations',
    sources: ['HAS', 'Fiche maternité'],
    contenu:
      "En cas de diabète gestationnel, les glucides sont répartis en 3 repas et 2 à 3 collations. Une collation associe par exemple un féculent ou un fruit à un produit laitier. Privilégier les aliments à index glycémique bas, limiter les boissons sucrées et jus de fruits. Le plan alimentaire reste celui défini avec la diététicienne de la maternité.",
  },
  {
    id: 'diabete-surveillance',
    titre: 'Diabète gestationnel : autosurveillance et objectifs',
    sources: ['CNGOF', 'HAS'],
    contenu:
      "L'autosurveillance glycémique se fait aux moments prescrits par l'équipe (en général à jeun et après les repas). Les objectifs sont fixés par l'équipe soignante (souvent moins de 0,92 g/L à jeun et moins de 1,20 g/L deux heures après le repas) : seule l'équipe peut les modifier. Des valeurs régulièrement au-dessus des objectifs doivent être signalées à l'équipe, qui décidera d'adapter l'alimentation ou le traitement. Ne jamais modifier seule une dose d'insuline.",
  },
  {
    id: 'mouvements',
    titre: 'Mouvements du bébé',
    sources: ['CNGOF'],
    contenu:
      "Les premiers mouvements du bébé sont en général perçus entre 18 et 22 SA (parfois plus tôt lors d'une grossesse précédente). Chaque bébé a son propre rythme, avec des périodes de sommeil. Une diminution ou un arrêt des mouvements doit être signalé sans attendre à la maternité, même la nuit ou le week-end.",
  },
  {
    id: 'signes-alerte',
    titre: 'Signes qui doivent faire consulter sans attendre',
    sources: ['CNGOF', 'HAS'],
    contenu:
      "Contacter la maternité ou appeler le 15 sans attendre en cas de : saignements, perte de liquide, contractions régulières ou douloureuses avant le terme, diminution des mouvements du bébé, fièvre (38 °C ou plus), maux de tête intenses avec troubles de la vision ou gonflement brutal du visage et des mains, douleur abdominale intense, chute ou choc sur le ventre.",
  },
  {
    id: 'consultations',
    titre: 'Suivi de grossesse',
    sources: ['HAS'],
    contenu:
      "Le suivi comprend 7 consultations prénatales obligatoires (une par mois à partir du 3e mois), 3 échographies recommandées (vers 12, 22 et 32 SA), un entretien prénatal précoce et des séances de préparation à la naissance et à la parentalité. Ces rendez-vous sont pris en charge par l'Assurance maladie. Le suivi peut être assuré par une sage-femme ou un médecin.",
  },
];

export const IDS_FICHES = new Set(FICHES.map((f) => f.id));
