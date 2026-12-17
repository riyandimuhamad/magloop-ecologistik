import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, pesanGalat } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { tanggal } from '../../lib/format';
import { Button, Card, Field, Input, Notice, PageHeader, Select, Spinner } from '../../components/ui';
import { kg } from '../jemput/status';
import { orderNo } from '../pesanan/status';

const KIND = { panen: 'Panen', pesanan: 'Pesanan', pesanan_batal: 'Pesanan batal', koreksi: 'Koreksi' };

async function loadMoves() {
  const m = await supabase.from('stock_moves').select('*').order('created_at', { ascending: false }).limit(200);
  if (m.error) return m;
  const bIds = [...new Set(m.data.map((x) => x.batch_id).filter(Boolean))];
  const oIds = [...new Set(m.data.map((x) => x.order_id).filter(Boolean))];
  const [b, o] = await Promise.all([
    bIds.length ? supabase.from('batches').select('id,no').in('id', bIds) : { data: [] },
    oIds.length ? supabase.from('orders').select('id,no').in('id', oIds) : { data: [] },
  ]);
  const bn = Object.fromEntries((b.data || []).map((x) => [x.id, x.no]));
  const on = Object.fromEntries((o.data || []).map((x) => [x.id, x.no]));
  return { data: m.data.map((x) => ({ ...x, batchNo: bn[x.batch_id], orderNo: on[x.order_id] })) };
}

function Adjust({ onDone }) {
  const [f, setF] = useState({ item: 'kasgot', dir: '-', kg: '', reason: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const go = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    const { error } = await supabase.rpc('adjust_stock', { p_item: f.item, p_kg: Number(`${f.dir}${f.kg}`), p_reason: f.reason });
    setBusy(false);
    if (error) return setErr(pesanGalat(error));
    setF({ ...f, kg: '', reason: '' }); onDone();
  };
  return (
    <Card as="form" onSubmit={go} className="space-y-4">
      <p className="font-display text-lg font-bold text-ink">Koreksi stok</p>
      <p className="text-sm text-muted">Untuk susut, rusak, dipakai sendiri, atau selisih hitung. Tercatat permanen beserta alasannya.</p>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Jenis">{(a) => <Select {...a} value={f.item} onChange={set('item')}><option value="kasgot">Kasgot</option><option value="larva">Larva</option></Select>}</Field>
        <Field label="Arah">{(a) => <Select {...a} value={f.dir} onChange={set('dir')}><option value="-">Kurangi</option><option value="+">Tambah</option></Select>}</Field>
        <Field label="Jumlah (kg)">{(a) => <Input {...a} required type="number" min="0.01" step="0.01" value={f.kg} onChange={set('kg')} />}</Field>
      </div>
      <Field label="Alasan" hint="Minimal 10 huruf.">{(a) => <Input {...a} required minLength={10} maxLength={500} value={f.reason} onChange={set('reason')} />}</Field>
      {err && <Notice tone="error">{err}</Notice>}
      <Button type="submit" busy={busy}>Simpan koreksi</Button>
    </Card>
  );
}

/** Operator & admin: stok kasgot dan larva, dihitung dari riwayat yang tidak bisa diubah. */
export default function Stok() {
  const sum = useLoad(() => supabase.rpc('stock_summary'), []);
  const moves = useLoad(loadMoves, []);
  const [msg, setMsg] = useState('');
  const done = () => { setMsg('Koreksi tersimpan.'); sum.reload(); moves.reload(); };
  return (
    <>
      <PageHeader title="Stok" lead="Stok bukan angka yang diketik: ia jumlah dari setiap panen, pesanan, dan koreksi di bawah." actions={<Link to="/app/batch" className="rounded-full border border-line bg-white px-5 py-2.5 font-semibold text-ink hover:border-forest">Batch & panen</Link>} />
      <dl className="mb-8 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2">
        <div className="bg-paper p-5"><dt className="text-sm text-muted">Kasgot siap jual</dt><dd className="mt-1 font-display text-3xl font-bold text-ink">{sum.loading ? '…' : kg(sum.data?.kasgot)}</dd></div>
        <div className="bg-paper p-5"><dt className="text-sm text-muted">Larva</dt><dd className="mt-1 font-display text-3xl font-bold text-ink">{sum.loading ? '…' : kg(sum.data?.larva)}</dd></div>
      </dl>
      {msg && <Notice tone="ok" className="mb-6">{msg}</Notice>}
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section>
          <h2 className="mb-3 font-display text-xl font-bold text-ink">Riwayat</h2>
          {moves.error && <Notice tone="error">{moves.error}</Notice>}
          {moves.loading ? <Spinner /> : !moves.data?.length ? <p className="text-muted">Belum ada pergerakan stok. Stok bertambah saat batch dipanen.</p> : (
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white/80 text-sm">
              {moves.data.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <span>
                    <span className="block font-medium text-ink">
                      {KIND[m.kind]} {m.item}
                      {m.batchNo && <> · <Link className="text-forest hover:underline" to={`/app/batch/${m.batch_id}`}>batch #{m.batchNo}</Link></>}
                      {m.orderNo && <> · <Link className="text-forest hover:underline" to={`/app/pesanan/${m.order_id}`}>{orderNo(m.orderNo)}</Link></>}
                    </span>
                    <span className="block text-muted">{tanggal(m.created_at)}{m.reason ? ` · ${m.reason}` : ''}</span>
                  </span>
                  <span className={`font-mono font-semibold ${m.kg > 0 ? 'text-[#24461F]' : 'text-[#9A3412]'}`}>{m.kg > 0 ? '+' : '−'}{kg(Math.abs(m.kg))}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <div><Adjust onDone={done} /></div>
      </div>
    </>
  );
}
