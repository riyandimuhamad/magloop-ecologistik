import { useEffect, useRef } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { useLoad } from '../../lib/useLoad';
import { cacheGet, cacheSet, isNetworkError } from '../../lib/offline';
import { useQueue } from '../../lib/queue';
import { tanggal } from '../../lib/format';
import { Empty, Notice, PageHeader, Spinner } from '../../components/ui';
import { PickupList } from './PickupRow';
import { QueuePanel } from './Antrean';
import { isoDate } from './status';

/**
 * Muat tugas driver. Saat online, daftar + sidik QR disimpan di perangkat; saat sinyal hilang,
 * daftar terakhir dipakai supaya driver tetap bisa membuka tugas dan menimbang.
 */
async function loadTasks(uid) {
  const fromCache = () => { const c = cacheGet(`tugas:${uid}`); return c && { data: { rows: c.value, cachedAt: c.at } }; };
  if (!navigator.onLine && fromCache()) return fromCache();
  const r = await supabase.from('pickup_cards').select('*')
    .order('scheduled_date').order('scheduled_time', { ascending: true, nullsFirst: false }).limit(300);
  if (!r.error) {
    cacheSet(`tugas:${uid}`, r.data);
    const h = await supabase.rpc('my_task_qr_hashes');
    if (!h.error) cacheSet(`qr:${uid}`, Object.fromEntries((h.data || []).map((x) => [x.pickup_id, x.qr_hash])));
    return { data: { rows: r.data, cachedAt: null } };
  }
  return (isNetworkError(r.error) && fromCache()) || r;
}

/** Driver: tugas hari ini (dan yang terlewat), lalu yang akan datang, lalu riwayat. */
export default function Tugas() {
  const { profile } = useAuth();
  const queue = useQueue(profile.id);
  const list = useLoad(() => loadTasks(profile.id), [profile.id]);
  // Muat ulang setelah antrean berkurang (setoran tersimpan baru saja terkirim).
  const reload = list.reload;
  const prev = useRef(queue.length);
  useEffect(() => { if (queue.length < prev.current) reload(); prev.current = queue.length; }, [queue.length, reload]);

  const today = isoDate();
  const queued = new Set(queue.map((q) => q.pickup_id));
  const items = (list.data?.rows || []).filter((p) => !queued.has(p.id));
  const active = ['dijadwalkan', 'dalam_perjalanan'];
  const now = items.filter((p) => active.includes(p.status) && p.scheduled_date <= today);
  const later = items.filter((p) => active.includes(p.status) && p.scheduled_date > today);
  const past = items.filter((p) => !active.includes(p.status)).reverse();
  const addr = (p) => `${p.site_address}${p.site_city ? `, ${p.site_city}` : ''}`;
  return (
    <>
      <PageHeader title="Tugas jemput" lead="Urut sesuai jam. Di lokasi: pindai QR, timbang, foto, kirim. Tetap bisa tanpa sinyal." />
      {list.error && <Notice tone="error">{list.error}</Notice>}
      {list.data?.cachedAt && <Notice tone="warn" className="mb-6">Tanpa sinyal: menampilkan daftar terakhir dari {tanggal(list.data.cachedAt, true)}. Tugas baru dari admin muncul setelah online.</Notice>}
      {list.loading && !list.data ? <Spinner /> : (
        <div className="space-y-10">
          <QueuePanel userId={profile.id} />
          <section>
            <h2 className="mb-3 font-display text-xl font-bold text-ink">Hari ini <span className="font-sans text-base font-medium text-muted">({now.length})</span></h2>
            <PickupList items={now} sub={addr} empty={<Empty title="Tidak ada tugas hari ini">Tugas baru muncul setelah admin menugaskan Anda.</Empty>} />
          </section>
          {later.length > 0 && <section><h2 className="mb-3 font-display text-xl font-bold text-ink">Akan datang</h2><PickupList items={later} sub={addr} /></section>}
          {past.length > 0 && <section><h2 className="mb-3 font-display text-xl font-bold text-ink">Riwayat</h2><PickupList items={past} /></section>}
        </div>
      )}
    </>
  );
}
