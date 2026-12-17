// Label, warna, dan bantuan bersama untuk alur jemput.
export const PICKUP_STATUS = {
  diminta: { label: 'Diminta', tone: 'menunggu', step: 0 },
  dijadwalkan: { label: 'Dijadwalkan', tone: 'terjadwal', step: 1 },
  dalam_perjalanan: { label: 'Dalam perjalanan', tone: 'terjadwal', step: 2 },
  ditimbang: { label: 'Menunggu konfirmasi', tone: 'menunggu', step: 3 },
  dipersoalkan: { label: 'Ditinjau admin', tone: 'ditolak', step: 3 },
  dikonfirmasi: { label: 'Dikonfirmasi', tone: 'aktif', step: 4 },
  diterima: { label: 'Diterima rumah maggot', tone: 'aktif', step: 5 },
  ditolak: { label: 'Tidak diangkut', tone: 'ditolak', step: -1 },
  dibatalkan: { label: 'Dibatalkan', tone: 'nonaktif', step: -1 },
};
export const STEPS = ['Diminta', 'Dijadwalkan', 'Berangkat', 'Ditimbang', 'Dikonfirmasi', 'Diterima'];
export const OPEN = ['diminta', 'dijadwalkan', 'dalam_perjalanan', 'ditimbang', 'dipersoalkan'];
export const FLAGS = {
  berat_tak_wajar: 'Berat jauh di atas perkiraan',
  selisih_terima: 'Selisih timbang ulang > 10%',
  dipersoalkan: 'Pernah dipersoalkan dapur',
  luring: 'Ditimbang tanpa sinyal, terkirim belakangan',
  beda_saran_ai: 'Nilai berbeda dari saran AI yang yakin',
};
export const GRADES = {
  A: 'A · bersih, siap pakan',
  B: 'B · perlu dipilah sedikit',
  C: 'C · tercampur, tidak diangkut',
};

const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
export const kg = (n) => (n == null ? '–' : `${nf.format(Number(n))} kg`);
export const gc = (n) => (n == null ? '–' : `${nf.format(Number(n))} GC`);

/** YYYY-MM-DD menurut jam perangkat (bukan UTC). */
export const isoDate = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};
export const addDays = (iso, n) => { const d = new Date(`${iso}T00:00:00`); d.setDate(d.getDate() + n); return isoDate(d); };

const hari = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
export function tanggalJemput(p) {
  const today = isoDate();
  const label = p.scheduled_date === today ? 'Hari ini' : p.scheduled_date === addDays(today, 1) ? 'Besok' : hari.format(new Date(`${p.scheduled_date}T00:00:00`));
  return `${label}${p.scheduled_time ? `, ${p.scheduled_time.slice(0, 5)}` : ''}`;
}

/** Perkiraan koin dari tarif yang berlaku sekarang (sebelum dikonfirmasi). */
export function gcEstimate(p, coin) {
  if (p.weight_kg == null || p.grade === 'C') return null;
  const w = Number(p.weight_kg);
  return { dapur: w * coin.dapurGcPerKg * (p.grade === 'B' ? coin.gradeBPercent / 100 : 1), driver: w * coin.driverGcPerKg };
}

export const mapsUrl = (p) => (p.site_lat != null
  ? `https://www.google.com/maps/dir/?api=1&destination=${p.site_lat},${p.site_lng}`
  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.site_address} ${p.site_city || ''}`)}`);
