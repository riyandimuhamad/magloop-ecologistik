import { supabase } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { Empty, Notice, PageHeader, Spinner } from '../../components/ui';
import { PickupList } from './PickupRow';
import { isoDate } from './status';

/** Driver: tugas hari ini (dan yang terlewat), lalu yang akan datang, lalu riwayat. */
export default function Tugas() {
  const list = useLoad(() => supabase.from('pickup_cards')
    .select('id,site_name,site_address,site_city,status,kind,scheduled_date,scheduled_time,weight_kg,grade,flags')
    .order('scheduled_date').order('scheduled_time', { ascending: true, nullsFirst: false }).limit(300), []);
  const today = isoDate();
  const items = list.data || [];
  const active = ['dijadwalkan', 'dalam_perjalanan'];
  const now = items.filter((p) => active.includes(p.status) && p.scheduled_date <= today);
  const later = items.filter((p) => active.includes(p.status) && p.scheduled_date > today);
  const past = items.filter((p) => !active.includes(p.status)).reverse();
  const addr = (p) => `${p.site_address}${p.site_city ? `, ${p.site_city}` : ''}`;
  return (
    <>
      <PageHeader title="Tugas jemput" lead="Urut sesuai jam. Di lokasi: pindai QR, timbang, foto, kirim." />
      {list.error && <Notice tone="error">{list.error}</Notice>}
      {list.loading ? <Spinner /> : (
        <div className="space-y-10">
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
