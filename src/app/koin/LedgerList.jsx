import { Link } from 'react-router-dom';
import { tanggal } from '../../lib/format';
import { KIND, nf, signed } from './ledger';

function detail(l) {
  if (l.pickup_id) return `${nf.format(l.weight_kg)} kg × ${nf.format(l.gc_per_kg)} GC/kg`;
  return l.reason || '';
}

/** Daftar baris buku besar, terbaru di atas. */
export default function LedgerList({ rows, linkPickup = true }) {
  if (!rows?.length) return <p className="text-muted">Belum ada catatan.</p>;
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white/80">
      {rows.map((l) => {
        const body = (
          <>
            <span className="min-w-0">
              <span className="block font-medium text-ink">{KIND[l.kind]}</span>
              <span className="block truncate text-sm text-muted">{tanggal(l.created_at)}{detail(l) ? ` · ${detail(l)}` : ''}</span>
            </span>
            <span className={`shrink-0 font-mono font-semibold ${Number(l.amount) > 0 ? 'text-[#2F6B2A]' : 'text-[#9A3412]'}`}>{signed(l.amount)}</span>
          </>
        );
        const cls = 'flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5';
        return <li key={l.id}>{linkPickup && l.pickup_id ? <Link to={`/app/jemput/${l.pickup_id}`} className={`${cls} hover:bg-sand/50`}>{body}</Link> : <div className={cls}>{body}</div>}</li>;
      })}
    </ul>
  );
}
