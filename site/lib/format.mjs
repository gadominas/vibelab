// Escaping and formatting. Every string from content/ goes through esc() or attr() before it reaches HTML.

export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
export const attr = esc;

// JSON inside <script type="application/ld+json">: no "</" can close the element early.
export function jsonLd(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// "2026-11-29" → "29 Nov 2026". Absolute only: the site is rebuilt by hand, so relative dates would go stale.
export function date(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}
export function dateLong(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS_LONG[m - 1]} ${y}`;
}
export function monthLong(ym) {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS_LONG[m - 1]} ${y}`;
}

// A film's length: "1 min" for 55–65 s, otherwise m:ss.
export function duration(sec) {
  if (!sec) return '';
  if (sec >= 55 && sec <= 65) return '1 min';
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}
export function isoDuration(sec) {
  return sec ? `PT${Math.floor(sec / 60)}M${sec % 60}S` : undefined;
}

export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export const PLATFORM = {
  scriptable: 'iPhone · Scriptable',
  web: 'Browser',
  macos: 'Mac',
  ios: 'iPhone',
  mobile: 'iPhone · Android',
  concept: 'In the making',
};

// ISO week key ("2026-W47") of a date, for the pace chart.
export function isoWeek(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((t - yearStart) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}
// The Monday of an ISO week containing `iso`, as "YYYY-MM-DD".
export function weekMonday(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() - day + 1);
  return t.toISOString().slice(0, 10);
}
export function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}
