// Lancer avec : npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { passwordError, validateSignup } from '../lib/validation.ts';

const valid = { name: 'AS Les Tilleuls', email: 'coach@club.fr', password: 'motdepasse1' };

test('compte valide : accepte, email normalise, mot de passe intact', () => {
  const result = validateSignup({ name: '  AS Les Tilleuls ', email: ' Coach@Club.FR ', password: ' secret 123 ' });
  assert.deepEqual(result, { error: null, email: 'coach@club.fr', password: ' secret 123 ', name: 'AS Les Tilleuls' });
});

test('nom facultatif : absent ou champ vide accepte', () => {
  assert.equal(validateSignup({ ...valid, name: '' }).error, null);
  assert.equal(validateSignup({ ...valid, name: undefined }).error, null);
});

test('nom refuse : espaces, invisibles, trop long, mauvais type', () => {
  for (const name of ['   ', '\u200B\u200B', 'a'.repeat(81), 42, ['x']]) {
    assert.ok(validateSignup({ ...valid, name }).error, JSON.stringify(name));
  }
});

test('email refuse : a＠b et autres formats sans domaine a point', () => {
  for (const email of ['a＠b', 'a@b', 'a@b.', 'a@.fr', 'a b@club.fr', 'a@@club.fr', '   ', ['a@club.fr'], 42]) {
    assert.ok(validateSignup({ ...valid, email }).error, JSON.stringify(email));
  }
});

test('mot de passe refuse : 8 espaces, trop court, mauvais type', () => {
  for (const password of ['        ', '\t\t\t\t\t\t\t\t', '1234567', 123456789, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']]) {
    assert.ok(passwordError(password), JSON.stringify(password));
    assert.ok(validateSignup({ ...valid, password }).error, JSON.stringify(password));
  }
});

test('corps de requete absent : refuse sans planter', () => {
  assert.ok(validateSignup(null).error);
});
