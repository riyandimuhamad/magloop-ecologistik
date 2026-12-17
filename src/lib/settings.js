// Pengaturan dinamis: tarif GreenCoin, konten halaman depan, dan produk kasgot.
// Nilai bawaan dari content.js/coinRules.js dipakai bila server belum diatur atau belum terjangkau.
import { createContext, useContext } from 'react';
import { ACCEPTED, FAQ, GRADES, HERO, KONTAK, PRESETS, REJECTED, ROLES, SORT_ITEMS } from '../content';
import { DEFAULT_COIN_RULES } from './coinRules';

export const DEFAULT_CONTENT = {
  hero: HERO,
  roles: ROLES,
  presets: PRESETS,
  faq: FAQ,
  sort_items: SORT_ITEMS,
  accepted: ACCEPTED,
  rejected: REJECTED,
  grades: GRADES,
  kontak: KONTAK,
};

export const DEFAULT_SETTINGS = { coin: DEFAULT_COIN_RULES, content: DEFAULT_CONTENT, products: [], source: 'bawaan' };

const str = (v, d) => (typeof v === 'string' && v.trim() ? v : d);
const num = (v, d) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : d);
const strList = (v, d) => (Array.isArray(v) && v.some((x) => typeof x === 'string' && x.trim()) ? v.filter((x) => typeof x === 'string' && x.trim()) : d);

/** Gabungkan isian dari server dengan bawaan, per bagian, sehingga isian rusak tidak merusak halaman. */
export function mergeContent(raw = {}) {
  const c = { ...DEFAULT_CONTENT };
  const h = raw.hero;
  if (h && typeof h === 'object') c.hero = { status: str(h.status, ''), title: str(h.title, HERO.title), accent: str(h.accent, ''), body: str(h.body, HERO.body) };
  if (Array.isArray(raw.roles) && raw.roles.length === ROLES.length) {
    c.roles = ROLES.map((d, i) => {
      const r = raw.roles[i] || {};
      return { ...d, tab: str(r.tab, d.tab), who: str(r.who, d.who), lead: str(r.lead, d.lead), points: strList(r.points, d.points), cta: { ...d.cta, label: str(r.ctaLabel, d.cta.label) } };
    });
  }
  if (Array.isArray(raw.grades) && raw.grades.length === GRADES.length) {
    c.grades = GRADES.map((d, i) => ({ ...d, label: str(raw.grades[i]?.label, d.label), body: str(raw.grades[i]?.body, d.body) }));
  }
  const presets = Array.isArray(raw.presets) ? raw.presets.filter((p) => str(p?.label) && num(p?.kg) > 0 && num(p?.perWeek) > 0)
    .map((p) => ({ label: p.label, kg: Math.min(200, Math.max(5, Math.round(num(p.kg) / 5) * 5)), perWeek: Math.min(7, Math.max(1, Math.round(num(p.perWeek)))) })) : [];
  if (presets.length) c.presets = presets;
  const faq = Array.isArray(raw.faq) ? raw.faq.filter((f) => str(f?.q) && str(f?.a)).map((f) => ({ q: f.q, a: f.a })) : [];
  if (faq.length) c.faq = faq;
  const sort = Array.isArray(raw.sort_items) ? raw.sort_items.filter((s) => str(s?.name) && str(s?.why)).map((s) => ({ name: s.name, ember: Boolean(s.ember), why: s.why })) : [];
  if (sort.length >= 3) c.sort_items = sort;
  c.accepted = strList(raw.accepted, ACCEPTED);
  c.rejected = strList(raw.rejected, REJECTED);
  const k = raw.kontak;
  if (k && typeof k === 'object') c.kontak = { wa: str(k.wa, ''), email: str(k.email, ''), area: str(k.area, '') };
  return c;
}

export function mergeCoin(raw) {
  if (!raw) return DEFAULT_COIN_RULES;
  const d = DEFAULT_COIN_RULES;
  return {
    dapurGcPerKg: num(raw.dapurGcPerKg, d.dapurGcPerKg),
    driverGcPerKg: num(raw.driverGcPerKg, d.driverGcPerKg),
    rpPerGc: num(raw.rpPerGc, d.rpPerGc),
    minRedeemGc: num(raw.minRedeemGc, d.minRedeemGc),
    gradeBPercent: num(raw.gradeBPercent, d.gradeBPercent),
    effectiveFrom: raw.effectiveFrom || null,
  };
}

export const SettingsContext = createContext({ ...DEFAULT_SETTINGS, reload: () => {} });
export const useSettings = () => useContext(SettingsContext);

/** Nomor WhatsApp & email tim: dari pengaturan admin, lalu dari .env. */
export function contactOf(content) {
  const wa = (content.kontak?.wa || import.meta.env.VITE_ADMIN_WA || '').replace(/[^\d]/g, '');
  const email = content.kontak?.email || import.meta.env.VITE_CONTACT_EMAIL || '';
  return { wa, email, area: content.kontak?.area || '' };
}
