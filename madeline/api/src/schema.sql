-- Schéma Madeline (SQLite en développement ; écrit en SQL standard pour passer à PostgreSQL).
-- Conventions : identifiants TEXT (UUID), dates « AAAA-MM-JJ », horodatages ISO 8601,
-- booléens INTEGER 0/1, listes et objets en JSON (TEXT).
-- ⚠️ Données de santé : hébergement certifié HDS obligatoire avant toute mise en production.

PRAGMA foreign_keys = ON;

-- ───────────── Comptes, patientes, maternités ─────────────

CREATE TABLE maternites (
  id TEXT PRIMARY KEY,
  nom TEXT NOT NULL,
  numero_information TEXT NOT NULL,   -- géré depuis l'espace sage-femme
  numero_urgence TEXT NOT NULL DEFAULT '15',
  message_alerte TEXT NOT NULL,
  modifie_par TEXT,
  modifie_le TEXT
);

CREATE TABLE patientes (
  id TEXT PRIMARY KEY,
  prenom TEXT NOT NULL,
  nom TEXT NOT NULL,
  date_naissance TEXT,
  dpa TEXT NOT NULL,                  -- date prévue d'accouchement
  maternite_id TEXT REFERENCES maternites(id),
  groupe_sanguin TEXT,                -- ex. 'O'
  rhesus TEXT,                        -- 'positif' | 'negatif'
  toxo_immunisee INTEGER,             -- 0/1, NULL si inconnu
  diabete_gestationnel_depuis TEXT,   -- date, NULL si pas de diabète
  partage_glycemies INTEGER NOT NULL DEFAULT 1, -- la patiente partage ses glycémies avec l'équipe
  preferences_notifications TEXT NOT NULL DEFAULT '{"consultations":true,"echographies":true,"biologie":true,"vaccinations":true}'
);

CREATE TABLE utilisateurs (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  mot_de_passe TEXT NOT NULL,         -- scrypt « sel:hash »
  role TEXT NOT NULL CHECK (role IN ('patiente','sage_femme','biologiste','pharmacien')),
  prenom TEXT NOT NULL,
  nom TEXT NOT NULL,
  structure TEXT,                     -- cabinet, laboratoire, pharmacie
  patiente_id TEXT REFERENCES patientes(id) -- renseigné pour le rôle patiente
);

-- ───────────── Partage par QR code et traçabilité (RGPD) ─────────────

CREATE TABLE acces (
  id TEXT PRIMARY KEY,
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  code TEXT NOT NULL UNIQUE,          -- ex. MDL-K7P-4QX, encodé dans le QR code
  type_pro TEXT NOT NULL CHECK (type_pro IN ('sage_femme','biologiste','pharmacien')),
  categories TEXT NOT NULL,           -- JSON : liste de CategoriePartage
  cree_le TEXT NOT NULL,
  expire_le TEXT NOT NULL,            -- 24 h après la création
  pro_id TEXT REFERENCES utilisateurs(id), -- professionnel ayant scanné le code
  utilise_le TEXT,
  revoque INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE journal_acces (
  id TEXT PRIMARY KEY,
  acces_id TEXT REFERENCES acces(id),
  pro_id TEXT NOT NULL REFERENCES utilisateurs(id),
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  ressource TEXT NOT NULL,            -- ex. 'GET /pro/patientes/:id/glycemies'
  le TEXT NOT NULL
);

-- ───────────── Contenus produits par l'IA (toujours étiquetés et sourcés) ─────────────

CREATE TABLE suggestions_ia (
  id TEXT PRIMARY KEY,
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  fonction TEXT NOT NULL CHECK (fonction IN ('organisation','documentaire','suivi','pharmaceutique','coordination','conversationnelle')),
  ecran TEXT NOT NULL,                -- 'accueil' | 'planning' | …
  titre TEXT NOT NULL,
  explication TEXT NOT NULL,
  source TEXT NOT NULL,
  libelle_action TEXT,                -- ex. 'Ajouter à mon agenda'
  libelle_resultat TEXT,              -- ex. 'Ajouté à votre agenda personnel'
  statut TEXT NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente','acceptee','ignoree')),
  cree_le TEXT NOT NULL,
  traite_le TEXT
);

-- Alerte de surveillance : point à vérifier par un professionnel, jamais un diagnostic.
CREATE TABLE alertes (
  id TEXT PRIMARY KEY,
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  titre TEXT NOT NULL,
  texte TEXT NOT NULL,
  origine TEXT NOT NULL,              -- 'IA de suivi' | 'Signalé par le biologiste' | 'IA pharmaceutique' | 'IA d''organisation'
  categorie TEXT NOT NULL,            -- CategoriePartage concernée
  icone TEXT NOT NULL DEFAULT 'calendrier', -- 'goutte' | 'flacon' | 'gelule' | 'calendrier'
  statut TEXT NOT NULL DEFAULT 'a_verifier' CHECK (statut IN ('a_verifier','verifiee')),
  verifie_par TEXT REFERENCES utilisateurs(id),
  verifie_le TEXT,
  cree_le TEXT NOT NULL
);

CREATE TABLE syntheses (
  id TEXT PRIMARY KEY,
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  type TEXT NOT NULL CHECK (type IN ('dossier','glycemies','consultation')),
  contenu TEXT NOT NULL,              -- JSON (blocs { titre, texte, source })
  generee_par TEXT NOT NULL DEFAULT 'ia',
  statut TEXT NOT NULL DEFAULT 'brouillon' CHECK (statut IN ('brouillon','validee','envoyee')),
  valide_par TEXT REFERENCES utilisateurs(id),
  valide_le TEXT,
  cree_le TEXT NOT NULL
);

-- ───────────── Module 1 : planning ─────────────

CREATE TABLE etapes (
  id TEXT PRIMARY KEY,
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  titre TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('consultation','echographie','biologie','vaccination')),
  trimestre INTEGER NOT NULL CHECK (trimestre IN (1,2,3)),
  date TEXT,                          -- date précise si connue
  heure TEXT,                         -- 'HH:MM'
  date_fin TEXT,                      -- fin de fenêtre (ex. échographie à planifier)
  libelle_quand TEXT,                 -- libellé libre si pas de date (ex. '8e mois', 'Entre 34 et 38 SA')
  professionnel TEXT,                 -- ex. 'Sage-femme'
  statut TEXT NOT NULL CHECK (statut IN ('realise','confirme','prescrit','a_planifier','semble_manquer','a_aborder')),
  prescrit INTEGER NOT NULL DEFAULT 0, -- élément du calendrier prescrit : l'IA ne le modifie jamais
  reservable INTEGER NOT NULL DEFAULT 0 -- bouton « Prendre rendez-vous »
);

