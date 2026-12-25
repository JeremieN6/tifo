// Lancer avec : npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clientIpKey, reserveSignup, SIGNUP_LIMIT, SIGNUP_WINDOW_MS } from '../lib/signup-limit.ts';

const key = (headers) => clientIpKey(new Headers(headers));

test('la limite bloque, puis se libere apres la fenetre', () => {
  for (let i = 0; i < SIGNUP_LIMIT; i++) assert.ok(reserveSignup('a', 1000 + i));
  assert.equal(reserveSignup('a', 2000), null);
  assert.ok(reserveSignup('b', 2000), 'une autre adresse reste libre');
  assert.ok(reserveSignup('a', 1000 + SIGNUP_WINDOW_MS));
});

test('une creation ratee rend sa place', () => {
  for (let i = 0; i < SIGNUP_LIMIT - 1; i++) reserveSignup('c', 1);
  reserveSignup('c', 2)();
  assert.ok(reserveSignup('c', 3));
  assert.equal(reserveSignup('c', 4), null);
});

test('adresse : X-Real-IP, sinon dernier element de X-Forwarded-For', () => {
  assert.equal(key({ 'x-real-ip': '203.0.113.7', 'x-forwarded-for': '198.51.100.1' }), '203.0.113.7');
  assert.equal(key({ 'x-forwarded-for': '1.2.3.4, 203.0.113.7' }), '203.0.113.7');
  assert.equal(key({ 'x-forwarded-for': '::ffff:203.0.113.7' }), '203.0.113.7');
});

test('IPv6 : meme bloc /64, meme compteur', () => {
  assert.equal(key({ 'x-real-ip': '2001:db8:1:2::1' }), key({ 'x-real-ip': '2001:0DB8:0001:0002:ffff:ffff:ffff:ffff' }));
  assert.notEqual(key({ 'x-real-ip': '2001:db8:1:2::1' }), key({ 'x-real-ip': '2001:db8:1:3::1' }));
});

test('adresse inconnue, locale ou invalide : pas de compteur commun', () => {
  for (const headers of [{}, { 'x-forwarded-for': '127.0.0.1' }, { 'x-forwarded-for': '::1' }, { 'x-real-ip': 'abc' }]) {
    assert.equal(key(headers), null, JSON.stringify(headers));
  }
});
