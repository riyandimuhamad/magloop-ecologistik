import { useSyncExternalStore } from 'react';

// Pendaftaran service worker + tawaran pasang aplikasi. Hanya aktif di build produksi,
// supaya saat pengembangan berkas tidak tersangkut di cache.

let waiting = null; // service worker versi baru yang menunggu
let installEvent = null; // beforeinstallprompt (Android/Chrome)
let updateRequested = false;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };

export function registerServiceWorker() {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; emit(); });
  window.addEventListener('appinstalled', () => { installEvent = null; emit(); });
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js');
      const track = (sw) => sw && sw.addEventListener('statechange', () => {
        if (sw.state === 'installed' && navigator.serviceWorker.controller) { waiting = sw; emit(); }
      });
      if (reg.waiting && navigator.serviceWorker.controller) { waiting = reg.waiting; emit(); }
      reg.addEventListener('updatefound', () => track(reg.installing));
      // Cek versi baru tiap 30 menit selama aplikasi terbuka.
      setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
    } catch { /* tanpa service worker aplikasi tetap jalan online */ }
    // Muat ulang hanya setelah pengguna menekan "Muat ulang" (bukan saat pemasangan pertama).
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (updateRequested) { updateRequested = false; window.location.reload(); } });
  });
}

export const useUpdateReady = () => useSyncExternalStore(subscribe, () => !!waiting, () => false);
export const applyUpdate = () => { updateRequested = true; waiting?.postMessage('SKIP_WAITING'); };

export const useCanInstall = () => useSyncExternalStore(subscribe, () => !!installEvent, () => false);
export async function promptInstall() {
  if (!installEvent) return false;
  installEvent.prompt();
  const { outcome } = await installEvent.userChoice;
  installEvent = null; emit();
  return outcome === 'accepted';
}
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
