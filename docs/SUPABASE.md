# Menyambungkan Magloop ke Supabase

Tanpa Supabase situs tetap jalan: halaman depan memakai isi bawaan dan formulir daftar mengirim pesan WhatsApp.
Dengan Supabase, pengguna bisa membuat akun, admin memverifikasi, dapur mencetak QR lokasi, dan admin mengatur
tarif GreenCoin, isi halaman depan, serta produk kasgot dari aplikasi.

## 1. Buat proyek

1. Buka [supabase.com](https://supabase.com) → **New project**. Pilih region terdekat (mis. Singapore).
2. Simpan kata sandi database di tempat aman. Tidak perlu dimasukkan ke aplikasi.

## 2. Jalankan migrasi

**SQL Editor → New query**, tempel seluruh isi
[`supabase/migrations/20261217000000_fase2_akun_peran.sql`](../supabase/migrations/20261217000000_fase2_akun_peran.sql), lalu **Run**.

Migrasi ini membuat:

| Tabel | Isi |
|---|---|
| `profiles` | Akun: peran (dapur, petani, driver, operator, admin), status (menunggu, aktif, ditolak, nonaktif) |
| `sites` | Lokasi dapur + token QR |
| `coin_settings` | Tarif GreenCoin berversi (tidak pernah ditimpa) |
| `site_content` | Isi halaman depan yang diubah admin |
| `products` | Produk kasgot dan harganya |
| `audit_log` | Log setiap perubahan akun, lokasi, tarif, konten, produk |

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

3. Muat ulang aplikasi. Menu admin muncul: Verifikasi, Pengguna, Lokasi dapur, GreenCoin, Konten situs,
   Produk kasgot, Log aktivitas.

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
