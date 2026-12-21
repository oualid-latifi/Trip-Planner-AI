// Règles de validation partagées par les formulaires (testées dans tests/validation.test.mjs).

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const isEmail = (value) => EMAIL_RE.test(String(value ?? '').trim());

/** Nombre décimal saisi par l'utilisateur ("12,5" ou "12.5") → nombre, ou NaN si illisible. */
export function parseAmount(value) {
  const text = String(value ?? '').trim().replace(/\s/g, '').replace(',', '.');
  if (text === '' || !/^-?\d*\.?\d+$/.test(text)) return NaN;
  return Number(text);
}

const cents = (n) => Math.round(n * 100);

/**
 * Valide une répartition personnalisée : chaque part doit être un montant positif et la somme
 * doit être égale au montant de la dépense (au centime près).
 * @returns {{ok: boolean, total: number, difference: number, message: string|null}}
 */
export function validateCustomSplit(amount, shares) {
  const values = Object.values(shares ?? {})
    .map((v) => (String(v ?? '').trim() === '' ? 0 : parseAmount(v)));
  if (values.some((v) => Number.isNaN(v) || v < 0)) {
    return { ok: false, total: 0, difference: 0, message: 'Une des parts n’est pas un montant valide.' };
  }
  const total = values.reduce((a, b) => a + b, 0);
  const expected = Number(amount);
  if (!(expected > 0)) return { ok: false, total, difference: 0, message: 'Saisissez d’abord le montant de la dépense.' };
  if (values.every((v) => v === 0)) {
    return { ok: false, total, difference: expected, message: 'Saisissez la part d’au moins un participant.' };
  }
  const difference = (cents(expected) - cents(total)) / 100;
  if (difference !== 0) {
    const word = difference > 0 ? 'Il reste' : 'Il y a';
    const tail = difference > 0 ? 'à répartir' : 'en trop';
    return { ok: false, total, difference, message: `${word} ${Math.abs(difference).toFixed(2).replace('.', ',')} ${tail} : la somme des parts doit égaler le montant.` };
  }
  return { ok: true, total, difference: 0, message: null };
}

/** Erreurs de formulaire de connexion : { email?, password? } (vide = valide). */
export function validateLogin({ email, password }) {
  const errors = {};
  if (!String(email ?? '').trim()) errors.email = 'Saisissez votre adresse email.';
  else if (!isEmail(email)) errors.email = 'Adresse email invalide (ex. nom@exemple.com).';
  if (!password) errors.password = 'Saisissez votre mot de passe.';
  return errors;
}

export function validateRegister({ firstName, lastName, email, password }) {
  const errors = {};
  if (!String(firstName ?? '').trim()) errors.firstName = 'Prénom obligatoire.';
  if (!String(lastName ?? '').trim()) errors.lastName = 'Nom obligatoire.';
  if (!String(email ?? '').trim()) errors.email = 'Saisissez votre adresse email.';
  else if (!isEmail(email)) errors.email = 'Adresse email invalide (ex. nom@exemple.com).';
  if (!password) errors.password = 'Choisissez un mot de passe.';
  else if (password.length < 8) errors.password = 'Minimum 8 caractères.';
  return errors;
}

/** Dates de voyage au format AAAA-MM-JJ : retour ≥ départ. */
export function validateTripDates(departure, ret) {
  if (departure && ret && ret < departure) return 'La date de retour doit être après le départ.';
  return null;
}