CREATE TABLE demandes_rdv (
  id TEXT PRIMARY KEY,
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  etape_id TEXT NOT NULL REFERENCES etapes(id),
  creneau TEXT NOT NULL,              -- horodatage proposé
  lieu TEXT NOT NULL,
  statut TEXT NOT NULL DEFAULT 'envoyee' CHECK (statut IN ('envoyee','confirmee','refusee')),
  cree_le TEXT NOT NULL
);

CREATE TABLE questions_consultation (
  id TEXT PRIMARY KEY,
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  texte TEXT NOT NULL,
  etape_id TEXT REFERENCES etapes(id),
  cree_le TEXT NOT NULL
);

-- ───────────── Module 2 : dossier médical ─────────────

CREATE TABLE documents (
  id TEXT PRIMARY KEY,
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  titre TEXT NOT NULL,
  categorie TEXT NOT NULL CHECK (categorie IN ('comptes_rendus','analyses','echographies','ordonnances','consultations')),
  date TEXT NOT NULL,
  auteur TEXT NOT NULL,               -- ex. 'Laboratoire [Nom]'
  resume TEXT NOT NULL,               -- information clé affichée dans la liste
  infos TEXT NOT NULL DEFAULT '[]',   -- JSON [[clé, valeur], …] extraites par l'IA documentaire
  classe_par_ia INTEGER NOT NULL DEFAULT 1,
  categorie_corrigee INTEGER NOT NULL DEFAULT 0,
  fichier TEXT,                       -- chemin du document original (fait foi)
  signale INTEGER NOT NULL DEFAULT 0  -- signalé par le laboratoire
);

-- ───────────── Module 3 : bébé (mesures validées uniquement) ─────────────

CREATE TABLE images_echo (
  id TEXT PRIMARY KEY,
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  document_id TEXT REFERENCES documents(id),
  libelle TEXT NOT NULL,              -- ex. 'Écho T2'
  date TEXT NOT NULL,
  terme TEXT NOT NULL,                -- ex. '22 SA + 3 j'
  fichier TEXT                        -- image transmise par le cabinet
);

CREATE TABLE mesures_foetales (
  id TEXT PRIMARY KEY,
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  document_id TEXT NOT NULL REFERENCES documents(id), -- compte rendu source
  date TEXT NOT NULL,
  sa_semaines INTEGER NOT NULL,
  sa_jours INTEGER NOT NULL,
  pc REAL, pa REAL, lf REAL, lcc REAL, -- mm
  epf REAL,                           -- g
  validee INTEGER NOT NULL DEFAULT 1  -- seules les mesures validées sont affichées
);

-- ───────────── Module 4 : diabète gestationnel ─────────────

