// Aturan GreenCoin. Nilai di sini hanya cadangan: setelah fase 2, aturan yang berlaku
// diatur admin di halaman Pengaturan GreenCoin dan dibaca dari tabel coin_settings.
// Halaman depan, kalkulator, dan teks aturan semuanya mengambil angka dari satu objek ini.

export const DEFAULT_COIN_RULES = {
  dapurGcPerKg: 10, // GreenCoin untuk dapur per kg terkonfirmasi (nilai A/B)
  driverGcPerKg: 10, // GreenCoin untuk driver per kg terkonfirmasi
  rpPerGc: 100, // nilai tukar: 1 GC = Rp100
  minRedeemGc: 500, // minimal penukaran
  gradeBPercent: 100, // persentase koin untuk setoran nilai B
};

const nf = new Intl.NumberFormat('id-ID');
export const rupiah = (n) => `Rp${nf.format(Math.round(n))}`;

/** Baris aturan untuk ditampilkan di halaman depan. */
export function coinRuleRows(r = DEFAULT_COIN_RULES) {
  return [
    { k: 'Dapur mitra', v: `${nf.format(r.dapurGcPerKg)} GC per kg`, note: 'untuk setoran bernilai A atau B yang sudah Anda konfirmasi' },
    { k: 'Driver', v: `${nf.format(r.driverGcPerKg)} GC per kg`, note: 'untuk setiap kilogram yang terkonfirmasi dan diserahkan ke rumah maggot' },
    { k: 'Nilai tukar', v: `10 GC = ${rupiah(10 * r.rpPerGc)}`, note: 'ditukar ke rekening bank atau e-wallet' },
    { k: 'Minimal tukar', v: `${nf.format(r.minRedeemGc)} GC`, note: `setara ${rupiah(r.minRedeemGc * r.rpPerGc)}; diproses tim dalam hari kerja` },
  ];
}

/** Teks koin untuk nilai B, mengikuti persentase yang berlaku. */
export const gradeBCoinText = (r = DEFAULT_COIN_RULES) =>
  r.gradeBPercent >= 100 ? 'Koin penuh, dengan catatan.' : `Koin ${r.gradeBPercent}%, dengan catatan.`;
