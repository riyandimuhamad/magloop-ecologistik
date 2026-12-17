import { Link } from 'react-router-dom';
import { Badge } from '../../components/ui';
import { FLAGS, PICKUP_STATUS, kg, tanggalJemput } from './status';

/** Satu baris penjemputan untuk daftar. sub = teks kedua (mis. driver / alamat). */
export default function PickupRow({ p, sub, showFlags = false }) {
  const st = PICKUP_STATUS[p.status];
  return (
    <li>
      <Link to={`/app/jemput/${p.id}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-4 transition hover:bg-sand/50 sm:px-5">
        <span className="min-w-0">
          <span className="block font-semibold text-ink">{p.site_name}</span>
          <span className="block text-sm text-muted">{tanggalJemput(p)}{sub ? ` · ${sub}` : ''}</span>
          {showFlags && p.flags?.length > 0 && <span className="mt-1 block text-xs font-semibold text-[#9A3412]">{p.flags.map((f) => FLAGS[f] || f).join(' · ')}</span>}
        </span>
        <span className="flex items-center gap-3">
          {p.weight_kg != null && <span className="font-mono text-sm text-ink">{kg(p.weight_kg)}{p.grade ? ` · ${p.grade}` : ''}</span>}
          <Badge tone={st.tone}>{st.label}</Badge>
        </span>
      </Link>
    </li>
  );
}

export function PickupList({ items, sub, showFlags, empty }) {
  if (!items?.length) return empty || null;
  return <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white/80">{items.map((p) => <PickupRow key={p.id} p={p} sub={sub?.(p)} showFlags={showFlags} />)}</ul>;
}
