# Menyambungkan Magloop ke Supabase

Tanpa Supabase situs tetap jalan: halaman depan memakai isi bawaan dan formulir daftar mengirim pesan WhatsApp.
Dengan Supabase, pengguna bisa membuat akun, admin memverifikasi, dapur mencetak QR lokasi, dan admin mengatur
tarif GreenCoin, isi halaman depan, serta produk kasgot dari aplikasi.

## 1. Buat proyek

1. Buka [supabase.com](https://supabase.com) → **New project**. Pilih region terdekat (mis. Singapore).
2. Simpan kata sandi database di tempat aman. Tidak perlu dimasukkan ke aplikasi.

## 2. Jalankan migrasi

**SQL Editor → New query**, tempel seluruh isi file berikut **berurutan**, masing-masing lalu **Run**:

1. [`supabase/migrations/20261217000000_fase2_akun_peran.sql`](../supabase/migrations/20261217000000_fase2_akun_peran.sql)
2. [`supabase/migrations/20261218000000_fase3_jemput.sql`](../supabase/migrations/20261218000000_fase3_jemput.sql)
3. [`supabase/migrations/20261219000000_fase4_greencoin.sql`](../supabase/migrations/20261219000000_fase4_greencoin.sql)
4. [`supabase/migrations/20261220000000_fase5_produksi_pesanan.sql`](../supabase/migrations/20261220000000_fase5_produksi_pesanan.sql)
5. [`supabase/migrations/20261221000000_fase6_laporan_notifikasi.sql`](../supabase/migrations/20261221000000_fase6_laporan_notifikasi.sql)
6. [`supabase/migrations/20261222000000_fase7_luring_saran_foto.sql`](../supabase/migrations/20261222000000_fase7_luring_saran_foto.sql)

Bila Anda memakai Supabase CLI, cukup `supabase db push`.

Migrasi fase 2 membuat:

| Tabel | Isi |
|---|---|
| `profiles` | Akun: peran (dapur, petani, driver, operator, admin), status (menunggu, aktif, ditolak, nonaktif) |
| `sites` | Lokasi dapur + token QR |
| `coin_settings` | Tarif GreenCoin berversi (tidak pernah ditimpa) |
| `site_content` | Isi halaman depan yang diubah admin |
| `products` | Produk kasgot dan harganya |
| `audit_log` | Log setiap perubahan akun, lokasi, tarif, konten, produk |

Migrasi fase 3 membuat:

| Tabel / bucket | Isi |
|---|---|
| `pickups` | Setiap penjemputan: jadwal, driver, berat, nilai, foto, konfirmasi, potret tarif koin, timbang ulang |
| `pickup_events` | Riwayat tiap perpindahan status (siapa, kapan, catatan) |
| `pickup_cards` (view) | Jemput + nama lokasi, alamat, kontak; **tanpa** token QR |
| Storage `pickup-photos` | Foto timbangan, privat, maks 5 MB, hanya gambar |

Migrasi fase 4 membuat `ledger` (buku besar GreenCoin) dan `redemptions` (penukaran). Setoran yang sudah
dikonfirmasi sebelum migrasi ini langsung dikreditkan saat migrasi dijalankan.

Migrasi fase 5 membuat:

| Tabel / bucket | Isi |
|---|---|
| `batches` | Batch biokonversi: tanggal mulai, setoran di dalamnya (`pickups.batch_id`), hasil panen |
| `batch_cards` (view) | Batch + total kg masuk dan jumlah setoran; hanya operator & admin |
| `stock_moves` | Riwayat stok kasgot & larva (panen, pesanan, pesanan batal, koreksi); tidak bisa diubah/dihapus |
| `shop_settings` | Rekening tujuan transfer dan catatan pembayaran/pengiriman (satu baris, diubah admin) |
| `orders`, `order_events` | Pesanan kasgot petani (isi dipotret dengan harga saat pesan) dan riwayat statusnya |
| `order_cards` (view) | Pesanan + nama pemesan; operator hanya melihat yang sudah dibayar |
| Storage `order-proofs` | Bukti transfer, privat, maks 5 MB, hanya gambar; dibaca pemilik & admin |

Tabel `pickups` hanya bisa **dibaca** dari aplikasi. Setiap perubahan status lewat fungsi server yang memeriksa
siapa pemanggilnya dan status saat itu, misalnya hanya driver yang ditugaskan yang bisa menimbang, dan hanya bila
QR yang dipindai cocok dengan lokasi.

Semua tabel memakai Row Level Security. Pengguna biasa tidak bisa mengubah peran atau status sendiri,
tidak bisa memilih peran admin saat mendaftar, dan tidak bisa membaca data orang lain.

## 3. Pengaturan login

**Authentication → URL Configuration**

- **Site URL**: alamat situs, mis. `https://magloop.vercel.app`
- **Redirect URLs**: tambahkan `https://magloop.vercel.app/**` dan `http://localhost:5173/**`

**Authentication → Providers → Email**: biarkan aktif. *Confirm email* boleh aktif (disarankan) atau mati untuk uji coba.

Email bawaan Supabase dibatasi beberapa email per jam. Untuk dipakai sungguhan, pasang SMTP sendiri di
**Authentication → Emails → SMTP Settings**.

## 4. Isi `.env`

**Project Settings → API**, salin ke `.env` (lokal) dan ke **Vercel → Settings → Environment Variables**:

```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

Kunci *anon* memang dirancang publik; keamanan dijaga RLS di database.
**Jangan** pernah memasukkan kunci *service_role* ke `.env` aplikasi ini.

## 5. Jadikan akun pertama sebagai admin

1. Daftar lewat `/daftar` seperti pengguna biasa (peran apa pun).
2. Di **SQL Editor**, jalankan (ganti emailnya):

```sql
update public.profiles
set role = 'admin', status = 'aktif'
where email = 'email-anda@contoh.com';
```

3. Muat ulang aplikasi. Menu admin muncul: Penjemputan, Terima setoran, Penukaran koin, Saldo pengguna, Verifikasi, Pengguna, Lokasi dapur,
   GreenCoin, Konten situs, Produk kasgot, Log aktivitas.

Akun **operator** rumah maggot dibuat dengan cara yang sama: daftar biasa, lalu ubah perannya menjadi Operator
dari menu **Pengguna**.

Admin berikutnya cukup diangkat dari menu **Pengguna**. Admin tidak bisa menurunkan atau menonaktifkan dirinya
sendiri, supaya tidak ada yang terkunci tanpa sengaja.

## Yang bisa diatur admin

| Menu | Yang diatur | Tampil di |
|---|---|---|
| GreenCoin | GC/kg dapur & driver, nilai tukar, minimal tukar, % koin nilai B, tanggal mulai berlaku | Halaman depan, kalkulator, aplikasi |
| Konten situs | Pembuka, tab peran, permainan pilah, daftar boleh/tidak, nilai A/B/C, contoh kalkulator, tanya jawab, kontak & wilayah | Halaman depan, kaki halaman, formulir daftar |
| Produk kasgot | Nama, kemasan, harga, tampil/sembunyi, urutan | Halaman depan, aplikasi petani |

Bagian konten yang belum pernah diubah memakai isi bawaan dari `src/content.js`. Tombol
*Kembalikan ke bawaan* menghapus isian admin untuk bagian itu.

Perubahan tarif tidak berlaku surut. Versi terjadwal bisa dibatalkan sebelum tanggalnya tiba;
versi yang sudah berlaku tidak bisa diubah atau dihapus.

## Alur jemput (fase 3)

1. **Jadwal.** Admin membuka *Penjemputan → Per tanggal* lalu *Buat jadwal rutin*: satu jemput untuk setiap lokasi
   aktif yang hari jemputnya jatuh di tanggal itu. Aman diulang. Dapur juga bisa *Minta jemput* di luar jadwal.
2. **Tugaskan.** Admin memilih driver (dan bisa mengubah tanggal/jam) di halaman jemput.
3. **Di lokasi.** Driver menekan *Berangkat*, lalu *Pindai QR & timbang*: QR harus milik lokasi itu, lalu isi
   berat, nilai A/B/C, 1–4 foto. Nilai C berarti tidak diangkut dan wajib diberi alasan.
4. **Konfirmasi.** Dapur memeriksa berat dan foto, lalu *Ya, sesuai* atau *Tidak sesuai* (dengan alasan).
   Saat dikonfirmasi, koin dihitung dengan tarif yang berlaku saat itu dan disimpan di setoran tersebut.
   Keberatan diputuskan admin (berat dan nilai bisa dikoreksi; berat awal tetap tersimpan).
5. **Diterima.** Operator rumah maggot menimbang ulang. Selisih lebih dari 10% (dan lebih dari 1 kg) ditandai.

Tanda otomatis untuk ditinjau admin: berat lebih dari 3× perkiraan dapur, selisih timbang ulang, dan keberatan dapur.

### Konfirmasi otomatis 24 jam (opsional)

Setoran yang tidak ditanggapi dapur selama 24 jam bisa dikonfirmasi otomatis. Admin bisa menjalankannya dari
halaman Penjemputan. Agar berjalan sendiri tiap jam, aktifkan **Database → Extensions → pg_cron**, lalu:

```sql
select cron.schedule('magloop-konfirmasi-otomatis', '7 * * * *', $$select public.auto_confirm_pickups(24)$$);
```

## GreenCoin: saldo & penukaran (fase 4)

- **Saldo = jumlah catatan** di buku koin (`ledger`). Tidak ada kolom saldo yang bisa diubah.
- Catatan hanya ditulis fungsi server dan **tidak bisa diubah atau dihapus**, termasuk oleh admin dan langsung di
  database. Kesalahan diperbaiki dengan catatan *koreksi* baru (wajib alasan, tercatat nama admin, terlihat pengguna).
- **Kredit otomatis.** Saat jemput dikonfirmasi (oleh dapur, keputusan admin, atau otomatis 24 jam), dapur mendapat
  catatan *setoran* dan driver catatan *upah*, dengan tarif yang berlaku saat itu. Satu jemput tidak bisa terkredit dua kali.
- **Penukaran.** Dapur atau driver aktif mengajukan jumlah koin (≥ minimal tukar) dan tujuan transfer. Koin langsung
  ditahan dan nilai tukar dikunci. Hanya satu pengajuan terbuka per orang.
- **Admin** mentransfer manual dari rekening program, lalu menekan *Sudah ditransfer* dan mengisi nomor referensi.
  Bila ditolak (wajib alasan) atau dibatalkan pemilik, koin kembali utuh. Admin tidak bisa memproses penukaran
  atau mengoreksi saldo miliknya sendiri.
- **Saldo pengguna** menampilkan saldo tiap orang dan total *koin beredar*, yaitu kewajiban program dalam rupiah
  dengan nilai tukar berlaku. Pastikan dana program cukup untuk angka itu.

Akun yang sudah punya catatan koin tidak bisa dihapus dari Supabase (catatan dilindungi). Nonaktifkan akunnya saja.

## Rumah maggot & pesanan kasgot (fase 5)

- **Batch.** Operator membuat batch, lalu memasukkan setoran yang sudah *diterima* di rumah maggot. Setoran bisa
  dikeluarkan selama batch berjalan. Saat panen, operator mencatat berat kasgot (tidak boleh melebihi berat masuk)
  dan larva; batch ditutup dan stok bertambah. Batch yang dibatalkan melepas setorannya.
- **Stok = jumlah riwayat** di `stock_moves`, sama seperti saldo koin. Koreksi (susut, rusak, selisih hitung) wajib
  alasan minimal 10 huruf dan tidak boleh membuat stok minus.
- **Pesanan.** Petani aktif memilih kemasan dari produk aktif; harga dipotret saat pesan. Admin mengonfirmasi dan
  mengisi ongkir; saat itu stok kasgot langsung dipotong (gagal bila stok kurang). Petani mentransfer ke rekening di
  *Pembayaran toko* dan mengunggah bukti. Admin menerima atau menolak bukti (wajib alasan, petani bisa unggah ulang).
  Operator atau admin menandai dikirim dengan nama kurir/resi. Petani menandai diterima dan bisa memberi ulasan sekali.
- **Batal.** Petani bisa membatalkan sebelum mengirim bukti; admin sampai sebelum dikirim. Stok yang sudah dipotong
  kembali otomatis. Pengembalian dana untuk pesanan yang sudah dibayar dilakukan manual di luar aplikasi.

## Laporan & ekspor (fase 6)

- **Laporan dampak** (menu *Laporan & ekspor*, khusus admin) dihitung fungsi `impact_report` dari data tercatat:
  - *Dialihkan dari TPA* = berat timbang setoran berstatus dikonfirmasi/diterima, menurut tanggal timbang (WIB).
    Setoran nilai C tidak dihitung.
  - Kasgot & larva dipanen, kasgot terjual (pesanan yang sudah dibayar, tanpa ongkir), koin terbit, rupiah ditransfer.
  - Tidak ada perhitungan emisi karbon.
- **Cetak / simpan PDF** memakai dialog cetak peramban; menu dan tombol ekspor otomatis disembunyikan.
- **Ekspor CSV**: setoran, buku koin, penukaran, pesanan, batch, dan riwayat stok untuk rentang yang dipilih.
  Berkas memakai UTF-8 + BOM (langsung rapi di Excel) dan sel yang diawali `=`, `+`, `-`, `@` diberi tanda `'`
  agar tidak dijalankan sebagai rumus.
- Dapur melihat ringkasan 12 bulannya sendiri di menu *Dampak*.

## Notifikasi WhatsApp (fase 6)

Cara kerja: pemicu di database menulis pesan ke tabel `notifications` (antrean) saat ada peristiwa, misalnya
jemput dijadwalkan, hasil timbang, pesanan dikonfirmasi, atau penukaran ditransfer. Fungsi server `kirim-wa`
mengambil antrean dan mengirimnya lewat [Fonnte](https://fonnte.com). Token Fonnte hanya disimpan di server.

1. **Nyalakan dari aplikasi.** Admin → *Notifikasi WA*: centang *Nyalakan*, isi WhatsApp admin dan alamat aplikasi,
   pilih peristiwa. Selama belum dinyalakan, tidak ada pesan yang diantrekan.
2. **Tanpa gerbang pun bisa dipakai.** Pesan yang menunggu bisa dibuka dengan tombol *Buka di WhatsApp*
   (teks sudah terisi), lalu *Tandai sudah dikirim*.
3. **Pasang pengiriman otomatis** (perlu [Supabase CLI](https://supabase.com/docs/guides/cli)):

   ```bash
   supabase functions deploy kirim-wa --no-verify-jwt
   supabase secrets set FONNTE_TOKEN=token-perangkat-dari-fonnte KIRIM_WA_SECRET=kata-acak-panjang
   ```

   Lalu jadwalkan tiap menit. Aktifkan **Database → Extensions → pg_cron** dan **pg_net**, simpan rahasia di Vault,
   kemudian jalankan di SQL Editor (ganti `PROJECT-REF` dan isi rahasia yang sama dengan `KIRIM_WA_SECRET`):

   ```sql
   select vault.create_secret('kata-acak-panjang', 'kirim_wa_secret');
   select cron.schedule('magloop-kirim-wa', '* * * * *', $$
     select net.http_post(
       url := 'https://PROJECT-REF.supabase.co/functions/v1/kirim-wa',
       headers := jsonb_build_object('x-cron-secret',
         (select decrypted_secret from vault.decrypted_secrets where name = 'kirim_wa_secret'))
     )
   $$);
   ```

4. Klik *Kirim pesan uji ke admin*. Dalam semenit pesan masuk ke WhatsApp admin dan statusnya *Terkirim*.

Pesan yang gagal dicoba ulang sampai 3 kali, lalu berstatus *Gagal* (bisa dikirim ulang dari aplikasi).
Fungsi mengirim paling banyak 20 pesan per panggilan dengan jeda 1,5 detik agar tidak dianggap spam.
Nomor WhatsApp dan isi pesan dikirim ke Fonnte sebagai pihak pengirim; sebutkan ini di kebijakan privasi program.

## Driver tanpa sinyal (fase 7)

Aplikasi adalah PWA: driver bisa memasangnya dari menu *Profil → Pasang di ponsel* (Android/Chrome) atau
*Bagikan → Tambahkan ke Layar Utama* (iPhone). Service worker hanya aktif di build produksi (`npm run build`).

- **Yang disimpan di perangkat:** kerangka aplikasi (JS/CSS/ikon), daftar tugas driver terakhir, profil, dan
  *sidik* (sha256) token QR tugas aktif dari fungsi `my_task_qr_hashes`. Token QR sendiri tidak pernah disimpan.
  Data dari Supabase tidak pernah masuk cache service worker. Semua cache dihapus saat keluar.
- **Timbang tanpa sinyal:** QR dicocokkan dengan sidiknya, lalu berat, nilai, catatan, GPS, dan foto disimpan di
  IndexedDB. Begitu online (atau tiap menit), foto diunggah dan `weigh_pickup` dipanggil dengan `p_weighed_at`
  = waktu timbang di lokasi. Server tetap memeriksa QR, pemilik tugas, dan status.
- **Aturan waktu:** `p_weighed_at` diterima bila dalam 72 jam terakhir (toleransi jam perangkat 5 menit ke depan);
  di luar itu dipakai waktu server. Setoran yang telat > 10 menit diberi tanda `luring`. Kolom baru
  `submitted_at` = saat sampai server; konfirmasi otomatis 24 jam dihitung dari situ, jadi dapur tetap punya
  24 jam penuh untuk memeriksa setoran yang telat terkirim.
- **Bila ditolak server** (mis. tugas dibatalkan admin saat driver luring), setoran tetap di perangkat dengan
  alasannya; driver bisa *Coba lagi* atau *Buang*.

## Saran AI dari foto (fase 7, opsional)

Tombol *Minta saran AI* di form timbang mengirim foto (diperkecil ke 1024 px di perangkat) ke fungsi server
`saran-foto`, yang memanggil Claude (Anthropic) dan mengembalikan saran nilai A/B/C, tingkat keyakinan, alasan
singkat, masalah foto, dan angka timbangan yang terbaca. Saran tidak mengubah apa pun: driver tetap memilih nilai.
Bila saran yakin (*tinggi*) berbeda dengan pilihan driver, setoran diberi tanda `beda_saran_ai` agar admin bisa
meninjau; admin melihat saran itu di detail jemput.

1. Buat kunci API di [console Anthropic](https://console.anthropic.com), lalu:

   ```bash
   supabase functions deploy saran-foto
   supabase secrets set ANTHROPIC_API_KEY=kunci-anda
   ```

   Fungsi ini **memerlukan** login pengguna (jangan pakai `--no-verify-jwt`). Kunci hanya ada di server.
2. Di hosting aplikasi (mis. Vercel), isi `VITE_SARAN_AI=1` lalu deploy ulang agar tombolnya tampil.

Detail teknis:

- Batas: 30 permintaan per driver per 24 jam dan 5 per tugas (fungsi `begin_photo_suggestion`). Hasil hanya bisa
  ditulis oleh fungsi server dengan service role (`finish_photo_suggestion`), jadi tidak bisa dipalsukan dari aplikasi.
- Model Claude diatur di konstanta `MODEL` pada fungsi, dengan *effort* `low` agar cepat di lapangan, dan keluaran JSON terstruktur
  (skema tetap). *Fallback* sisi server Anthropic aktif (`fallbacks: "default"`): bila model utama menolak
  permintaan karena kebijakan keamanan, Anthropic mencoba model cadangan dalam panggilan yang sama. Bila tetap
  ditolak, driver diminta menilai sendiri.
- Foto tidak disimpan oleh fungsi ini; yang disimpan di tabel `photo_suggestions` hanya hasil saran.
  Foto dikirim ke Anthropic untuk diproses; sebutkan ini di kebijakan privasi program.
- Tanpa `ANTHROPIC_API_KEY`, fungsi menjawab 503 dan kuota driver tidak terpakai.

