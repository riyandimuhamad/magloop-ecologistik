import { isoDate, addDays } from '../jemput/status';

const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
export const num = (n) => nf.format(Number(n || 0));
const bulan = new Intl.DateTimeFormat('id-ID', { month: 'short' });
const bulanPanjang = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' });
export const monthShort = (iso) => bulan.format(new Date(`${iso}T00:00:00`));
export const monthLong = (iso) => bulanPanjang.format(new Date(`${iso}T00:00:00`));

/** Batas waktu WIB untuk filter kolom timestamptz. */
export const startWib = (d) => `${d}T00:00:00+07:00`;
export const endWib = (d) => `${addDays(d, 1)}T00:00:00+07:00`;

export function presets() {
  const today = isoDate();
  const y = today.slice(0, 4);
  const m = today.slice(0, 7);
  const prevM = isoDate(new Date(Number(y), Number(today.slice(5, 7)) - 2, 1)).slice(0, 7);
  const prevEnd = addDays(`${m}-01`, -1);
  return [
    { key: 'tahun', label: `Tahun ${y}`, from: `${y}-01-01`, to: today },
    { key: '12b', label: '12 bulan terakhir', from: isoDate(new Date(Number(y) - 1, Number(today.slice(5, 7)), 1)), to: today },
    { key: 'bulan', label: 'Bulan ini', from: `${m}-01`, to: today },
    { key: 'lalu', label: 'Bulan lalu', from: `${prevM}-01`, to: prevEnd },
  ];
}
