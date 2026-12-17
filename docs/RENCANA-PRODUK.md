# Magloop — Rencana Produk

Dokumen kerja untuk membangun ulang Magloop dari nol. Ditulis supaya siapa pun
(pengembang, mitra, juri, investor) bisa membaca alur yang sama.

> Status: **rancangan v1**. Angka yang ditandai *(usulan)* adalah keputusan bisnis
> yang belum final, bukan data lapangan.

---

## 1. Masalah dan janji produk

Dapur (restoran, hotel, katering, dapur MBG) membuang sisa makanan setiap hari.
Sebagian besar berakhir di TPA, membusuk, dan menghasilkan bau, lindi, serta metana.
Di sisi lain, petani butuh pupuk organik yang terjangkau dan bisa diandalkan.

Larva lalat tentara hitam (*black soldier fly*, BSF) bisa mengurai sisa makanan dalam
kira-kira dua minggu. Hasilnya dua: larva (pakan ternak/ikan) dan **kasgot**, yaitu sisa
olahan maggot yang dipakai sebagai pupuk organik.

**Janji Magloop:** sisa dapur dijemput terjadwal, ditimbang di tempat, tercatat jujur, diolah
jadi kasgot, lalu dikirim ke petani. Setiap pihak bisa melihat jejak setiap kilogram.

## 2. Peran

| Peran | Siapa | Yang dilakukan di aplikasi |
|---|---|---|
| **Dapur mitra** | Restoran, hotel, katering, kantin, dapur MBG | Daftar lokasi, minta/atur jadwal jemput, konfirmasi berat, lihat riwayat & GreenCoin, tukar koin |
| **Driver** | Kurir Magloop atau mitra logistik | Lihat rute hari ini, scan QR lokasi, timbang & foto, serahkan ke rumah maggot |
| **Petani** | Petani, kelompok tani, kebun kota | Pesan kasgot, lihat status kirim, beri umpan balik hasil |
| **Operator rumah maggot** | Pengelola fasilitas BSF | Terima setoran, catat batch, catat panen kasgot & larva, atur stok |
| **Admin** | Tim Magloop | Kelola akun & lokasi, atur jadwal, verifikasi data janggal, setujui penukaran koin, laporan |

Satu akun hanya punya satu peran. Admin yang memberi peran driver dan operator; dapur dan
petani mendaftar sendiri lalu diverifikasi.

## 3. Alur utama

### 3.1 Jemput sampah organik (inti)

```
Diminta → Dijadwalkan → Dalam perjalanan → Ditimbang → Dikonfirmasi dapur → Diterima rumah maggot
                    ↘ Dibatalkan (dengan alasan)
```

1. Dapur meminta jemput (sekali atau jadwal rutin, misalnya Senin–Jumat 15.00) dengan perkiraan berat.
2. Admin/sistem menugaskan driver dan rute.
3. Driver tiba, **scan QR yang tertempel di lokasi dapur** (bukti hadir di tempat).
4. Driver menimbang, mengisi berat, memotret timbangan dan isi wadah.
5. Dapur **mengonfirmasi berat** di HP-nya (atau memberi PIN 4 digit kepada driver bila tidak sempat buka aplikasi).
6. Setelah dikonfirmasi, server mencatat GreenCoin untuk dapur dan upah untuk driver.
7. Operator rumah maggot menimbang ulang saat serah terima. Selisih > 10% *(usulan)* otomatis ditandai untuk ditinjau admin.

### 3.2 Kualitas sampah

- Standar diterima/ditolak tampil di aplikasi dan di stiker wadah.
- Driver menilai cepat: **A** (bersih), **B** (sedikit kontaminan, disortir), **C** (ditolak).
- Nilai C tidak mendapat koin; dapur menerima foto dan alasan.
- *Fase lanjut:* foto dianalisis AI sebagai **saran** untuk driver, bukan penentu. Kunci API hanya di server.

### 3.3 Produksi (rumah maggot)

- Setiap setoran masuk ke **batch** (tanggal mulai, total kg masuk).
- Saat panen: catat kg kasgot dan kg larva. Rasio masuk/keluar per batch menjadi laporan efisiensi.
- Stok kasgot siap jual = panen − pesanan yang sudah dialokasikan.

### 3.4 Pesanan kasgot (petani)

```
Baru → Dikonfirmasi (stok & ongkir) → Dikirim → Diterima → (Ulasan)
```

Pembayaran tahap awal: transfer/QRIS dengan unggah bukti, dicek admin. Gerbang pembayaran menyusul.

