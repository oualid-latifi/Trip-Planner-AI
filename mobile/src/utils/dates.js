// Les dates de voyage circulent au format AAAA-MM-JJ en heure locale (jamais UTC : sinon un décalage d'un jour apparaît).
const pad = (n) => String(n).padStart(2, '0');
export const toIso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const prettyDate = (s, fallback = 'Choisir une date') =>
  (s ? fromIso(s).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }) : fallback);
export const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
/** Nombre de nuits entre deux dates AAAA-MM-JJ (null si l'une manque ou si l'ordre est inversé). */
export function nightsBetween(departure, ret) {
  if (!departure || !ret) return null;
  const n = Math.round((fromIso(ret) - fromIso(departure)) / 86400000);
  return n >= 0 ? n : null;
}
