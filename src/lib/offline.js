import { useSyncExternalStore } from 'react';

// Bantuan untuk kerja tanpa sinyal: status online, cache kecil di localStorage, sesi tersimpan.

const subscribeOnline = (cb) => {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => { window.removeEventListener('online', cb); window.removeEventListener('offline', cb); };
};
/** true bila perangkat merasa online. Bisa keliru "online" saat sinyal lemah; karena itu galat jaringan tetap ditangani. */
export function useOnline() {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
}

/** Galat karena tidak ada jaringan (bukan karena ditolak server). */
export function isNetworkError(e) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  const m = String(e?.message || e || '');
  return /Failed to fetch|NetworkError|Load failed|fetch failed|network|ERR_INTERNET|AuthRetryableFetchError/i.test(m) || e?.name === 'AuthRetryableFetchError' || e?.status === 0;
}

const PREFIX = 'magloop:c:';
export function cacheSet(key, value) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), value })); } catch { /* penyimpanan penuh: abaikan */ }
}
/** { at, value } atau null. */
export function cacheGet(key) {
  try { return JSON.parse(localStorage.getItem(PREFIX + key) || 'null'); } catch { return null; }
}
/** Hapus semua cache saat keluar, supaya data orang lain tidak tertinggal di perangkat bersama. */
export function cacheClear() {
  try { Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k)); } catch { /* abaikan */ }
}

/** Sesi Supabase yang tersimpan di perangkat, dipakai saat token kedaluwarsa dan belum bisa diperbarui karena luring. */
export function storedSession() {
  try {
    const key = Object.keys(localStorage).find((k) => /^sb-.*-auth-token$/.test(k));
    const s = key && JSON.parse(localStorage.getItem(key));
    return s?.user?.id && s.refresh_token ? s : null;
  } catch { return null; }
}

/** Sidik sha256 dari token QR (sama dengan my_task_qr_hashes di server). */
export async function qrHash(text) {
  const token = String(text || '').replace(/^.*\/s\//, '').trim();
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
