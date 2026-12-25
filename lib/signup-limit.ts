// Limite de creation de comptes par adresse IP (chaque compte offre des generations payantes).
// Compteur en memoire : suffisant pour un seul processus PM2, remis a zero a chaque redemarrage.

import { isIP } from 'node:net';

export const SIGNUP_LIMIT = 5;
export const SIGNUP_WINDOW_MS = 24 * 60 * 60 * 1000;

const created = new Map<string, number[]>();

function ipKey(value: string | null | undefined): string | null {
  let ip = (value ?? '').trim().toLowerCase();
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
 * Cles de comptage du visiteur derriere nginx (tableau vide si l'adresse est inconnue).
 * Selon sa configuration, nginx ecrit X-Real-IP, ajoute la vraie adresse en DERNIER dans
 * X-Forwarded-For, ou les deux ; l'en-tete qu'il n'ecrit pas vient du visiteur, donc est
 * falsifiable. On compte donc les deux : inventer l'un ne permet pas d'echapper a l'autre.
 */
export function clientIpKeys(headers: Headers): string[] {
  const keys = [ipKey(headers.get('x-real-ip')), ipKey(headers.get('x-forwarded-for')?.split(',').pop())];
  return Array.from(new Set(keys.filter((key): key is string => key !== null)));
}

/**
 * Reserve une place pour un nouveau compte. Retourne null si la limite est atteinte pour
 * l'une des cles, sinon une fonction qui rend la place (a appeler si la creation echoue).
 * La reservation est immediate : des requetes simultanees ne peuvent pas depasser la limite.
 */
export function reserveSignup(keys: string[], now = Date.now()): (() => void) | null {
  if (created.size > 1000) {
    created.forEach((times, other) => {
      if (times.every((time) => now - time >= SIGNUP_WINDOW_MS)) created.delete(other);
    });
  }

  const recent = keys.map((key) => (created.get(key) ?? []).filter((time) => now - time < SIGNUP_WINDOW_MS));
  if (recent.some((times) => times.length >= SIGNUP_LIMIT)) return null;

  keys.forEach((key, i) => created.set(key, [...recent[i], now]));
  return () => {
    keys.forEach((key) => {
      const times = created.get(key);
      const index = times?.indexOf(now) ?? -1;
      if (times && index >= 0) times.splice(index, 1);
    });
  };
}
