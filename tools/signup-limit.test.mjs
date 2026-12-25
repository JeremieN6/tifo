// Lancer avec : npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clientIpKeys, reserveSignup, SIGNUP_LIMIT, SIGNUP_WINDOW_MS } from '../lib/signup-limit.ts';

const keys = (headers) => clientIpKeys(new Headers(headers));

test('la limite bloque, puis se libere apres la fenetre', () => {
  for (let i = 0; i < SIGNUP_LIMIT; i++) assert.ok(reserveSignup(['a'], 1000 + i));
  assert.equal(reserveSignup(['a'], 2000), null);
  assert.ok(reserveSignup(['b'], 2000), 'une autre adresse reste libre');
  assert.ok(reserveSignup(['a'], 1000 + SIGNUP_WINDOW_MS));
});

test('une creation ratee rend sa place', () => {
  for (let i = 0; i < SIGNUP_LIMIT - 1; i++) reserveSignup(['c'], 1);
  reserveSignup(['c'], 2)();
  assert.ok(reserveSignup(['c'], 3));
  assert.equal(reserveSignup(['c'], 4), null);
});

test('adresses : X-Real-IP et dernier element de X-Forwarded-For', () => {
  assert.deepEqual(keys({ 'x-real-ip': '203.0.113.7', 'x-forwarded-for': '1.2.3.4, 203.0.113.7' }), ['203.0.113.7']);
  assert.deepEqual(keys({ 'x-forwarded-for': '::ffff:203.0.113.7' }), ['203.0.113.7']);
});

test('inventer un des deux en-tetes ne contourne pas la limite', () => {
  // nginx n'ecrit que X-Forwarded-For : le visiteur change X-Real-IP a chaque essai.
  const spoofReal = (i) => keys({ 'x-real-ip': `10.0.0.${i}`, 'x-forwarded-for': '203.0.113.20' });
  // nginx n'ecrit que X-Real-IP : le visiteur change X-Forwarded-For.
  const spoofForwarded = (i) => keys({ 'x-real-ip': '203.0.113.21', 'x-forwarded-for': `10.0.1.${i}` });

  for (const spoof of [spoofReal, spoofForwarded]) {
    for (let i = 0; i < SIGNUP_LIMIT; i++) assert.ok(reserveSignup(spoof(i), 1));
    assert.equal(reserveSignup(spoof(99), 1), null);
  }
});

test('IPv6 : meme bloc /64, meme compteur', () => {
  assert.deepEqual(keys({ 'x-real-ip': '2001:db8:1:2::1' }), keys({ 'x-real-ip': '2001:0DB8:0001:0002:ffff:ffff:ffff:ffff' }));
  assert.notDeepEqual(keys({ 'x-real-ip': '2001:db8:1:2::1' }), keys({ 'x-real-ip': '2001:db8:1:3::1' }));
});

test('adresse inconnue, locale ou invalide : pas de compteur commun', () => {
  for (const headers of [{}, { 'x-forwarded-for': '127.0.0.1' }, { 'x-forwarded-for': '::1' }, { 'x-real-ip': 'abc' }]) {
    assert.deepEqual(keys(headers), [], JSON.stringify(headers));
  }
});
