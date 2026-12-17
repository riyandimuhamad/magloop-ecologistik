import { useState } from 'react';
import { supabase, pesanGalat } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { rupiah } from '../../lib/coinRules';
import { downloadCsv } from '../../lib/csv';
import { tanggal } from '../../lib/format';
import BarChart from '../../components/BarChart';
import { Button, Card, Field, Input, Notice, PageHeader, Spinner } from '../../components/ui';
import { SITE_KINDS } from '../sites';
import { EXPORTS } from './exports';
import { monthLong, monthShort, num, presets } from './util';

function Tile({ label, value, unit, sub }) {
  return (
    <div className="bg-paper p-5 print:p-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 font-display text-3xl font-bold text-ink">{value}{unit && <span className="ml-1.5 text-base font-medium text-muted">{unit}</span>}</dd>
      {sub && <dd className="mt-0.5 text-xs text-muted">{sub}</dd>}
    </div>
  );
}

function Exports({ from, to }) {
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const run = async (x) => {
    setBusy(x.key); setErr('');
    try { downloadCsv(`magloop-${x.key}-${from}_${to}.csv`, await x.run(from, to)); } catch (e) { setErr(pesanGalat(e)); }
    setBusy('');
  };
  return (
    <section className="mt-12 print:hidden">
      <h2 className="font-display text-xl font-bold text-ink">Ekspor CSV</h2>
      <p className="mt-1 text-sm text-muted">Data mentah untuk rentang {tanggal(from, false)} – {tanggal(to, false)}. Terbuka di Excel atau Google Sheets.</p>
      {err && <Notice tone="error" className="mt-4">{err}</Notice>}
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {EXPORTS.map((x) => (
          <li key={x.key} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white/80 p-4">
            <span><span className="block font-semibold text-ink">{x.title}</span><span className="block text-xs text-muted">{x.note}</span></span>
            <Button size="sm" variant="secondary" busy={busy === x.key} onClick={() => run(x)} aria-label={`Unduh CSV ${x.title}`}>Unduh</Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Admin: laporan dampak untuk mitra & pendana. Semua angka dari data tercatat, bisa ditelusuri lewat ekspor. */
export default function Laporan() {
  const P = presets();
  const [range, setRange] = useState({ from: P[0].from, to: P[0].to });
  const [draft, setDraft] = useState(range);
  const rep = useLoad(() => supabase.rpc('impact_report', { p_from: range.from, p_to: range.to }), [range.from, range.to]);
  const r = rep.data;
  const t = r?.totals;
  const apply = (e) => { e.preventDefault(); if (draft.from && draft.to && draft.from <= draft.to) setRange(draft); };
  const months = r?.months || [];
  const ratio = t && t.batch_input > 0 ? Math.round((t.kasgot / t.batch_input) * 100) : null;

  return (
    <>
      <PageHeader title="Laporan dampak" lead="Sisa dapur yang dialihkan dari TPA, produksi, dan perputaran koin. Hanya angka tercatat: berat timbang, panen, dan transaksi."
        actions={<Button variant="secondary" onClick={() => window.print()} className="print:hidden">Cetak / simpan PDF</Button>} />
      <p className="mb-6 hidden text-sm text-muted print:block">Periode {tanggal(range.from, false)} – {tanggal(range.to, false)} · dicetak {tanggal(new Date().toISOString())}</p>

      <form onSubmit={apply} className="mb-8 flex flex-wrap items-end gap-3 print:hidden">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Rentang cepat">
          {P.map((p) => {
            const on = P.find((x) => x.from === range.from && x.to === range.to)?.key === p.key;
            return <button key={p.key} type="button" aria-pressed={on} onClick={() => { setRange(p); setDraft(p); }}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${on ? 'bg-forest text-paper' : 'border border-line bg-white text-ink hover:border-forest'}`}>{p.label}</button>;
          })}
        </div>
        <Field label="Dari">{(a) => <Input {...a} type="date" value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />}</Field>
        <Field label="Sampai">{(a) => <Input {...a} type="date" value={draft.to} min={draft.from} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />}</Field>
        <Button type="submit" variant="secondary">Terapkan</Button>
      </form>

      {rep.error && <Notice tone="error" className="mb-6">{rep.error}</Notice>}
      {rep.loading ? <Spinner /> : t && (
        <>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-4">
            <Tile label="Dialihkan dari TPA" value={num(t.kg)} unit="kg" sub={`${num(t.pickups)} setoran dari ${num(t.sites)} lokasi`} />
            <Tile label="Kasgot dipanen" value={num(t.kasgot)} unit="kg" sub={ratio != null ? `${ratio}% dari berat masuk batch · larva ${num(t.larva)} kg` : `larva ${num(t.larva)} kg`} />
            <Tile label="Kasgot terjual" value={num(t.sold_kg)} unit="kg" sub={`${num(t.orders)} pesanan · ${rupiah(t.sales_rp)}`} />
            <Tile label="Koin ke dapur & driver" value={num(Number(t.gc_dapur) + Number(t.gc_driver))} unit="GC" sub={`${rupiah(t.redeemed_rp)} sudah ditransfer`} />
          </dl>
          {t.rejected > 0 && <p className="mt-3 text-sm text-muted">{num(t.rejected)} setoran bernilai C tidak diangkut dan tidak dihitung.</p>}

          <Card className="mt-8 print:break-inside-avoid">
            <h2 className="font-display text-xl font-bold text-ink">Kilogram dialihkan per bulan</h2>
            <p className="mb-6 text-sm text-muted">Setoran yang sudah dikonfirmasi, menurut tanggal timbang (WIB).</p>
            <BarChart label="Kilogram dialihkan per bulan" unit="kg"
              data={months.map((m) => ({ key: m.m, label: monthShort(m.m), full: monthLong(m.m), value: Number(m.kg), note: `${m.pickups} setoran` }))} />
          </Card>

          <section className="mt-8 print:break-inside-avoid">
            <h2 className="mb-3 font-display text-xl font-bold text-ink">Rincian per bulan</h2>
            <div className="overflow-x-auto rounded-2xl border border-line bg-white/80">
              <table className="w-full text-sm">
                <thead className="text-left text-muted">
                  <tr>{['Bulan', 'Dialihkan (kg)', 'Setoran', 'Lokasi', 'Kasgot (kg)', 'Terjual (kg)', 'Penjualan', 'Koin terbit (GC)', 'Ditransfer'].map((h, i) =>
                    <th key={h} className={`px-4 py-3 font-medium ${i ? 'text-right' : ''}`}>{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-line font-mono">
                  {months.map((m) => (
                    <tr key={m.m}>
                      <td className="px-4 py-2.5 font-sans">{monthLong(m.m)}</td>
                      <td className="px-4 py-2.5 text-right">{num(m.kg)}</td><td className="px-4 py-2.5 text-right">{m.pickups}</td>
                      <td className="px-4 py-2.5 text-right">{m.sites}</td><td className="px-4 py-2.5 text-right">{num(m.kasgot)}</td>
                      <td className="px-4 py-2.5 text-right">{num(m.sold_kg)}</td><td className="px-4 py-2.5 text-right">{rupiah(m.sales_rp)}</td>
                      <td className="px-4 py-2.5 text-right">{num(Number(m.gc_dapur) + Number(m.gc_driver))}</td><td className="px-4 py-2.5 text-right">{rupiah(m.redeemed_rp)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-8 print:break-inside-avoid">
            <h2 className="mb-3 font-display text-xl font-bold text-ink">Per lokasi dapur</h2>
            {!r.sites.length ? <p className="text-muted">Belum ada setoran terkonfirmasi pada rentang ini.</p> : (
              <div className="overflow-x-auto rounded-2xl border border-line bg-white/80">
                <table className="w-full text-sm">
                  <thead className="text-left text-muted"><tr><th className="px-4 py-3 font-medium">Lokasi</th><th className="px-4 py-3 font-medium">Jenis</th><th className="px-4 py-3 font-medium">Kota</th><th className="px-4 py-3 text-right font-medium">Setoran</th><th className="px-4 py-3 text-right font-medium">Dialihkan (kg)</th><th className="px-4 py-3 text-right font-medium">Bagian</th></tr></thead>
                  <tbody className="divide-y divide-line">
                    {r.sites.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-2.5"><span className="font-medium text-ink">{s.name}</span>{s.org ? <span className="text-muted"> · {s.org}</span> : null}</td>
                        <td className="px-4 py-2.5 text-muted">{SITE_KINDS[s.kind] || s.kind}</td><td className="px-4 py-2.5 text-muted">{s.city || '–'}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{s.pickups}</td><td className="px-4 py-2.5 text-right font-mono">{num(s.kg)}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{t.kg > 0 ? `${Math.round((s.kg / t.kg) * 100)}%` : '–'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <p className="mt-8 text-xs text-muted">Catatan metode: berat adalah hasil timbang driver di lokasi (setelah keputusan admin bila ada keberatan). Laporan ini tidak menghitung emisi karbon.</p>
        </>
      )}
      <Exports from={range.from} to={range.to} />
    </>
  );
}
