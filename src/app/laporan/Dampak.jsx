import { supabase } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import BarChart from '../../components/BarChart';
import { Notice, PageHeader, Spinner } from '../../components/ui';
import { monthLong, monthShort, num } from './util';

/** Dapur: kilogram sisa dapur yang tidak berakhir di TPA, 12 bulan terakhir. */
export default function Dampak() {
  const r = useLoad(() => supabase.rpc('my_impact'), []);
  const d = r.data;
  const months = d?.months || [];
  const last = months[months.length - 1];
  return (
    <>
      <PageHeader title="Dampak dapur Anda" lead="Sisa dapur yang dijemput Magloop dan diolah menjadi pakan maggot serta pupuk, bukan dibuang ke TPA." />
      {r.error && <Notice tone="error">{r.error}</Notice>}
      {r.loading ? <Spinner /> : d && (
        <>
          <dl className="mb-8 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3">
            <div className="bg-forest p-5 text-paper"><dt className="text-sm text-paper/70">Total dialihkan dari TPA</dt><dd className="mt-1 font-display text-4xl font-bold">{num(d.total_kg)}<span className="ml-1.5 text-lg font-medium text-paper/70">kg</span></dd>{d.since && <dd className="text-xs text-paper/70">sejak {monthLong(d.since)}</dd>}</div>
            <div className="bg-paper p-5"><dt className="text-sm text-muted">Bulan ini</dt><dd className="mt-1 font-display text-4xl font-bold text-ink">{num(last?.kg)}<span className="ml-1.5 text-lg font-medium text-muted">kg</span></dd></div>
            <div className="bg-paper p-5"><dt className="text-sm text-muted">Setoran terkonfirmasi</dt><dd className="mt-1 font-display text-4xl font-bold text-ink">{num(d.total_pickups)}</dd></div>
          </dl>
          <section className="rounded-2xl border border-line bg-white/80 p-5 sm:p-6">
            <h2 className="font-display text-xl font-bold text-ink">12 bulan terakhir</h2>
            <p className="mb-6 text-sm text-muted">Berat timbang setoran yang sudah dikonfirmasi.</p>
            <BarChart label="Kilogram dialihkan per bulan" unit="kg"
              data={months.map((m) => ({ key: m.m, label: monthShort(m.m), full: monthLong(m.m), value: Number(m.kg), note: `${m.pickups} setoran` }))} />
            <details className="mt-6 text-sm">
              <summary className="cursor-pointer font-semibold text-forest">Lihat sebagai tabel</summary>
              <table className="mt-3 w-full">
                <thead className="text-left text-muted"><tr><th className="py-2 font-medium">Bulan</th><th className="py-2 text-right font-medium">Setoran</th><th className="py-2 text-right font-medium">Kg</th></tr></thead>
                <tbody className="divide-y divide-line">{months.map((m) => <tr key={m.m}><td className="py-2">{monthLong(m.m)}</td><td className="py-2 text-right font-mono">{m.pickups}</td><td className="py-2 text-right font-mono">{num(m.kg)}</td></tr>)}</tbody>
              </table>
            </details>
          </section>
          <p className="mt-6 text-xs text-muted">Angka ini hanya berat yang ditimbang dan Anda konfirmasi. Setoran bernilai C (tidak diangkut) tidak dihitung.</p>
        </>
      )}
    </>
  );
}
