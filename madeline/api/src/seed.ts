/**
 * Données de DÉMONSTRATION, entièrement FICTIVES (reprises de la maquette).
 * Aucune donnée patiente réelle ne doit figurer ici.
 *
 * Toutes les dates de la maquette sont décalées pour que le « jour de la maquette »
 * (mercredi 25 novembre 2026) corresponde à la date du jour : la démo reste cohérente
 * (terme, rendez-vous, glycémies…) quel que soit le jour où on la lance.
 */
import { ajouterJours, aujourdhui, dateLocale, jjmm, jourMois, versIso, type CategoriePartage } from '@madeline/commun';
import { inserer, recreerBase, transaction } from './db.js';
import { hacherMotDePasse } from './securite.js';
import { seedsModules } from './modules/index.js';

/** Jour de référence de la maquette. */
const JOUR_MAQUETTE = '2026-11-25';

export const MOT_DE_PASSE_DEMO = 'madeline';

export const COMPTES_DEMO = {
  patiente: 'lea.martin@demo.madeline.fr',
  sage_femme: 'sage-femme@demo.madeline.fr',
  biologiste: 'biologiste@demo.madeline.fr',
  pharmacien: 'pharmacien@demo.madeline.fr',
} as const;

export type ContexteSeed = {
  /** Date de la maquette (AAAA-MM-JJ) → date décalée (AAAA-MM-JJ). */
  D: (isoMaquette: string) => string;
  /** Horodatage local décalé : H('2026-11-16', '17:05') → '2026-…T17:05:00'. */
  H: (isoMaquette: string, heure: string) => string;
  /** « 16 nov. » décalé. */
  jm: (isoMaquette: string) => string;
  /** « 16/11 » décalé. */
  dm: (isoMaquette: string) => string;
  ids: typeof IDS;
};

/** Identifiants stables, utiles pour relier les données entre elles. */
export const IDS = {
  maternite: 'maternite-demo',
  lea: 'patiente-lea',
  camille: 'patiente-camille',
  ines: 'patiente-ines',
  sarah: 'patiente-sarah',
  uLea: 'utilisateur-lea',
  uSageFemme: 'utilisateur-sage-femme',
  uBiologiste: 'utilisateur-biologiste',
  uPharmacien: 'utilisateur-pharmacien',
  docEchoT1: 'doc-echo-t1',
  docEchoT2: 'doc-echo-t2',
  docNfs: 'doc-nfs',
  docHgpo: 'doc-hgpo',
  docBilan: 'doc-bilan-initial',
  docDiabeto: 'doc-cr-diabetologie',
  docOrdoGly: 'doc-ordo-glycemie',
  docConsult5: 'doc-consultation-5e-mois',
  docOrdoFer: 'doc-ordo-fer',
  etapeEchoT3: 'etape-echo-t3',
  etapeConsult6: 'etape-consultation-6e-mois',
  etapeAntiD: 'etape-anti-d',
  trFer: 'traitement-fer',
  trVitD: 'traitement-vitamine-d',
  trAlginate: 'traitement-alginate',
  trParacetamol: 'traitement-paracetamol',
  trAmox: 'traitement-amoxicilline',
  trFolique: 'traitement-acide-folique',
} as const;

export function creerContexte(jour = aujourdhui()): ContexteSeed {
  const ref = dateLocale(JOUR_MAQUETTE);
  const decalage = Math.round((jour.getTime() - ref.getTime()) / 86_400_000);
  const D = (iso: string) => versIso(ajouterJours(dateLocale(iso), decalage));
  return {
    D,
    H: (iso, heure) => new Date(`${D(iso)}T${heure}:00`).toISOString(),
    jm: (iso) => jourMois(D(iso)),
    dm: (iso) => jjmm(D(iso)),
    ids: IDS,
  };
}

export function reinitialiserDemo(jour = aujourdhui()) {
  recreerBase();
  const ctx = creerContexte(jour);
  transaction(() => {
    seedPrincipal(ctx);
    for (const seed of seedsModules) seed(ctx);
  });
  return ctx;
}

