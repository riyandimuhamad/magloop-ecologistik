import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { useAuth } from '../../lib/auth';
import { rupiah } from '../../lib/coinRules';
import { tanggal } from '../../lib/format';
import { Empty, Notice, PageHeader, Spinner } from '../../components/ui';
import { OrderBadge } from './OrderParts';
import { kgText, orderNo } from './status';

// Kelompok kerja: apa yang perlu dilakukan siapa.
const GROUPS = [
  { key: 'perlu', label: 'Perlu tindakan', admin: ['baru', 'bukti_dikirim', 'dibayar'], operator: ['dibayar'] },
  { key: 'tunggu', label: 'Menunggu petani', admin: ['dikonfirmasi', 'dikirim'], operator: ['dikirim'] },
  { key: 'selesai', label: 'Selesai & batal', admin: ['diterima', 'dibatalkan'], operator: ['diterima'] },
];

/** Admin & operator: semua pesanan kasgot. Operator hanya melihat yang sudah dibayar (dijaga di database). */
export default function AdminPesanan() {
  const { profile } = useAuth();
  const role = profile.role === 'admin' ? 'admin' : 'operator';
  const list = useLoad(() => supabase.from('order_cards').select('id,no,status,petani_name,petani_org,city,kg_total,total_rp,subtotal_rp,created_at,updated_at').order('created_at').limit(500), []);
  const [tab, setTab] = useState('perlu');
  const all = list.data || [];
  const g = GROUPS.find((x) => x.key === tab);
  const items = all.filter((o) => g[role].includes(o.status));
  if (tab === 'selesai') items.reverse();
  return (
    <>
      <PageHeader title="Pesanan kasgot" lead={role === 'admin'
        ? 'Konfirmasi stok & ongkir, cek bukti transfer, lalu kirim. Yang terlama di atas.'
        : 'Pesanan yang sudah dibayar dan siap dikirim dari rumah maggot.'} />
      <div role="tablist" className="mb-6 flex flex-wrap gap-2">
        {GROUPS.map((x) => {
          const n = all.filter((o) => x[role].includes(o.status)).length;
          return (
            <button key={x.key} type="button" role="tab" aria-selected={tab === x.key} onClick={() => setTab(x.key)}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === x.key ? 'bg-forest text-paper' : 'border border-line bg-white text-ink hover:border-forest'}`}>
              {x.label} <span className="opacity-70">({n})</span>
            </button>
          );
        })}
      </div>
      {list.error && <Notice tone="error" className="mb-6">{list.error}</Notice>}
      {list.loading ? <Spinner /> : !items.length ? <Empty title="Kosong">Tidak ada pesanan di kelompok ini.</Empty> : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white/80">
          {items.map((o) => (
            <li key={o.id}>
              <Link to={`/app/pesanan/${o.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 hover:bg-sand/50 sm:px-5">
                <span>
                  <span className="block font-semibold text-ink">{orderNo(o.no)} · {o.petani_name}{o.petani_org ? ` (${o.petani_org})` : ''}</span>
                  <span className="block text-sm text-muted">{o.city} · {kgText(o.kg_total)} · {rupiah(o.total_rp ?? o.subtotal_rp)}{o.total_rp == null ? ' + ongkir' : ''} · {tanggal(o.created_at)}</span>
                </span>
                <OrderBadge status={o.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
