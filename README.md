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
- **Fase 5:** rumah maggot dan pesanan kasgot. Operator memasukkan setoran yang sudah diterima ke batch, lalu
  mencatat panen (kasgot & larva). Stok dihitung dari riwayat panen, pesanan, dan koreksi beralasan. Petani memesan
  dari katalog; admin mengonfirmasi stok dan ongkir; petani transfer dan mengunggah bukti; admin memeriksa;
  operator mengirim; petani menandai diterima dan memberi ulasan.

- **Fase 6:** laporan dampak untuk admin (kg dialihkan dari TPA per bulan dan per lokasi, panen, penjualan,
  koin; bisa dicetak/simpan PDF), ekspor CSV, halaman *Dampak* untuk dapur, dan notifikasi WhatsApp. Pesan
  diantrekan oleh database dan dikirim fungsi server `kirim-wa` lewat Fonnte; tanpa gerbang, admin bisa
  mengirim manual dari halaman Notifikasi WA. Setiap pengguna bisa mematikan notifikasi di profilnya.

PWA offline dan saran AI untuk foto menyusul di fase berikutnya.

> Versi sebelumnya (prototipe Flutter + Firebase untuk kompetisi Juara Vibe Coding 2026) tetap ada di riwayat git.

## Menjalankan di lokal

Butuh Node.js 20 atau lebih baru.

```bash
npm install
cp .env.example .env   # isi VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY (opsional)
npm run dev            # http://localhost:5173
```

Tanpa Supabase, situs jalan dengan isi bawaan dan formulir daftar lewat WhatsApp (tanpa login).
Cara menyambungkan Supabase dan membuat admin pertama: **[docs/SUPABASE.md](docs/SUPABASE.md)**.

### Akun admin

Tidak ada akun atau kata sandi bawaan. Admin dibuat sekali di proyek Supabase Anda:

1. Jalankan migrasi di `supabase/migrations/` berurutan (fase 2 sampai 6) di **SQL Editor**.
2. Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` di `.env`, lalu `npm run dev`.
3. Daftar di http://localhost:5173/daftar dengan email dan kata sandi pilihan Anda.
4. Di **SQL Editor**:

   ```sql
   update public.profiles set role = 'admin', status = 'aktif' where email = 'email-anda@contoh.com';
   ```

5. Masuk di http://localhost:5173/masuk dengan email dan kata sandi tadi. Akun driver dan operator diangkat
   dari menu **Pengguna**.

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
