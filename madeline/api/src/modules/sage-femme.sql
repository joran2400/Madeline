-- Tables propres au module « sage-femme » (chargées après schema.sql).

-- Équipe de suivi prénatal d'une patiente (puces de la carte « Coordination »).
CREATE TABLE equipe_suivi (
  id TEXT PRIMARY KEY,
  patiente_id TEXT NOT NULL REFERENCES patientes(id),
  libelle TEXT NOT NULL,              -- ex. 'Dr [Nom]'
  role TEXT NOT NULL,                 -- ex. 'diabétologue'
  ordre INTEGER NOT NULL DEFAULT 0
);

-- Numéro d'information du cabinet de la sage-femme (carte « Information et urgence »).
CREATE TABLE numeros_cabinet (
  id TEXT PRIMARY KEY,                -- = identifiant de l'utilisatrice sage-femme
  numero TEXT NOT NULL,
  modifie_le TEXT NOT NULL
);
