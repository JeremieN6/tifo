// Limite de creation de comptes par adresse IP (chaque compte offre des generations payantes).
// Compteur en memoire : suffisant pour un seul processus PM2, remis a zero a chaque redemarrage.

import { isIP } from 'node:net';

export const SIGNUP_LIMIT = 5;
export const SIGNUP_WINDOW_MS = 24 * 60 * 60 * 1000;

const created = new Map<string, number[]>();

/**
 * Cle de comptage du visiteur derriere nginx, ou null si l'adresse est inconnue.
 * X-Real-IP est ecrit par nginx ; a defaut, seul le DERNIER element de X-Forwarded-For
 * est ajoute par nginx (les precedents sont fournis par le visiteur, donc falsifiables).
 */
export function clientIpKey(headers: Headers): string | null {
  let ip = (headers.get('x-real-ip') ?? headers.get('x-forwarded-for')?.split(',').pop() ?? '').trim().toLowerCase();
  if (ip.startsWith('::ffff:') && isIP(ip.slice(7)) === 4) ip = ip.slice(7);

  const version = isIP(ip);
  // Une adresse locale signifie que nginx ne transmet pas l'IP : la compter bloquerait tout le monde.
  if (version === 0 || ip === '::1' || ip.startsWith('127.')) return null;
  if (version === 4) return ip;

  // IPv6 : un abonne dispose d'un bloc /64 entier, on compte donc le bloc.
  const [head, tail] = ip.split('::');
  const start = head ? head.split(':') : [];
  const end = tail ? tail.split(':') : [];
  const groups = tail === undefined ? start : [...start, ...Array(Math.max(0, 8 - start.length - end.length)).fill('0'), ...end];
  return groups.slice(0, 4).map((group) => parseInt(group, 16).toString(16)).join(':') + '::/64';
}

/**
 * Reserve une place pour un nouveau compte. Retourne null si la limite est atteinte,
 * sinon une fonction qui rend la place (a appeler si la creation echoue).
 * La reservation est immediate : des requetes simultanees ne peuvent pas depasser la limite.
 */
export function reserveSignup(key: string, now = Date.now()): (() => void) | null {
  if (created.size > 1000) {
    created.forEach((times, other) => {
      if (times.every((time) => now - time >= SIGNUP_WINDOW_MS)) created.delete(other);
    });
  }

  const recent = (created.get(key) ?? []).filter((time) => now - time < SIGNUP_WINDOW_MS);
  if (recent.length >= SIGNUP_LIMIT) return null;

  created.set(key, [...recent, now]);
  return () => {
    const times = created.get(key);
    const index = times?.indexOf(now) ?? -1;
    if (times && index >= 0) times.splice(index, 1);
  };
}
