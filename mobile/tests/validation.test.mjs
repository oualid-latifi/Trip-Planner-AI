import test from 'node:test';
import assert from 'node:assert/strict';
import { isEmail, parseAmount, validateCustomSplit, validateLogin, validateRegister, validateTripDates } from '../src/utils/validation.js';
import { isAuthRejected } from '../src/utils/authErrors.js';
import { nightsBetween, toIso, fromIso } from '../src/utils/dates.js';
import { cityKeyFor } from '../src/ui/cityKey.js';

test('isEmail accepte les adresses valides et refuse les autres', () => {
  assert.equal(isEmail('nom@exemple.com'), true);
  assert.equal(isEmail('  nom@exemple.com '), true);
  for (const bad of ['', 'nom', 'nom@', 'nom@exemple', 'a b@c.com']) assert.equal(isEmail(bad), false, bad);
});

test('parseAmount lit les virgules et refuse le texte', () => {
  assert.equal(parseAmount('12,5'), 12.5);
  assert.equal(parseAmount('1 250.75'), 1250.75);
  assert.ok(Number.isNaN(parseAmount('abc')));
  assert.ok(Number.isNaN(parseAmount('')));
});

test('répartition personnalisée : somme égale au montant au centime près', () => {
  assert.equal(validateCustomSplit(100, { 1: '60', 2: '40' }).ok, true);
  assert.equal(validateCustomSplit(10, { 1: '3,33', 2: '3,33', 3: '3,34' }).ok, true);   // pas d'erreur d'arrondi flottant
  const short = validateCustomSplit(100, { 1: '60', 2: '30' });
  assert.equal(short.ok, false);
  assert.equal(short.difference, 10);
  assert.match(short.message, /reste 10,00 à répartir/);
  const over = validateCustomSplit(100, { 1: '70', 2: '40' });
  assert.equal(over.ok, false);
  assert.match(over.message, /10,00 en trop/);
});

test('répartition personnalisée : cas invalides', () => {
  assert.equal(validateCustomSplit(100, {}).ok, false);
  assert.equal(validateCustomSplit(100, { 1: '', 2: '0' }).ok, false);
  assert.match(validateCustomSplit(100, { 1: 'x' }).message, /montant valide/);
  assert.match(validateCustomSplit(0, { 1: '5' }).message, /montant de la dépense/);
});

test('validation connexion / inscription', () => {
  assert.deepEqual(validateLogin({ email: 'a@b.co', password: 'x' }), {});
  assert.ok(validateLogin({ email: '', password: '' }).email);
  assert.ok(validateLogin({ email: 'a@b.co', password: '' }).password);
  const reg = validateRegister({ firstName: '', lastName: ' ', email: 'bad', password: '123' });
  assert.deepEqual(Object.keys(reg).sort(), ['email', 'firstName', 'lastName', 'password']);
  assert.deepEqual(validateRegister({ firstName: 'A', lastName: 'B', email: 'a@b.co', password: '12345678' }), {});
});

test('dates : retour après départ, nuits, aller-retour ISO local', () => {
  assert.equal(validateTripDates('2026-12-20', '2026-12-19') !== null, true);
  assert.equal(validateTripDates('2026-12-20', '2026-12-20'), null);
  assert.equal(nightsBetween('2026-12-20', '2026-12-23'), 3);
  assert.equal(nightsBetween('2026-12-23', '2026-12-20'), null);
  assert.equal(toIso(fromIso('2026-03-29')), '2026-03-29');   // changement d'heure : pas de décalage d'un jour
});

test('cityKeyFor reconnaît les villes avec ou sans accent', () => {
  assert.equal(cityKeyFor('Fès'), 'fes');
  assert.equal(cityKeyFor('Fès, Maroc'), 'fes');
  assert.equal(cityKeyFor('fez'), 'fes');
  assert.equal(cityKeyFor('Marrakech'), 'marrakech');
  assert.equal(cityKeyFor('Voyage à Chefchaouen'), 'chefchaouen');
  assert.equal(cityKeyFor('Paris'), null);
  assert.equal(cityKeyFor(''), null);
});

test('session : seuls 401/403 invalident le jeton, pas une panne réseau ni un 5xx', () => {
  assert.equal(isAuthRejected({ response: { status: 401 } }), true);
  assert.equal(isAuthRejected({ response: { status: 403 } }), true);
  assert.equal(isAuthRejected({ response: { status: 500 } }), false);
  assert.equal(isAuthRejected({ code: 'ERR_NETWORK' }), false);
  assert.equal(isAuthRejected(undefined), false);
});
