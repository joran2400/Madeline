-- Module 4 : rendez-vous et examens du suivi du diabète gestationnel
-- (consultation diététique, diabétologie). Hors calendrier prénatal de la table `etapes`.
CREATE TABLE diabete_rendez_vous (
  id TEXT PRIMARY KEY,
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  titre TEXT NOT NULL,
  date TEXT NOT NULL,
  heure TEXT,                         -- 'HH:MM'
  statut TEXT NOT NULL DEFAULT 'confirme' CHECK (statut IN ('confirme','a_planifier'))
);
