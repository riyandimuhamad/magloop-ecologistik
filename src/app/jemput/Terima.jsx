import { supabase } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { Empty, Notice, PageHeader, Spinner } from '../../components/ui';
import { PickupList } from './PickupRow';

/** Operator rumah maggot: setoran terkonfirmasi yang menunggu diterima, dan yang sudah diterima. */
export default function Terima() {
  const list = useLoad(() => supabase.from('pickup_cards')
    .select('id,site_name,status,kind,scheduled_date,scheduled_time,weight_kg,grade,driver_name,flags,received_at')
    .in('status', ['dikonfirmasi', 'diterima']).order('scheduled_date', { ascending: false }).limit(200), []);
  const items = list.data || [];
  const waiting = items.filter((p) => p.status === 'dikonfirmasi');
  const done = items.filter((p) => p.status === 'diterima');
  return (
    <>
      <PageHeader title="Terima setoran" lead="Timbang ulang setiap setoran yang tiba. Selisih lebih dari 10% ditandai untuk ditinjau admin." />
      {list.error && <Notice tone="error">{list.error}</Notice>}
      {list.loading ? <Spinner /> : (
        <div className="space-y-10">
          <section>
            <h2 className="mb-3 font-display text-xl font-bold text-ink">Menunggu diterima <span className="font-sans text-base font-medium text-muted">({waiting.length})</span></h2>
            <PickupList items={waiting} sub={(p) => p.driver_name} empty={<Empty title="Tidak ada setoran menunggu">Setoran muncul di sini setelah dapur mengonfirmasi beratnya.</Empty>} />
          </section>
          {done.length > 0 && <section><h2 className="mb-3 font-display text-xl font-bold text-ink">Sudah diterima</h2><PickupList items={done} showFlags /></section>}
        </div>
      )}
    </>
  );
}
