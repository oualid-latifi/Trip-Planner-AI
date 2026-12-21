// Reconnaissance d'une ville à partir d'un nom de destination (module pur, testable sans React Native).
export const CITY_KEY_LIST = ['marrakech', 'chefchaouen', 'essaouira', 'fes'];

const ALIASES = { fez: 'fes', marrakesh: 'marrakech' };

const normalize = (s) => String(s ?? '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim();

/** Retrouve la clé d'une photo à partir d'un nom de destination (« Fès, Maroc » → "fes"), ou null. */
export function cityKeyFor(destination) {
  const text = normalize(destination);
  if (!text) return null;
  for (const key of CITY_KEY_LIST) {
    if (text.includes(key)) return key;
  }
  for (const [alias, key] of Object.entries(ALIASES)) {
    if (new RegExp(`\\b${alias}\\b`).test(text)) return key;
  }
  return null;
}