CREATE TABLE objectifs_glycemiques (
  patiente_id TEXT PRIMARY KEY REFERENCES patientes(id),
  a_jeun_max REAL NOT NULL,           -- g/L
  apres_repas_max REAL NOT NULL,      -- g/L, 2 h après repas
  fixe_par TEXT NOT NULL,             -- ex. 'Dr [Nom]' (modifiable uniquement par l'équipe)
  fixe_le TEXT NOT NULL
);

CREATE TABLE glycemies (
  id TEXT PRIMARY KEY,
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  date TEXT NOT NULL,
  heure TEXT NOT NULL,
  moment TEXT NOT NULL CHECK (moment IN ('a_jeun','apres_petit_dejeuner','apres_dejeuner','apres_diner')),
  valeur REAL NOT NULL                -- g/L
);

-- ───────────── Module 5 : médicaments ─────────────

CREATE TABLE traitements (
  id TEXT PRIMARY KEY,
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  nom TEXT NOT NULL,
  posologie TEXT NOT NULL,            -- version patiente
  posologie_pro TEXT,                 -- version professionnelle
  origine TEXT NOT NULL CHECK (origine IN ('prescrit','conseil_officinal','automedication')),
  debut TEXT,                         -- date
  libelle_debut TEXT,                 -- si date imprécise (ex. 'Octobre')
  fin TEXT,
  actif INTEGER NOT NULL DEFAULT 1,
  horaires TEXT NOT NULL DEFAULT '[]',-- JSON [{ heure, detail }] pour les rappels de prise
  info_grossesse TEXT,                -- issu du CRAT
  info_allaitement TEXT,
  historique TEXT                     -- texte pour l'historique (ex. 'arrêté à 12 SA')
);

CREATE TABLE prises (
  id TEXT PRIMARY KEY,
  traitement_id TEXT NOT NULL REFERENCES traitements(id),
  date TEXT NOT NULL,
  heure TEXT NOT NULL,
  faite_le TEXT NOT NULL,
  UNIQUE (traitement_id, date, heure)
);

CREATE TABLE verifications_pharma (
  id TEXT PRIMARY KEY,
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  type TEXT NOT NULL,                 -- 'Selon le terme' | 'Interaction' | 'Résultat d''analyse'
  titre TEXT NOT NULL,
  texte_patiente TEXT NOT NULL,
  texte_pro TEXT NOT NULL,
  source TEXT NOT NULL,
  niveau_preuve TEXT NOT NULL,
  mise_a_jour TEXT NOT NULL,          -- ex. 'Consulté le 20 nov. 2026'
  proposition TEXT,                   -- proposition de l'IA au pharmacien
  conclusion TEXT,                    -- conclusion validée par le pharmacien
  statut TEXT NOT NULL DEFAULT 'a_verifier' CHECK (statut IN ('a_verifier','validee','ecartee')),
  valide_par TEXT REFERENCES utilisateurs(id),
  valide_le TEXT
);

-- ───────────── Module 6 : ressources et assistant ─────────────

CREATE TABLE ressources (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('podcast','article','dietetique','relaxation','demarches')),
  titre TEXT NOT NULL,
  duree TEXT NOT NULL,
  audio INTEGER NOT NULL DEFAULT 0,   -- lisible dans le lecteur
  ordre INTEGER NOT NULL
);

CREATE TABLE messages_assistant (
  id TEXT PRIMARY KEY,
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  auteur TEXT NOT NULL CHECK (auteur IN ('patiente','assistant')),
  texte TEXT NOT NULL,
  sources TEXT NOT NULL DEFAULT '[]', -- JSON
  orientation TEXT,
  urgent INTEGER NOT NULL DEFAULT 0,
  cree_le TEXT NOT NULL
);

-- ───────────── Espaces professionnels ─────────────

CREATE TABLE prescriptions_analyses (
  id TEXT PRIMARY KEY,
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  analyse TEXT NOT NULL,
  prescripteur TEXT NOT NULL,
  prescrite_le TEXT NOT NULL,
  statut TEXT NOT NULL CHECK (statut IN ('en_cours','resultat_valide','transmis')),
  transmis_le TEXT
);

CREATE TABLE resultats (
  id TEXT PRIMARY KEY,
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  prescription_id TEXT REFERENCES prescriptions_analyses(id),
  libelle TEXT NOT NULL,              -- ex. 'Sérologie toxoplasmose'
  date TEXT NOT NULL,
  valeur TEXT NOT NULL,               -- ex. 'IgG négatives, IgM négatives'
  statut TEXT NOT NULL DEFAULT 'valide' CHECK (statut IN ('valide','transmis')),
  destinataires TEXT,                 -- JSON
  transmis_le TEXT
);

CREATE TABLE signalements (
  id TEXT PRIMARY KEY,
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  titre TEXT NOT NULL,
  texte TEXT NOT NULL,
  statut TEXT NOT NULL CHECK (statut IN ('en_attente','communique')),
  auteur_id TEXT REFERENCES utilisateurs(id),
  cree_le TEXT NOT NULL
);

-- Messagerie de coordination entre professionnels autour d'une patiente.
CREATE TABLE messages_coordination (
  id TEXT PRIMARY KEY,
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  auteur_id TEXT REFERENCES utilisateurs(id),
  auteur_libelle TEXT NOT NULL,       -- ex. 'Pharmacie [Nom]'
  texte TEXT NOT NULL,
  cree_le TEXT NOT NULL
);

-- Tâches du jour cochées par la patiente (rappels de glycémie ; les prises sont dans « prises »).
CREATE TABLE taches_faites (
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  date TEXT NOT NULL,
  cle TEXT NOT NULL,                  -- ex. 'glycemie:apres_dejeuner'
  PRIMARY KEY (patiente_id, date, cle)
);