### 3.5 GreenCoin

Semua angka di bawah ini **bisa diatur admin** di halaman *Pengaturan GreenCoin*. Tabel ini hanya nilai awal.

| Aturan | Nilai awal |
|---|---|
| Dapur, per kg terkonfirmasi (nilai A/B) | 10 GC |
| Driver, per kg terkonfirmasi | 10 GC |
| Nilai tukar | 10 GC = Rp1.000 |
| Minimal tukar | 500 GC = Rp50.000 *(usulan)* |
| Cara tukar | Transfer bank / e-wallet, disetujui admin, maksimal 3 hari kerja *(usulan)* |
| Masa berlaku | Tidak hangus selama akun aktif *(usulan)* |

Prinsip keamanan koin:

- Saldo **tidak pernah disimpan sebagai angka yang bisa diubah**. Saldo = jumlah semua baris di buku besar (ledger).
- Baris ledger **hanya ditulis oleh server** (fungsi database), tidak pernah langsung dari aplikasi.
- Baris ledger tidak bisa diedit atau dihapus. Koreksi dibuat sebagai baris baru bertanda *koreksi* beserta alasan dan nama admin.

#### Pengaturan koin yang dinamis

Admin bisa mengubah: GC per kg untuk dapur, GC per kg untuk driver, nilai tukar (Rp per GC), minimal tukar,
dan persentase koin untuk setoran nilai B.

- **Berversi, bukan ditimpa.** Setiap perubahan menjadi baris baru di `coin_settings` dengan tanggal *berlaku mulai*,
  nama admin, dan alasan (wajib). Aturan yang berlaku = versi terbaru yang tanggal mulainya sudah lewat.
  Admin bisa menjadwalkan perubahan untuk tanggal mendatang.
- **Tidak berlaku surut.** Setiap baris ledger menyimpan tarif yang dipakai saat dihitung (`tarif_gc_per_kg`,
  `settings_id`). Mengubah tarif tidak mengubah saldo atau riwayat yang sudah ada. Penukaran menyimpan nilai tukar
  saat diajukan.
- **Hanya admin yang menulis.** Perubahan lewat fungsi database `set_coin_settings()` yang memeriksa peran admin
  dan batas wajar (misalnya tarif 1–100 GC/kg); semua pengguna boleh membaca aturan yang berlaku.
- **Terlihat dampaknya.** Formulir menampilkan pratinjau: contoh setoran 20 kg sebelum vs sesudah, dan perkiraan
  rupiah per bulan dari rata-rata setoran 30 hari terakhir.
- **Tercatat.** Setiap perubahan masuk `audit_log`, dan pengguna melihat pemberitahuan di aplikasi bila tarif berubah.
- Halaman depan dan kalkulator membaca aturan yang sedang berlaku, jadi angkanya selalu sama dengan aplikasi.

## 4. Fitur per halaman

### Publik
- Landing page: cara kerja, untuk siapa, aturan GreenCoin, standar sampah, FAQ.
- Daftar minat (dapur/petani/driver) → masuk antrean verifikasi admin.
- Halaman privasi & syarat.

### Dapur mitra
- Beranda: jadwal jemput berikutnya, saldo GC, total kg bulan ini.
- Minta jemput / atur jadwal rutin.
- Riwayat setoran (berat, nilai, foto, koin).
- Konfirmasi berat (notifikasi).
- Tukar koin.
- QR lokasi untuk dicetak.

### Driver
- Tugas hari ini, urut rute, tombol buka di Google Maps.
- Scan QR → form timbang (berat, nilai A/B/C, foto) → menunggu konfirmasi.
- Serah terima ke rumah maggot.
- Saldo & riwayat upah.

### Petani
- Katalog kasgot (kemasan, harga, stok tersedia).
- Pesan, unggah bukti bayar, lacak pengiriman.
- Riwayat & ulasan.

### Operator rumah maggot
- Terima setoran (timbang ulang).
- Batch: buat, tutup, catat panen.
- Stok kasgot & larva.

### Admin
- Antrean verifikasi akun.
- Kelola lokasi dapur, driver, jadwal.
- Peninjauan data janggal (selisih berat, nilai C, berat tak wajar).
- Persetujuan penukaran koin.
- Pengaturan GreenCoin: tarif dapur & driver, nilai tukar, minimal tukar, persentase nilai B; berversi, dengan pratinjau dan riwayat.
- Laporan: kg dialihkan dari TPA per bulan/lokasi, koin beredar, produksi, penjualan. Ekspor CSV.

