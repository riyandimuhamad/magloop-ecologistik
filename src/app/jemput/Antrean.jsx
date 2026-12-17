import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card } from '../../components/ui';
import { useOnline } from '../../lib/offline';
import { removeFromQueue, retryItem, syncQueue, useQueue } from '../../lib/queue';
import { tanggal } from '../../lib/format';
import { kg } from './status';

/**
 * Pita di atas halaman aplikasi: status sinyal + setoran yang menunggu dikirim.
 * Untuk driver juga menjalankan pengiriman otomatis: saat dibuka, saat sinyal kembali, dan tiap menit.
 */
export function QueueBar({ userId, isDriver }) {
  const online = useOnline();
  const items = useQueue(isDriver ? userId : null);
  const pending = items.filter((i) => !i.error).length;
  const failed = items.length - pending;

  useEffect(() => {
    if (!isDriver || !online || !pending) return undefined;
    syncQueue(userId);
    const t = setInterval(() => syncQueue(userId), 60_000);
    return () => clearInterval(t);
  }, [isDriver, online, pending, userId]);

  if (online && !items.length) return null;
  const tone = !online ? 'bg-ink text-paper' : failed ? 'bg-[#FBEEE9] text-[#7A2E17]' : 'bg-[#FBF1D9] text-[#6B4A0E]';
  return (
    <div role="status" className={`print:hidden flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm sm:px-8 lg:px-12 ${tone}`}>
      <span className="inline-flex items-center gap-2 font-semibold">
        <span className={`h-2 w-2 rounded-full ${online ? 'bg-leaf' : 'bg-ochre'}`} aria-hidden="true" />
        {online ? 'Online' : 'Tanpa sinyal'}
      </span>
      {!online && <span className={pending ? '' : 'opacity-80'}>{isDriver ? 'Tugas dan timbang tetap bisa; setoran dikirim otomatis saat sinyal kembali.' : 'Data yang tampil mungkin belum terbaru.'}</span>}
      {pending > 0 && <span>{pending} setoran tersimpan di perangkat{online ? ', sedang dikirim…' : '.'}</span>}
      {failed > 0 && <Link to="/app/tugas#antrean" className="font-semibold underline underline-offset-4">{failed} setoran gagal terkirim, lihat</Link>}
    </div>
  );
}

/** Daftar setoran di perangkat (halaman Tugas): bisa dikirim sekarang, dicoba ulang, atau dibuang. */
export function QueuePanel({ userId }) {
  const online = useOnline();
  const items = useQueue(userId);
  const [busy, setBusy] = useState(false);
  if (!items.length) return null;
  const send = async () => { setBusy(true); await syncQueue(userId); setBusy(false); };
  const discard = async (it) => {
    if (window.confirm(`Buang setoran ${it.site_name} (${it.grade === 'C' ? 'tidak diangkut' : kg(it.weight)})? Data dan foto di perangkat ini akan dihapus.`)) await removeFromQueue(it.id);
  };
  return (
    <section id="antrean" aria-labelledby="judul-antrean">
      <Card className="border-ochre/60 bg-[#FBF6EA]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="judul-antrean" className="font-display text-xl font-bold text-ink">Tersimpan di perangkat ({items.length})</h2>
            <p className="mt-1 text-sm text-muted">Belum sampai di server. Jangan hapus data browser atau keluar dari akun sampai terkirim.</p>
          </div>
          <Button size="sm" busy={busy} disabled={!online} onClick={send}>{online ? 'Kirim sekarang' : 'Menunggu sinyal'}</Button>
        </div>
        <ul className="mt-4 divide-y divide-line">
          {items.map((it) => (
            <li key={it.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <Link to={`/app/jemput/${it.pickup_id}`} className="font-semibold text-ink underline-offset-4 hover:underline">{it.site_name}</Link>
                <p className="text-sm text-muted">{it.grade === 'C' ? 'Tidak diangkut (C)' : `${kg(it.weight)} · nilai ${it.grade}`} · {it.blobs?.length || 0} foto · ditimbang {tanggal(it.captured_at, true)}</p>
                {it.error && <p className="mt-1 text-sm font-medium text-[#7A2E17]">Ditolak server: {it.error}</p>}
              </div>
              {it.error && (
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => retryItem(it)}>Coba lagi</Button>
                  <Button size="sm" variant="danger" onClick={() => discard(it)}>Buang</Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
