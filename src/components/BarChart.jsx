import { useState } from 'react';

const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });

/** Angka sumbu yang "bulat": 0, 50, 100… */
function niceMax(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v);
}

/**
 * Grafik batang satu seri (mis. kg per bulan). Satu warna, tanpa legenda; nilai muncul saat batang disorot
 * atau difokus dengan keyboard. Sertakan tabel data di halaman sebagai alternatif.
 */
export default function BarChart({ data, unit = '', label, height = 220 }) {
  const [hover, setHover] = useState(null);
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const ticks = [0, 0.5, 1].map((f) => f * max);
  const peak = data.reduce((b, d, i) => (d.value > (data[b]?.value ?? -1) ? i : b), 0);
  return (
    <figure className="m-0" aria-label={label}>
      <div className="flex gap-3">
        <div className="relative w-12 shrink-0 text-right text-[11px] text-muted" style={{ height }} aria-hidden="true">
          {ticks.map((t) => <span key={t} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(t / max) * 100}%` }}>{nf.format(t)}</span>)}
        </div>
        <div className="relative flex-1">
          <div className="absolute inset-0" style={{ height }} aria-hidden="true">
            {ticks.map((t) => <div key={t} className={`absolute inset-x-0 border-t ${t === 0 ? 'border-ink/40' : 'border-line/70'}`} style={{ bottom: `${(t / max) * 100}%` }} />)}
          </div>
          <ul className="relative flex items-end gap-[2px]" style={{ height }}>
            {data.map((d, i) => {
              const h = (d.value / max) * 100;
              const on = hover === i;
              return (
                <li key={d.key} className="relative flex h-full flex-1 items-end justify-center">
                  <button type="button" className="group flex h-full w-full items-end justify-center focus:outline-none"
                    onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                    aria-label={`${d.full || d.label}: ${nf.format(d.value)} ${unit}`}>
                    <span className={`block w-full max-w-10 rounded-t-[4px] transition-colors ${on ? 'bg-moss' : 'bg-forest'} group-focus-visible:ring-2 group-focus-visible:ring-ochre`}
                      style={{ height: d.value > 0 ? `max(${h}%, 2px)` : 0 }} />
                  </button>
                  {i === peak && d.value > 0 && !on && (
                    <span className="pointer-events-none absolute -translate-y-full pb-1 font-mono text-[11px] text-ink" style={{ bottom: `${h}%` }} aria-hidden="true">{nf.format(d.value)}</span>
                  )}
                  {on && (
                    <span role="status" className={`pointer-events-none absolute z-10 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs text-paper shadow-lg ring-2 ring-paper ${h > 60 ? '' : '-translate-y-full'} ${i >= data.length - 2 ? 'right-0' : i < 2 ? 'left-0' : ''}`}
                      style={h > 60 ? { top: `calc(${100 - h}% + 8px)` } : { bottom: `calc(${h}% + 6px)` }}>
                      <span className="block text-paper/70">{d.full || d.label}</span>
                      <span className="font-semibold">{nf.format(d.value)} {unit}</span>{d.note ? <span className="block text-paper/70">{d.note}</span> : null}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          <ol className="mt-2 flex gap-[2px] text-center text-[11px] text-muted" aria-hidden="true">
            {data.map((d, i) => <li key={d.key} className="flex-1 truncate">{data.length > 14 && i % 2 ? '' : d.label}</li>)}
          </ol>
        </div>
      </div>
    </figure>
  );
}
