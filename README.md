# Magloop Ecologistik

Logistik sisa makanan untuk ekonomi sirkular: dapur → jemput & timbang → rumah maggot BSF → kasgot → lahan petani.
Setiap kilogram ditimbang di tempat, dikonfirmasi dua pihak, dan tercatat.

Rencana produk lengkap (peran, alur, aturan GreenCoin, model data, tahapan): **[docs/RENCANA-PRODUK.md](docs/RENCANA-PRODUK.md)**

## Status

- **Fase 1:** halaman depan interaktif dan formulir daftar minat.
- **Fase 2:** akun & peran (Supabase), verifikasi oleh admin, lokasi dapur + QR yang bisa dicetak,
  dan pengaturan dari admin: tarif GreenCoin berversi, isi halaman depan, produk kasgot, log aktivitas.
- **Fase 3:** alur jemput & timbang: jadwal rutin dan permintaan jemput, penugasan driver, pindai QR di lokasi,
  berat + nilai A/B/C + foto timbangan, konfirmasi atau keberatan dapur, keputusan admin, timbang ulang di rumah maggot.
  Koin setiap setoran dipotret dengan tarif saat dikonfirmasi.
- **Fase 4:** buku besar GreenCoin (saldo = jumlah catatan, tidak bisa diubah/dihapus), kredit otomatis saat
  setoran dikonfirmasi, penukaran ke bank/e-wallet yang diproses admin dengan nomor referensi, koreksi beralasan,
  dan pemberitahuan bila tarif berubah.

Batch rumah maggot dan pesanan kasgot menyusul di fase berikutnya.

> Versi sebelumnya (prototipe Flutter + Firebase untuk kompetisi Juara Vibe Coding 2026) tetap ada di riwayat git.

## Menjalankan di lokal

Butuh Node.js 20 atau lebih baru.

```bash
npm install
cp .env.example .env   # isi VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY (opsional)
npm run dev            # http://localhost:5173
```

Tanpa Supabase, situs jalan dengan isi bawaan dan formulir daftar lewat WhatsApp.
Cara menyambungkan Supabase dan membuat admin pertama: **[docs/SUPABASE.md](docs/SUPABASE.md)**.

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi ke `dist/` |
| `npm run lint` | Pemeriksaan kode |

## Struktur

```
src/
  content.js              Isi bawaan halaman depan (dipakai bila admin belum mengubahnya)
  lib/                    Supabase, autentikasi, pengaturan dinamis, aturan koin
  components/             Bagian halaman depan + komponen UI bersama
  pages/                  Halaman publik: depan, daftar, masuk, atur sandi, info QR
  app/                    Aplikasi setelah masuk: beranda per peran, profil, lokasi & QR
  app/admin/              Verifikasi, pengguna, lokasi, GreenCoin, konten, produk, log
supabase/migrations/      Skema database, RLS, fungsi
docs/RENCANA-PRODUK.md    Rencana produk
docs/SUPABASE.md          Panduan menyambungkan Supabase
```

## Deploy

Vercel: impor repositori (framework Vite). `vercel.json` sudah mengatur rute SPA dan header keamanan.
Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` di Environment Variables Vercel.
Nomor WhatsApp tim bisa diatur admin di **Konten situs → Kontak & wilayah** (atau `VITE_ADMIN_WA` sebagai cadangan).
