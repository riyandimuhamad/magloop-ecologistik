import { useEffect, useState } from 'react';
import { rupiah } from '../../lib/coinRules';
import { tanggal } from '../../lib/format';
import { formatPhone } from '../../lib/phone';
import { Badge } from '../../components/ui';
import { ORDER_EVENT, ORDER_STATUS, ORDER_STEPS, kgText, orderNo } from './status';
import { proofUrl } from './proof';

export function OrderBadge({ status }) {
  const s = ORDER_STATUS[status] || { label: status };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export function Steps({ status }) {
  const cur = ORDER_STATUS[status]?.step ?? -1;
  if (cur < 0) return null;
  return (
    <ol className="mb-6 grid grid-cols-6 gap-1 text-[11px] sm:text-xs" aria-label="Tahap pesanan">
      {ORDER_STEPS.map((s, i) => (
        <li key={s} className="text-center" aria-current={i === cur ? 'step' : undefined}>
          <span className={`block h-1.5 rounded-full ${i <= cur ? 'bg-forest' : 'bg-line'}`} />
          <span className={`mt-1.5 block ${i === cur ? 'font-semibold text-ink' : 'text-muted'}`}>{s}</span>
        </li>
      ))}
    </ol>
  );
}

export function Items({ o }) {
  return (
    <div>
      <ul className="divide-y divide-line text-sm">
        {(o.items || []).map((it, i) => (
          <li key={i} className="flex justify-between gap-3 py-2">
            <span>{it.qty} × {it.name} <span className="text-muted">({kgText(it.pack_kg)})</span></span>
            <span className="font-mono">{rupiah(it.price_rp * it.qty)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-2 space-y-1 border-t border-line pt-3 text-sm">
        <div className="flex justify-between"><dt className="text-muted">Subtotal · {kgText(o.kg_total)}</dt><dd className="font-mono">{rupiah(o.subtotal_rp)}</dd></div>
        <div className="flex justify-between"><dt className="text-muted">Ongkir</dt><dd className="font-mono">{o.shipping_rp == null ? 'dihitung tim' : rupiah(o.shipping_rp)}</dd></div>
        <div className="flex justify-between text-base"><dt className="font-semibold text-ink">Total</dt><dd className="font-display text-xl font-bold text-ink">{rupiah(o.total_rp ?? o.subtotal_rp)}</dd></div>
      </dl>
    </div>
  );
}

export function Address({ o }) {
  return (
    <p className="text-sm text-ink">
      <span className="font-semibold">{o.petani_name}{o.petani_org ? ` · ${o.petani_org}` : ''}</span><br />
      {o.address}, {o.city}<br />
      <a className="text-forest underline-offset-4 hover:underline" href={`https://wa.me/${o.phone}`} target="_blank" rel="noreferrer">WA {formatPhone(o.phone)}</a>
    </p>
  );
}

export function ProofImage({ path }) {
  const [url, setUrl] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let live = true;
    proofUrl(path).then((u) => live && setUrl(u)).catch(() => live && setErr('Bukti tidak bisa dimuat.'));
    return () => { live = false; };
  }, [path]);
  if (!path) return null;
  if (err) return <p className="text-sm text-[#9A3412]">{err}</p>;
  return url ? (
    <a href={url} target="_blank" rel="noreferrer" className="block">
      <img src={url} alt="Bukti transfer" className="max-h-80 rounded-xl border border-line object-contain" />
    </a>
  ) : <p className="text-sm text-muted">Memuat bukti…</p>;
}

export function Timeline({ events }) {
  if (!events?.length) return null;
  return (
    <ol className="space-y-2 text-sm">
      {events.map((e) => (
        <li key={e.id} className="flex flex-wrap gap-x-3">
          <span className="w-36 shrink-0 text-muted">{tanggal(e.at)}</span>
          <span className="text-ink">{e.note?.startsWith('Bukti ditolak') ? e.note : `${ORDER_EVENT[e.status] || e.status}${e.note ? ` · ${e.note}` : ''}`}</span>
        </li>
      ))}
    </ol>
  );
}

export function OrderTitle({ o }) {
  return <>{orderNo(o.no)} <span className="font-sans text-base font-medium text-muted">· {tanggal(o.created_at)}</span></>;
}
