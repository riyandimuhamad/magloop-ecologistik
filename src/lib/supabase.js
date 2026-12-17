import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** Klien Supabase, atau null bila belum dikonfigurasi (situs tetap jalan dengan konten bawaan). */
export const supabase = url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } }) : null;

/** Ubah pesan galat Supabase menjadi kalimat yang bisa dibaca pengguna. */
export function pesanGalat(error) {
  if (!error) return '';
  const m = error.message || String(error);
  const map = [
    [/Invalid login credentials/i, 'Email atau kata sandi salah.'],
    [/Email not confirmed/i, 'Email belum dikonfirmasi. Buka tautan yang kami kirim ke email Anda.'],
    [/User already registered|already been registered/i, 'Email ini sudah terdaftar. Silakan masuk atau atur ulang kata sandi.'],
    [/Password should be at least/i, 'Kata sandi minimal 8 karakter.'],
    [/rate limit|too many/i, 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.'],
    [/Failed to fetch|NetworkError|network/i, 'Tidak bisa terhubung ke server. Periksa koneksi internet Anda.'],
    [/JWT expired/i, 'Sesi Anda habis. Silakan masuk lagi.'],
    [/row-level security|permission denied/i, 'Anda tidak punya izin untuk tindakan ini.'],
    [/profiles_phone_check|sites_contact_phone_check/i, 'Nomor WhatsApp belum benar. Contoh: 0812 3456 7890.'],
    [/violates check constraint/i, 'Ada isian yang belum sesuai. Periksa lagi formulirnya.'],
  ];
  for (const [re, txt] of map) if (re.test(m)) return txt;
  return m;
}
