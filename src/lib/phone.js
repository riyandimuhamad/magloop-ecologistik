/** 0812-3456-7890 / +62 812... → 628123456789. */
export function normalizePhone(raw) {
  const d = String(raw || '').replace(/[^\d]/g, '');
  return d.startsWith('0') ? `62${d.slice(1)}` : d;
}
export const validPhone = (p) => /^62\d{8,13}$/.test(p);
/** 628123456789 → 0812 3456 789 */
export function formatPhone(p) {
  if (!p) return '';
  const local = `0${String(p).slice(2)}`;
  return local.replace(/(\d{4})(\d{4})(\d+)/, '$1 $2 $3');
}
