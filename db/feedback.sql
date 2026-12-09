-- Questionnaire "avis" envoye par e-mail (etape 2 de tasks/strategie-acquisition.md).
-- Une invitation = un lien personnel /avis/<jeton>, sans connexion, a usage unique, valable 30 jours.
-- Le jeton n'est jamais stocke en clair : seul son SHA-256 l'est (comme password_reset_tokens).
CREATE TABLE IF NOT EXISTS feedback_invites (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(64) UNIQUE NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  used_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Une seule invitation par compte : on ne sollicite qu'une fois.
CREATE UNIQUE INDEX IF NOT EXISTS feedback_invites_one_per_user ON feedback_invites (user_id);

-- Reponses (toutes facultatives) ; ON DELETE CASCADE : supprimer un compte supprime ses reponses.
CREATE TABLE IF NOT EXISTS feedback_responses (
  id SERIAL PRIMARY KEY,
  invite_id INTEGER UNIQUE NOT NULL REFERENCES feedback_invites(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  answers JSONB NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);
