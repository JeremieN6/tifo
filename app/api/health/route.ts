import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { getStripeClient } from '@/lib/stripe';
import { IMAGE_MODEL } from '@/lib/image-model';

// Contrôle de santé gratuit et léger : aucune génération d'image, aucun token facturé.
// - Public (sans secret) : { status } et un code 200 ou 503, rien d'autre.
// - Avec "Authorization: Bearer <CRON_SECRET>" : le détail de chaque contrôle.
//
// Pensé pour être appelé souvent par un outil de surveillance sans peser sur le serveur :
// - chaque contrôle externe est mis en cache selon son propre délai ;
// - la base n'est interrogée qu'au plus toutes les 3 h, pour ne pas empêcher Neon de se
//   mettre en veille (une requête toutes les 10 min le garderait allumé en permanence) ;
// - deux appels simultanés partagent une seule exécution ;
// - un contrôle en échec est revérifié plus vite (2 min) pour constater le retour à la normale.

export const dynamic = 'force-dynamic';

interface CheckResult {
  name: string;
  ok: boolean;
  ms: number;
  detail?: string;
  checkedAt?: string;
}

const TIMEOUT_MS = 8000;
const FAILED_RECHECK_MS = 2 * 60 * 1000;
const TTL_MS = {
  database: 3 * 60 * 60 * 1000,
  openai_image_model: 60 * 60 * 1000,
  stripe: 60 * 60 * 1000,
} as const;

const cache = new Map<string, { at: number; result: CheckResult }>();
const inFlight = new Map<string, Promise<CheckResult>>();

async function timed(name: string, fn: () => Promise<string | void>): Promise<CheckResult> {
  const start = Date.now();
  try {
    const detail = await Promise.race([
      fn(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('délai dépassé')), TIMEOUT_MS)),
    ]);
    return { name, ok: true, ms: Date.now() - start, detail: detail || undefined };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'erreur inconnue';
    return { name, ok: false, ms: Date.now() - start, detail: message.slice(0, 200) };
  }
}

async function cached(name: keyof typeof TTL_MS, fn: () => Promise<string | void>): Promise<CheckResult> {
  const hit = cache.get(name);
  if (hit) {
    const ttl = hit.result.ok ? TTL_MS[name] : FAILED_RECHECK_MS;
    if (Date.now() - hit.at < ttl) return hit.result;
  }

  const running = inFlight.get(name);
  if (running) return running;

  const promise = timed(name, fn)
    .then((result) => {
      const stamped = { ...result, checkedAt: new Date().toISOString() };
      cache.set(name, { at: Date.now(), result: stamped });
      return stamped;
    })
    .finally(() => {
      inFlight.delete(name);
    });
  inFlight.set(name, promise);
  return promise;
}

// Gratuit et instantané : à chaque appel, aucune mise en cache nécessaire.
function checkConfig(): CheckResult {
  const required: Array<[string, boolean]> = [
    ['DATABASE_URL', Boolean(process.env.DATABASE_URL)],
    ['NEXTAUTH_SECRET', Boolean(process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET)],
    ['OPENAI_API_KEY', Boolean(process.env.OPENAI_API_KEY ?? process.env.NANO_USER_OPENAI_API_KEY)],
    ['STRIPE_SECRET_KEY', Boolean(process.env.STRIPE_SECRET_KEY)],
    ['STRIPE_WEBHOOK_SECRET', Boolean(process.env.STRIPE_WEBHOOK_SECRET)],
    ['RESEND_API_KEY ou SMTP_HOST', Boolean(process.env.RESEND_API_KEY || process.env.SMTP_HOST)],
  ];
  const missing = required.filter(([, present]) => !present).map(([key]) => key);
  return {
    name: 'config',
    ok: missing.length === 0,
    ms: 0,
    detail: missing.length ? `variables absentes : ${missing.join(', ')}` : undefined,
  };
}

async function probeImageModel(): Promise<string> {
  // Sonde du modèle d'image sans rien générer : une requête de génération avec une taille
  // volontairement invalide est rejetée (400) avant toute génération, donc jamais facturée.
  // OpenAI vérifie le modèle avant la taille : un modèle retiré répond "does not exist"
  // (cas du 2026-10-28), alors qu'un modèle valide répond "Invalid size". La simple lecture
  // du modèle (GET /v1/models) n'est PAS fiable : elle répondait encore "ok" pour un modèle retiré.
  const apiKey = process.env.OPENAI_API_KEY ?? process.env.NANO_USER_OPENAI_API_KEY;
  if (!apiKey) throw new Error('clé OpenAI absente');
  const response = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: IMAGE_MODEL, prompt: 'health check', size: 'invalid-size' }),
    cache: 'no-store',
  });

  // Si OpenAI acceptait un jour cette requête, on le signale plutôt que de l'ignorer.
  if (response.ok) throw new Error('la sonde a été acceptée par OpenAI (taille invalide non rejetée)');

  let message = '';
  try {
    const payload = (await response.json()) as { error?: { message?: string } };
    message = payload.error?.message ?? '';
  } catch {
    // corps non JSON : on se base sur le code HTTP
  }

  if (response.status === 401) throw new Error('clé OpenAI refusée');
  if (response.status === 429) throw new Error(`OpenAI limite ou crédit : ${message.slice(0, 120)}`);
  if (response.status >= 500) throw new Error(`OpenAI a répondu ${response.status}`);
  if (/does not exist|not found|deprecated|retired|no longer/i.test(message)) {
    throw new Error(`modèle ${IMAGE_MODEL} indisponible : ${message.slice(0, 120)}`);
  }
  return IMAGE_MODEL;
}

async function runChecks(): Promise<CheckResult[]> {
  const results = await Promise.all([
    cached('database', async () => {
      await pool.query('SELECT 1');
    }),
    cached('openai_image_model', probeImageModel),
    // Lecture du solde Stripe : gratuite, vérifie que la clé fonctionne.
    cached('stripe', async () => {
      await getStripeClient().balance.retrieve();
    }),
  ]);
  return [checkConfig(), ...results];
}

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return req.headers.get('authorization') === `Bearer ${secret}`;
}

export async function GET(req: NextRequest) {
  const results = await runChecks();
  const healthy = results.every((result) => result.ok);
  const status = healthy ? 200 : 503;
  const headers = { 'Cache-Control': 'no-store' };

  if (!isAuthorized(req)) {
    return NextResponse.json({ status: healthy ? 'ok' : 'degraded' }, { status, headers });
  }

  return NextResponse.json({ status: healthy ? 'ok' : 'degraded', checks: results }, { status, headers });
}
