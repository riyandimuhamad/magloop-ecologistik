import { applyUpdate, useUpdateReady } from '../lib/pwa';

/** Muncul saat versi baru aplikasi sudah diunduh. Dimuat ulang hanya bila pengguna setuju. */
export default function UpdatePrompt() {
  const ready = useUpdateReady();
  if (!ready) return null;
  return (
    <div role="status" className="print:hidden fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-paper shadow-lg">
      <span>Versi baru Magloop siap.</span>
      <button type="button" onClick={applyUpdate} className="rounded-full bg-ochre px-4 py-1.5 font-semibold text-ink hover:bg-[#e6b75a]">Muat ulang</button>
    </div>
  );
}