function seedPrincipal(ctx: ContexteSeed) {
  const { D, H, jm, dm } = ctx;
  const maintenant = new Date();
  const dans24h = new Date(maintenant.getTime() + 24 * 3600_000).toISOString();

  // ───── Maternité, patientes, comptes ─────
  inserer('maternites', {
    id: IDS.maternite,
    nom: 'Maternité [Nom]',
    numero_information: '0000000000', // fictif : saisi par la sage-femme
    numero_urgence: '15',
    message_alerte: 'Saignements, contractions, perte de liquide, bébé qui bouge moins : appelez sans attendre.',
  });

  inserer('patientes', {
    id: IDS.lea,
    prenom: 'Léa',
    nom: 'Martin',
    date_naissance: '1994-04-12',
    dpa: D('2027-03-01'),
    maternite_id: IDS.maternite,
    groupe_sanguin: 'O',
    rhesus: 'negatif',
    toxo_immunisee: 0,
    diabete_gestationnel_depuis: D('2026-11-16'),
  });
  // Autres patientes fictives de la sage-femme (liste « Mes patientes »).
  inserer('patientes', { id: IDS.camille, prenom: 'Camille', nom: 'D.', dpa: D('2027-01-24'), maternite_id: IDS.maternite, groupe_sanguin: 'A', rhesus: 'positif', toxo_immunisee: 1 });
  inserer('patientes', { id: IDS.ines, prenom: 'Inès', nom: 'B.', dpa: D('2027-05-29'), maternite_id: IDS.maternite, groupe_sanguin: 'B', rhesus: 'positif', toxo_immunisee: 1 });
  inserer('patientes', { id: IDS.sarah, prenom: 'Sarah', nom: 'K.', dpa: D('2026-12-16'), maternite_id: IDS.maternite, groupe_sanguin: 'O', rhesus: 'positif', toxo_immunisee: 1 });

  const mdp = hacherMotDePasse(MOT_DE_PASSE_DEMO);
  inserer('utilisateurs', { id: IDS.uLea, email: COMPTES_DEMO.patiente, mot_de_passe: mdp, role: 'patiente', prenom: 'Léa', nom: 'Martin', patiente_id: IDS.lea });
  inserer('utilisateurs', { id: IDS.uSageFemme, email: COMPTES_DEMO.sage_femme, mot_de_passe: mdp, role: 'sage_femme', prenom: '[Prénom]', nom: '[Nom]', structure: 'Cabinet de sage-femme [Nom]' });
  inserer('utilisateurs', { id: IDS.uBiologiste, email: COMPTES_DEMO.biologiste, mot_de_passe: mdp, role: 'biologiste', prenom: '[Prénom]', nom: '[Nom]', structure: 'Laboratoire [Nom]' });
  inserer('utilisateurs', { id: IDS.uPharmacien, email: COMPTES_DEMO.pharmacien, mot_de_passe: mdp, role: 'pharmacien', prenom: '[Prénom]', nom: '[Nom]', structure: 'Pharmacie [Nom]' });

  // ───── Accès QR code déjà scannés par les professionnels de démo (valables 24 h) ─────
  const acces = (patiente: string, pro: string, type: string, categories: CategoriePartage[], code: string) =>
    inserer('acces', { patiente_id: patiente, code, type_pro: type, categories, cree_le: maintenant.toISOString(), expire_le: dans24h, pro_id: pro, utilise_le: maintenant.toISOString() });
  const TOUT: CategoriePartage[] = ['comptes_rendus', 'analyses', 'echographies', 'traitements', 'glycemies', 'planning', 'contexte'];
  acces(IDS.lea, IDS.uSageFemme, 'sage_femme', TOUT, 'MDL-SF1-LEA');
  acces(IDS.camille, IDS.uSageFemme, 'sage_femme', TOUT, 'MDL-SF2-CAM');
  acces(IDS.ines, IDS.uSageFemme, 'sage_femme', TOUT, 'MDL-SF3-INE');
  acces(IDS.sarah, IDS.uSageFemme, 'sage_femme', TOUT, 'MDL-SF4-SAR');
  acces(IDS.lea, IDS.uBiologiste, 'biologiste', ['analyses', 'traitements', 'contexte'], 'MDL-BIO-LEA');
  acces(IDS.lea, IDS.uPharmacien, 'pharmacien', ['traitements', 'analyses', 'contexte'], 'MDL-PHA-LEA');

  // ───── Planning (module 1) ─────
  type E = [titre: string, type: string, tri: number, statut: string, extra?: Record<string, unknown>];
  const etapes: E[] = [
    ['Consultation de déclaration de grossesse', 'consultation', 1, 'realise', { date: D('2026-07-27') }],
    ['Bilan biologique initial (groupe, RAI, sérologies)', 'biologie', 1, 'realise', { date: D('2026-07-27') }],
    ['Échographie du 1er trimestre (11–13 SA + 6 j)', 'echographie', 1, 'realise', { date: D('2026-08-21') }],
    ['Entretien prénatal précoce', 'consultation', 1, 'realise', { date: D('2026-09-02') }],
    ['Consultation du 5e mois', 'consultation', 2, 'realise', { date: D('2026-10-22') }],
    ['Échographie du 2e trimestre (20–25 SA)', 'echographie', 2, 'realise', { date: D('2026-10-29') }],
    ['HGPO 75 g (24–28 SA)', 'biologie', 2, 'realise', { date: D('2026-11-16') }],
    ['Sérologie toxoplasmose mensuelle', 'biologie', 2, 'semble_manquer', { libelle_quand: `${moisLong(D('2026-11-25'))} · non retrouvée dans le dossier`, reservable: 1 }],
    ['Consultation du 6e mois', 'consultation', 2, 'confirme', { id: IDS.etapeConsult6, date: D('2026-12-02'), heure: '10:30', professionnel: 'Sage-femme' }],
    ['Vaccination contre la coqueluche', 'vaccination', 2, 'a_aborder', { libelle_quand: 'Recommandée entre 20 et 36 SA' }],
    ['Injection anti-D', 'biologie', 3, 'prescrit', { id: IDS.etapeAntiD, date: D('2026-12-09'), prescrit: 1, professionnel: 'Prescrite par votre équipe' }],
    ['Consultation du 7e mois', 'consultation', 3, 'a_planifier', { libelle_quand: periodeMois(D('2026-12-28')), reservable: 1 }],
    ['Échographie du 3e trimestre (30–35 SA)', 'echographie', 3, 'a_planifier', { id: IDS.etapeEchoT3, date: D('2027-01-04'), date_fin: D('2027-01-18'), reservable: 1 }],
    ["Consultation d'anesthésie", 'consultation', 3, 'a_planifier', { libelle_quand: '8e mois', reservable: 1 }],
    ['Prélèvement vaginal (streptocoque B)', 'biologie', 3, 'prescrit', { libelle_quand: 'Entre 34 et 38 SA', prescrit: 1 }],
    ['Consultations des 8e et 9e mois', 'consultation', 3, 'a_planifier', { libelle_quand: `${capitaliser(moisLong(D('2027-02-15')))} ${D('2027-02-15').slice(0, 4)}`, reservable: 1 }],
  ];
  for (const [titre, type, trimestre, statut, extra] of etapes) {
    inserer('etapes', { patiente_id: IDS.lea, titre, type, trimestre, statut, ...extra });
  }

  // Suggestions de l'IA d'organisation (aucun effet tant que la patiente ne les accepte pas).
  inserer('suggestions_ia', {
    patiente_id: IDS.lea, fonction: 'organisation', ecran: 'accueil',
    titre: 'Une échéance semble manquer',
    explication: `La sérologie toxoplasmose de ${moisLong(D('2026-11-25'))} n'apparaît pas dans votre dossier (non immunisée d'après le bilan initial). Le résultat n'a peut-être pas encore été importé.`,
    source: 'Bilan biologique initial ; recommandations de suivi de la grossesse (HAS)',
    cree_le: H('2026-11-25', '07:00'),
  });
  inserer('suggestions_ia', {
    patiente_id: IDS.lea, fonction: 'organisation', ecran: 'planning',
    titre: `Réserver l'échographie du 3e trimestre entre le ${jm('2027-01-04')} et le ${jm('2027-01-18')}`,
    explication: 'Créneau correspondant à 32–34 SA, compatible avec vos autres rendez-vous.',
    source: 'Calendrier de suivi recommandé (HAS)',
    libelle_action: 'Ajouter à mon agenda', libelle_resultat: 'Ajouté à votre agenda personnel',
    cree_le: H('2026-11-25', '07:00'),
  });
  inserer('suggestions_ia', {
    patiente_id: IDS.lea, fonction: 'organisation', ecran: 'planning',
    titre: `Aborder la vaccination contre la coqueluche le ${jm('2026-12-02')}`,
    explication: 'Recommandée à chaque grossesse entre 20 et 36 SA. Aucune vaccination enregistrée.',
    source: 'Calendrier des vaccinations (HAS)',
    libelle_action: 'Ajouter à mes questions', libelle_resultat: `Ajouté aux questions pour le ${jm('2026-12-02')}`,
    cree_le: H('2026-11-25', '07:00'),
  });

  // ───── Dossier (module 2) ─────
  type Doc = [id: string | null, titre: string, date: string, categorie: string, auteur: string, resume: string, infos: [string, string][], signale?: number];
  const docs: Doc[] = [
    [IDS.docOrdoGly, 'Ordonnance — autosurveillance glycémique', '2026-11-19', 'ordonnances', 'Dr [Nom], diabétologue', 'Lecteur + bandelettes · 4 mesures par jour', [['Matériel', 'Lecteur de glycémie, bandelettes, lancettes'], ['Fréquence', '4 mesures par jour'], ['Prescripteur', 'Dr [Nom]']]],
    [IDS.docDiabeto, 'Compte rendu — consultation de diabétologie', '2026-11-19', 'comptes_rendus', 'Service de diabétologie', 'Objectifs glycémiques définis', [['Objectif à jeun', '< 0,95 g/L'], ['Objectif 2 h après repas', '< 1,20 g/L'], ['Suivi', 'Consultation diététique prévue']]],
    [IDS.docNfs, 'Numération formule sanguine', '2026-11-16', 'analyses', 'Laboratoire [Nom]', 'Hémoglobine 10,2 g/dL · signalé par le laboratoire', [['Hémoglobine', '10,2 g/dL'], ['Signalement', 'Résultat à communiquer'], ['Biologiste', 'Dr [Nom]']], 1],
    [IDS.docHgpo, 'HGPO 75 g', '2026-11-16', 'analyses', 'Laboratoire [Nom]', 'Conclusion médicale : diabète gestationnel', [['À jeun', '0,94 g/L'], ['1 h', '1,85 g/L'], ['2 h', '1,62 g/L'], ['Conclusion', 'Diabète gestationnel (médecin)']]],
    [IDS.docEchoT2, 'Compte rendu — échographie du 2e trimestre', '2026-10-29', 'echographies', "Cabinet d'échographie [Nom]", 'EPF 480 g · biométries extraites', [['Terme', '22 SA + 3 j'], ['Périmètre crânien', '200 mm'], ['Périmètre abdominal', '175 mm'], ['Longueur fémorale', '38 mm'], ['Poids fœtal estimé', '480 g']]],
    [IDS.docConsult5, 'Consultation prénatale du 5e mois', '2026-10-22', 'consultations', 'Sage-femme [Nom]', 'Tension 112/70 · hauteur utérine 20 cm', [['Tension artérielle', '112/70'], ['Hauteur utérine', '20 cm'], ['Prochain rendez-vous', '6e mois']]],
    [IDS.docOrdoFer, 'Ordonnance — sulfate ferreux', '2026-10-22', 'ordonnances', 'Sage-femme [Nom]', 'Sulfate ferreux 80 mg · 1 par jour', [['Médicament', 'Sulfate ferreux 80 mg'], ['Posologie', '1 comprimé par jour'], ['Durée', '3 mois']]],
    [IDS.docEchoT1, 'Compte rendu — échographie du 1er trimestre', '2026-08-21', 'echographies', "Cabinet d'échographie [Nom]", 'LCC 62 mm · datation de la grossesse', [['Terme', '12 SA + 4 j'], ['Longueur crânio-caudale', '62 mm'], ['Périmètre crânien', '78 mm']]],
    [IDS.docBilan, 'Bilan biologique initial', '2026-07-27', 'analyses', 'Laboratoire [Nom]', 'Groupe O Rh négatif · toxoplasmose non immunisée', [['Groupe sanguin', 'O Rhésus négatif'], ['Toxoplasmose', 'Non immunisée'], ['Rubéole', 'Immunisée'], ['Hémoglobine', '11,4 g/dL']]],
  ];
  for (const [id, titre, date, categorie, auteur, resume, infos, signale] of docs) {
    inserer('documents', { ...(id ? { id } : {}), patiente_id: IDS.lea, titre, date: D(date), categorie, auteur, resume, infos, signale: signale ?? 0 });
  }

  // ───── Bébé (module 3) : uniquement les mesures validées des comptes rendus ─────
  inserer('images_echo', { patiente_id: IDS.lea, document_id: IDS.docEchoT2, libelle: 'Écho T2', date: D('2026-10-29'), terme: '22 SA + 3 j' });
  inserer('images_echo', { patiente_id: IDS.lea, document_id: IDS.docEchoT1, libelle: 'Écho T1', date: D('2026-08-21'), terme: '12 SA + 4 j' });
  inserer('mesures_foetales', { patiente_id: IDS.lea, document_id: IDS.docEchoT1, date: D('2026-08-21'), sa_semaines: 12, sa_jours: 4, pc: 78, pa: 60, lf: 9, lcc: 62 });
  inserer('mesures_foetales', { patiente_id: IDS.lea, document_id: IDS.docEchoT2, date: D('2026-10-29'), sa_semaines: 22, sa_jours: 3, pc: 200, pa: 175, lf: 38, epf: 480 });

  // ───── Diabète (module 4) ─────
  inserer('objectifs_glycemiques', { patiente_id: IDS.lea, a_jeun_max: 0.95, apres_repas_max: 1.2, fixe_par: 'Dr [Nom]', fixe_le: D('2026-11-19') });
  const MOMENTS = [['a_jeun', '07:40'], ['apres_petit_dejeuner', '09:12'], ['apres_dejeuner', '14:05'], ['apres_diner', '21:00']] as const;
  const valeurs = [
    [0.86, 1.12, 1.18, 1.08], [0.9, 1.05, 1.26, 1.15], [0.97, 1.1, 1.12, 1.11], [0.84, 1.15, 1.31, 1.19],
    [0.88, 1.08, 1.15, 1.02], [0.91, 1.14, 1.24, 1.1], [0.85, 1.08, null, null],
  ];
  valeurs.forEach((jourV, i) => {
    const date = versIso(ajouterJours(dateLocale(D('2026-11-25')), i - 6));
    jourV.forEach((v, j) => {
      if (v != null) inserer('glycemies', { patiente_id: IDS.lea, date, heure: MOMENTS[j][1], moment: MOMENTS[j][0], valeur: v });
    });
  });

  // ───── Médicaments (module 5) ─────
  const GROSSESSE_OK = 'Utilisable pendant la grossesse';
  const ALLAITEMENT_OK = "Utilisable pendant l'allaitement";
  inserer('traitements', { id: IDS.trFer, patiente_id: IDS.lea, nom: 'Sulfate ferreux 80 mg', posologie: '1 comprimé par jour, le soir', posologie_pro: '1 / jour, le soir', origine: 'prescrit', debut: D('2026-10-22'), horaires: [{ heure: '18:00', detail: '1 comprimé · prescrit' }], info_grossesse: GROSSESSE_OK, info_allaitement: ALLAITEMENT_OK });
  inserer('traitements', { id: IDS.trVitD, patiente_id: IDS.lea, nom: 'Vitamine D', posologie: 'Selon prescription', posologie_pro: 'Selon prescription', origine: 'prescrit', debut: D('2026-10-22'), info_grossesse: 'Supplémentation selon prescription', info_allaitement: ALLAITEMENT_OK });
  inserer('traitements', { id: IDS.trAlginate, patiente_id: IDS.lea, nom: 'Alginate de sodium', posologie: 'Si besoin, après les repas', posologie_pro: 'Si besoin', origine: 'conseil_officinal', debut: D('2026-11-05'), horaires: [{ heure: '20:30', detail: 'Si besoin · au moins 2 h après le fer' }], info_grossesse: GROSSESSE_OK, info_allaitement: ALLAITEMENT_OK });
  inserer('traitements', { id: IDS.trParacetamol, patiente_id: IDS.lea, nom: 'Paracétamol 1 g', posologie: 'Si besoin', posologie_pro: 'Si besoin', origine: 'automedication', libelle_debut: capitaliser(moisLong(D('2026-10-15'))), info_grossesse: 'Antalgique de référence pendant la grossesse', info_allaitement: ALLAITEMENT_OK, historique: `3 prises ponctuelles en ${moisLong(D('2026-10-15'))}` });
  inserer('traitements', { id: IDS.trAmox, patiente_id: IDS.lea, nom: 'Amoxicilline 1 g', posologie: '3 fois par jour pendant 7 jours', posologie_pro: '1 g × 3 / jour · 7 jours', origine: 'prescrit', debut: D('2026-11-25'), fin: D('2026-12-01'), horaires: [{ heure: '08:00', detail: '1 comprimé · prescrit' }, { heure: '14:00', detail: '1 comprimé · prescrit' }, { heure: '21:00', detail: '1 comprimé · prescrit' }], info_grossesse: GROSSESSE_OK, info_allaitement: ALLAITEMENT_OK });
  inserer('traitements', { id: IDS.trFolique, patiente_id: IDS.lea, nom: 'Acide folique 0,4 mg', posologie: '1 comprimé par jour', origine: 'prescrit', debut: D('2026-06-01'), fin: D('2026-09-15'), actif: 0, historique: `${capitaliser(moisLong(D('2026-06-01')))} → ${moisCourt(D('2026-09-15'))} ${D('2026-09-15').slice(0, 4)} · arrêté à 12 SA` });
  // Prise du matin déjà faite.
  inserer('prises', { traitement_id: IDS.trAmox, date: D('2026-11-25'), heure: '08:00', faite_le: H('2026-11-25', '08:05') });

  inserer('verifications_pharma', {
    patiente_id: IDS.lea, type: 'Selon le terme',
    titre: `Amoxicilline prescrite le ${jm('2026-11-25')} à 26 SA`,
    texte_patiente: `Traitement d'une infection urinaire (ECBU du ${jm('2026-11-24')} positif). L'amoxicilline est utilisable pendant la grossesse ; votre pharmacien vérifie le traitement avec l'antibiogramme. Prenez-le jusqu'au bout, même si vous allez mieux.`,
    texte_pro: `ECBU du ${dm('2026-11-24')} : E. coli ≥ 10⁵ UFC/mL, transmis par le laboratoire. Amoxicilline 1 g × 3 / jour prescrite le ${dm('2026-11-25')}, à 26 SA + 2 j.`,
    source: 'Résultat et antibiogramme du laboratoire ; CRAT — fiche amoxicilline ; recommandations SPILF',
    niveau_preuve: 'Recommandation de société savante · données CRAT rassurantes',
    mise_a_jour: `Consulté le ${jm('2026-11-25')} ${D('2026-11-25').slice(0, 4)}`,
    proposition: "Souche sensible à l'amoxicilline selon l'antibiogramme ; amoxicilline utilisable pendant la grossesse. Vérifier la durée de traitement et rappeler l'ECBU de contrôle prescrit.",
    statut: 'a_verifier',
  });
  inserer('verifications_pharma', {
    patiente_id: IDS.lea, type: 'Interaction',
    titre: 'Sulfate ferreux et alginate de sodium',
    texte_patiente: "L'alginate peut diminuer l'absorption du fer lorsque les deux sont pris en même temps.",
    texte_pro: "Diminution possible de l'absorption du fer en cas de prise simultanée.",
    source: 'Thésaurus des interactions médicamenteuses (ANSM)',
    niveau_preuve: "Précaution d'emploi",
    mise_a_jour: `Consulté le ${jm('2026-11-20')} ${D('2026-11-20').slice(0, 4)}`,
    proposition: "Espacer les prises d'au moins 2 h.",
    conclusion: "Prendre le fer au moins 2 h avant l'alginate.",
    statut: 'validee', valide_par: IDS.uPharmacien, valide_le: H('2026-11-20', '11:00'),
  });

  // ───── Alertes de surveillance (espace sage-femme) ─────
  const alerte = (titre: string, texte: string, origine: string, categorie: CategoriePartage, icone: string, patiente: string = IDS.lea) =>
    inserer('alertes', { patiente_id: patiente, titre, texte, origine, categorie, icone, cree_le: H('2026-11-25', '07:00') });
  alerte("Glycémies après le déjeuner au-dessus de l'objectif", `3 mesures sur 6 jours > 1,20 g/L (1,26 · 1,31 · 1,24). Objectif fixé par Dr [Nom] le ${dm('2026-11-19')}.`, 'IA de suivi', 'glycemies', 'goutte');
  alerte('Hémoglobine à 10,2 g/dL', `NFS du ${dm('2026-11-16')}. Résultat signalé par le laboratoire comme nécessitant une communication.`, 'Signalé par le biologiste', 'analyses', 'flacon');
  alerte('ECBU positif à E. coli · amoxicilline prescrite', `ECBU du ${dm('2026-11-24')} transmis par le laboratoire. Amoxicilline 1 g × 3 / jour prescrite le ${dm('2026-11-25')}, utilisable pendant la grossesse (CRAT). Analyse du pharmacien en cours ; ECBU de contrôle à prévoir.`, 'IA pharmaceutique', 'traitements', 'gelule');
  alerte('Sérologie toxoplasmose de novembre non retrouvée'.replace('novembre', moisLong(D('2026-11-25'))), `Patiente non immunisée (bilan initial). Aucun résultat de ${moisLong(D('2026-11-25'))} dans le dossier.`, "IA d'organisation", 'planning', 'calendrier');
  alerte('Tension artérielle à recontrôler', 'Dernière mesure 135/85 lors de la consultation. À recontrôler à la prochaine visite.', "IA d'organisation", 'comptes_rendus', 'calendrier', IDS.ines);

  // ───── Biologie (espace biologiste) ─────
  const presc = (analyse: string, le: string, statut: string, transmis?: string) =>
    inserer('prescriptions_analyses', { patiente_id: IDS.lea, analyse, prescripteur: 'Sage-femme [Nom]', prescrite_le: D(le), statut, transmis_le: transmis ? D(transmis) : null });
  const pToxo = presc('Sérologie toxoplasmose (mensuelle)', '2026-07-27', 'resultat_valide');
  const pRai = presc('RAI avant injection anti-D', '2026-11-25', 'resultat_valide');
  presc('NFS de contrôle', '2026-11-25', 'en_cours');
  presc('ECBU', '2026-11-23', 'transmis', '2026-11-24');
  presc('NFS', '2026-11-10', 'transmis', '2026-11-16');
  presc('HGPO 75 g', '2026-11-10', 'transmis', '2026-11-16');
  inserer('resultats', { patiente_id: IDS.lea, prescription_id: pToxo, libelle: 'Sérologie toxoplasmose', date: D('2026-11-25'), valeur: 'IgG négatives, IgM négatives' });
  inserer('resultats', { patiente_id: IDS.lea, prescription_id: pRai, libelle: 'RAI', date: D('2026-11-25'), valeur: 'Recherche négative' });
  inserer('signalements', {
    patiente_id: IDS.lea, titre: `Hémoglobine 10,2 g/dL · NFS du ${dm('2026-11-16')}`,
    texte: `Résultat nécessitant une communication. Lu par la sage-femme le ${dm('2026-11-16')} à 17 h 20.`,
    statut: 'communique', auteur_id: IDS.uBiologiste, cree_le: H('2026-11-16', '17:05'),
  });

  // ───── Coordination entre professionnels ─────
  inserer('messages_coordination', { patiente_id: IDS.lea, auteur_id: IDS.uPharmacien, auteur_libelle: 'Pharmacie [Nom]', texte: "Amoxicilline délivrée pour l'ECBU positif. Souche sensible selon l'antibiogramme ; durée du traitement et ECBU de contrôle rappelés à la patiente.", cree_le: H('2026-11-25', '09:40') });
  inserer('messages_coordination', { patiente_id: IDS.lea, auteur_id: IDS.uBiologiste, auteur_libelle: 'Laboratoire [Nom]', texte: 'Hb 10,2 g/dL sur la NFS de ce jour, résultat transmis pour information.', cree_le: H('2026-11-16', '17:05') });
}

const MOIS_LONG = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_COURT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export function moisLong(iso: string): string {
  return MOIS_LONG[Number(iso.slice(5, 7)) - 1];
}
export function moisCourt(iso: string): string {
  return MOIS_COURT[Number(iso.slice(5, 7)) - 1];
}
/** « Début janvier 2027 », « Mi-janvier 2027 », « Fin janvier 2027 » selon le jour du mois. */
export function periodeMois(iso: string): string {
  const jour = Number(iso.slice(8, 10));
  const prefixe = jour <= 10 ? 'Début ' : jour <= 20 ? 'Mi-' : 'Fin ';
  return `${prefixe}${moisLong(iso)} ${iso.slice(0, 4)}`;
}
export function capitaliser(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
