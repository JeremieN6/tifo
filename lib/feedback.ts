import crypto from 'crypto';
import pool from './db';

export const FEEDBACK_VALID_DAYS = 30;
export const FEEDBACK_CHANNELS = ['chatgpt', 'google', 'instagram', 'proche', 'autre'] as const;
export type FeedbackChannel = (typeof FEEDBACK_CHANNELS)[number];

// Canaux pour lesquels on pose la question "qu'avez-vous demande / tape ?".
export const FEEDBACK_CHANNELS_WITH_QUERY: FeedbackChannel[] = ['chatgpt', 'google', 'instagram', 'proche'];

const TOKEN_PATTERN = /^[a-f0-9]{64}$/;

export type FeedbackAnswers = {
  channel: FeedbackChannel | null;
  channelOther: string | null;
  searchQuery: string | null;
  previousTool: string | null;
  usage: string | null;
  mainBenefit: string | null;
  upgradeReason: string | null;
  blockers: string | null;
};

const TEXT_FIELDS = ['searchQuery', 'previousTool', 'usage', 'mainBenefit', 'upgradeReason', 'blockers'] as const;

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  // retire les caracteres de controle, garde les retours a la ligne
  const cleaned = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
  return cleaned || null;
}

// Les reponses viennent du navigateur : on ne garde que des formes attendues et courtes.
// Retourne null si aucune question n'a ete remplie.
export function parseFeedbackAnswers(raw: unknown): FeedbackAnswers | null {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;

  const channel = FEEDBACK_CHANNELS.includes(obj.channel as FeedbackChannel)
    ? (obj.channel as FeedbackChannel)
    : null;

  const answers: FeedbackAnswers = {
    channel,
    channelOther: channel === 'autre' ? cleanText(obj.channelOther, 200) : null,
    searchQuery: null,
    previousTool: null,
    usage: null,
    mainBenefit: null,
    upgradeReason: null,
    blockers: null,
  };

  for (const field of TEXT_FIELDS) {
    answers[field] = cleanText(obj[field], 1000);
  }

  // La question "qu'avez-vous demande ?" depend du canal : sans canal adapte, on l'ignore.
  if (!channel || !FEEDBACK_CHANNELS_WITH_QUERY.includes(channel)) {
    answers.searchQuery = null;
  }

  const hasContent = Boolean(answers.channel) || TEXT_FIELDS.some((field) => answers[field]);
  return hasContent ? answers : null;
}

export type CreateInviteResult =
  | { status: 'created'; inviteId: number; token: string }
  | { status: 'exists'; createdAt: Date };

// Une seule invitation par compte (index unique) : on ne sollicite qu'une fois.
export async function createFeedbackInvite(userId: string): Promise<CreateInviteResult> {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + FEEDBACK_VALID_DAYS * 24 * 60 * 60 * 1000);

  const inserted = await pool.query(
    `INSERT INTO feedback_invites (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id) DO NOTHING
     RETURNING id`,
    [userId, hashToken(token), expiresAt]
  );

  if (inserted.rows[0]) {
    return { status: 'created', inviteId: inserted.rows[0].id as number, token };
  }

  const existing = await pool.query('SELECT created_at FROM feedback_invites WHERE user_id = $1', [userId]);
  return { status: 'exists', createdAt: existing.rows[0]?.created_at ?? new Date() };
}

// Si l'e-mail n'a pas pu partir, l'invitation est retiree pour pouvoir recommencer.
export async function deleteFeedbackInvite(inviteId: number): Promise<void> {
  await pool.query('DELETE FROM feedback_invites WHERE id = $1 AND used_at IS NULL', [inviteId]);
}

export type FeedbackInviteState =
  | { state: 'invalid' }
  | { state: 'used' }
  | { state: 'expired' }
  | { state: 'open'; firstName: string | null; isPaid: boolean };

// Lecture seule : ouvrir la page ne consomme pas le lien (les outils de messagerie
// peuvent le precharger). Il n'est consomme qu'a l'envoi des reponses.
export async function getFeedbackInviteState(token: string): Promise<FeedbackInviteState> {
  if (!TOKEN_PATTERN.test(token)) return { state: 'invalid' };

  const result = await pool.query(
    `SELECT i.used_at, (i.expires_at > NOW()) AS valid, u.name, a.plan
     FROM feedback_invites i
     JOIN users u ON u.id = i.user_id
     LEFT JOIN user_access a ON a.user_id = i.user_id
     WHERE i.token_hash = $1`,
    [hashToken(token)]
  );
  const row = result.rows[0];
  if (!row) return { state: 'invalid' };
  if (row.used_at) return { state: 'used' };
  if (!row.valid) return { state: 'expired' };

  const name = typeof row.name === 'string' ? row.name.trim().split(/\s+/)[0] : '';
  return {
    state: 'open',
    firstName: name || null,
    isPaid: row.plan === 'pro' || row.plan === 'club',
  };
}

// Une seule instruction SQL : le lien est consomme et la reponse enregistree ensemble,
// ou rien du tout. Retourne l'identifiant du compte, ou null si le lien n'est plus valable.
export async function submitFeedback(token: string, answers: FeedbackAnswers): Promise<string | null> {
  if (!TOKEN_PATTERN.test(token)) return null;

  const result = await pool.query(
    `WITH claimed AS (
       UPDATE feedback_invites
          SET used_at = NOW()
        WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()
        RETURNING id, user_id
     )
     INSERT INTO feedback_responses (invite_id, user_id, answers)
     SELECT id, user_id, $2::jsonb FROM claimed
     RETURNING user_id`,
    [hashToken(token), JSON.stringify(answers)]
  );

  return result.rows[0] ? String(result.rows[0].user_id) : null;
}

export async function listFeedbackForAdmin() {
  const [invites, responses] = await Promise.all([
    pool.query(
      `SELECT i.id, i.created_at, i.expires_at, i.used_at, u.email
       FROM feedback_invites i JOIN users u ON u.id = i.user_id
       ORDER BY i.created_at DESC`
    ),
    pool.query(
      `SELECT r.id, r.created_at, r.answers, u.email, u.name, a.plan
       FROM feedback_responses r
       JOIN users u ON u.id = r.user_id
       LEFT JOIN user_access a ON a.user_id = r.user_id
       ORDER BY r.created_at DESC`
    ),
  ]);
  return { invites: invites.rows, responses: responses.rows };
}