## 5. Model data (Supabase / Postgres)

| Tabel | Kolom penting |
|---|---|
| `profiles` | id (= auth user), role, nama, telepon, status verifikasi |
| `sites` | id, owner_id (dapur), nama, alamat, koordinat, qr_token, jadwal rutin |
| `pickups` | id, site_id, driver_id, status, diminta/dijadwalkan/ditimbang pada, perkiraan_kg, berat_kg, nilai (A/B/C), foto, dikonfirmasi_pada, berat_terima_kg |
| `coin_settings` | id, berlaku_mulai, dapur_gc_per_kg, driver_gc_per_kg, rp_per_gc, minimal_tukar_gc, persen_nilai_b, dibuat_oleh, alasan |
| `site_content` | key (bagian halaman depan), data (jsonb, bentuknya diperiksa), diubah_oleh, waktu |
| `ledger` | id, user_id, jumlah (+/−), jenis (setoran, upah, tukar, koreksi), pickup_id, tarif_gc_per_kg, settings_id, dibuat_oleh, alasan, waktu |
| `redemptions` | id, user_id, gc, rupiah, metode, tujuan, status, diproses_oleh |
| `batches` | id, mulai, selesai, kg_masuk, kg_kasgot, kg_larva |
| `products` | id, nama, kemasan_kg, harga, aktif |
| `orders` | id, petani_id, item, total, alamat, status, bukti_bayar, resi |
| `audit_log` | siapa, apa, kapan, data sebelum/sesudah |

Semua tabel memakai **Row Level Security**: setiap peran hanya bisa membaca datanya sendiri.
Perubahan status dan penulisan ledger lewat fungsi server yang memeriksa peran dan urutan status.

## 6. Teknologi

| Bagian | Pilihan | Alasan |
|---|---|---|
| Aplikasi | React + Vite, PWA | Satu kode untuk HP & laptop, bisa dipasang di layar utama, ringan |
| Gaya | Tailwind CSS | Cepat dan konsisten |
| Data & login | Supabase (Postgres, Auth, Storage) | SQL + RLS, foto timbangan di Storage |
| Server | Vercel Functions + fungsi Postgres | Logika koin & status di server |
| Notifikasi | WhatsApp (Fonnte) | Kanal yang dipakai dapur dan driver sehari-hari |
| Kamera & QR | API kamera browser | Tanpa aplikasi tambahan |
| Hosting | Vercel | Deploy otomatis dari GitHub |

## 7. Tahapan

| Fase | Isi | Hasil yang bisa dipakai |
|---|---|---|
| **1** ✓ | Landing page, rencana produk, fondasi proyek | Situs publik + daftar minat via WhatsApp |
| **2** ✓ | Akun & peran, verifikasi admin, lokasi dapur + QR, pengaturan GreenCoin, konten situs & produk kasgot oleh admin | Dapur & petani bisa daftar dan masuk; tarif, isi halaman depan, dan harga diatur dari admin |
| **3** ✓ | Alur jemput lengkap (jadwal/minta → pindai QR → timbang + foto → konfirmasi/keberatan → terima di rumah maggot) | Operasional harian berjalan |
| **4** ✓ | Ledger GreenCoin + penukaran (ajukan, tahan koin, transfer manual + referensi, tolak/batal mengembalikan koin, koreksi beralasan) | Insentif berjalan dengan aman |
| **5** ✓ | Rumah maggot (batch dari setoran diterima, panen, stok dari riwayat) + pesanan kasgot (konfirmasi stok & ongkir, transfer manual + bukti, kirim, terima, ulasan) | Rantai sirkular tertutup |
| **6** ✓ | Laporan dampak (kg dialihkan dari TPA per bulan & lokasi, produksi, penjualan, koin) + cetak/PDF, ekspor CSV, notifikasi WhatsApp lewat antrean + fungsi server | Siap dipresentasikan ke mitra/pendana |
| **7** ✓ | PWA (pasang di ponsel, buka tanpa sinyal), antrean timbang luring dengan waktu asli, cek QR luring lewat sidik, petunjuk foto gelap/buram, saran AI nilai dari foto (opsional, server) | Kenyamanan driver di lapangan |

## 8. Di luar cakupan v1

- Pembayaran otomatis (gerbang pembayaran), menyusul setelah alur manual terbukti.
- Perhitungan emisi karbon resmi. Laporan v1 hanya menampilkan **kg yang dialihkan dari TPA**, angka yang bisa diverifikasi.
- Pelacakan GPS langsung driver.
