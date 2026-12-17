# Magloop Ecologistik

Logistik sisa makanan untuk ekonomi sirkular: dapur → jemput & timbang → rumah maggot BSF → kasgot → lahan petani.
Setiap kilogram ditimbang di tempat, dikonfirmasi dua pihak, dan tercatat.

Rencana produk lengkap (peran, alur, aturan GreenCoin, model data, tahapan): **[docs/RENCANA-PRODUK.md](docs/RENCANA-PRODUK.md)**

## Status

Fase 1: landing page dan formulir daftar minat (pesan WhatsApp tersusun otomatis).
Aplikasi untuk dapur, driver, petani, operator, dan admin dibangun bertahap sesuai rencana.

> Versi sebelumnya (prototipe Flutter + Firebase untuk kompetisi Juara Vibe Coding 2026) tetap ada di riwayat git.

## Menjalankan di lokal

Butuh Node.js 20 atau lebih baru.

```bash
npm install
cp .env.example .env   # isi VITE_ADMIN_WA (opsional)
npm run dev            # http://localhost:5173
```

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi ke `dist/` |
| `npm run lint` | Pemeriksaan kode |

## Struktur

```
src/
  content.js            Semua teks halaman depan (ubah di sini)
  components/           Header, Footer, Logo, LoopDiagram, Receipt, CoinCalculator
  pages/                Landing, Daftar, NotFound
docs/RENCANA-PRODUK.md  Rencana produk
```

## Deploy

Vercel: impor repositori (framework Vite). `vercel.json` sudah mengatur rute SPA dan header keamanan.
Isi `VITE_ADMIN_WA` (nomor WA tim, format 62xxx) supaya formulir daftar langsung membuka WhatsApp.
