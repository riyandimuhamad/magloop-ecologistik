import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { supabase, pesanGalat } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { tanggal } from '../../lib/format';
import { Badge, Button, Card, Empty, Field, Input, Notice, PageHeader, Spinner, Textarea } from '../../components/ui';
import { kg, isoDate as todayLocal } from '../jemput/status';

const B_STATUS = { berjalan: ['Berjalan', 'terjadwal'], dipanen: ['Dipanen', 'aktif'], dibatalkan: ['Dibatalkan', 'nonaktif'] };
const BBadge = ({ s }) => <Badge tone={B_STATUS[s][1]}>{B_STATUS[s][0]}</Badge>;
const day = (d) => tanggal(d, false);
const pct = (a, b) => (b > 0 ? `${Math.round((a / b) * 100)}%` : '–');

function NewBatch({ onCreated }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ started: todayLocal(), notes: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (!open) return <Button onClick={() => setOpen(true)}>Mulai batch baru</Button>;
  const go = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    const { data, error } = await supabase.rpc('create_batch', { p_started: f.started, p_notes: f.notes });
    setBusy(false);
    if (error) return setErr(pesanGalat(error));
    onCreated(data);
  };
  return (
    <Card as="form" onSubmit={go} className="mb-8 space-y-4">
      <p className="font-display text-lg font-bold text-ink">Batch baru</p>
      <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
        <Field label="Tanggal mulai">{(a) => <Input {...a} type="date" required value={f.started} max={todayLocal()} onChange={(e) => setF({ ...f, started: e.target.value })} />}</Field>
        <Field label="Catatan" optional>{(a) => <Input {...a} value={f.notes} maxLength={500} placeholder="mis. bak 3, bibit dari panen lalu" onChange={(e) => setF({ ...f, notes: e.target.value })} />}</Field>
      </div>
      {err && <Notice tone="error">{err}</Notice>}
      <div className="flex gap-2"><Button type="submit" busy={busy}>Buat batch</Button><Button variant="ghost" onClick={() => setOpen(false)}>Batal</Button></div>
    </Card>
  );
}

/** Operator: daftar batch biokonversi. */
export function BatchList() {
  const nav = useNavigate();
  const list = useLoad(() => supabase.from('batch_cards').select('*').order('started_on', { ascending: false }).order('no', { ascending: false }).limit(200), []);
  const items = list.data || [];
  const running = items.filter((b) => b.status === 'berjalan');
  const past = items.filter((b) => b.status !== 'berjalan');
  return (
    <>
      <PageHeader title="Batch & panen" lead="Setoran yang sudah diterima dimasukkan ke batch. Saat panen, catat berat kasgot dan larva; stok bertambah otomatis." actions={<Link to="/app/stok" className="rounded-full border border-line bg-white px-5 py-2.5 font-semibold text-ink hover:border-forest">Lihat stok</Link>} />
      <NewBatch onCreated={(id) => nav(`/app/batch/${id}`)} />
      {list.error && <Notice tone="error" className="my-6">{list.error}</Notice>}
      {list.loading ? <Spinner /> : (
        <>
          <h2 className="mb-3 mt-8 font-display text-xl font-bold text-ink">Berjalan <span className="font-sans text-base font-medium text-muted">({running.length})</span></h2>
          {running.length ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {running.map((b) => (
                <Card key={b.id} as={Link} to={`/app/batch/${b.id}`} className="block transition hover:border-forest">
                  <div className="flex items-center justify-between gap-3"><p className="font-display text-xl font-bold text-ink">Batch #{b.no}</p><BBadge s={b.status} /></div>
                  <p className="mt-1 text-sm text-muted">Mulai {day(b.started_on)}{b.notes ? ` · ${b.notes}` : ''}</p>
                  <p className="mt-3 text-ink"><span className="font-display text-2xl font-bold">{kg(b.input_kg)}</span> <span className="text-sm text-muted">dari {b.pickup_count} setoran</span></p>
                </Card>
              ))}
            </div>
          ) : <Empty title="Tidak ada batch berjalan">Mulai batch baru untuk menampung setoran yang sudah diterima.</Empty>}
          {past.length > 0 && (
            <section className="mt-10">
              <h2 className="mb-3 font-display text-xl font-bold text-ink">Riwayat</h2>
              <div className="overflow-x-auto rounded-2xl border border-line bg-white/80">
                <table className="w-full text-sm">
                  <thead className="text-left text-muted"><tr><th className="px-4 py-3 font-medium">Batch</th><th className="px-4 py-3 font-medium">Masuk</th><th className="px-4 py-3 font-medium">Kasgot</th><th className="px-4 py-3 font-medium">Larva</th><th className="px-4 py-3 font-medium">Status</th></tr></thead>
                  <tbody className="divide-y divide-line">
                    {past.map((b) => (
                      <tr key={b.id}>
                        <td className="px-4 py-3"><Link className="font-semibold text-forest hover:underline" to={`/app/batch/${b.id}`}>#{b.no}</Link> <span className="text-muted">{day(b.started_on)}{b.harvested_on ? ` – ${day(b.harvested_on)}` : ''}</span></td>
                        <td className="px-4 py-3 font-mono">{kg(b.input_kg)}</td>
                        <td className="px-4 py-3 font-mono">{b.kasgot_kg == null ? '–' : `${kg(b.kasgot_kg)} (${pct(b.kasgot_kg, b.input_kg)})`}</td>
                        <td className="px-4 py-3 font-mono">{b.larva_kg == null ? '–' : kg(b.larva_kg)}</td>
                        <td className="px-4 py-3"><BBadge s={b.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </>
  );
}

function AddPickups({ batch, onDone }) {
  const free = useLoad(() => supabase.from('pickup_cards').select('id,site_name,dapur_org,dapur_name,received_at,received_weight_kg,weight_kg').eq('status', 'diterima').is('batch_id', null).order('received_at').limit(300), []);
  const [sel, setSel] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const rows = free.data || [];
  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const total = rows.filter((r) => sel.includes(r.id)).reduce((a, r) => a + Number(r.received_weight_kg ?? r.weight_kg ?? 0), 0);
  const go = async () => {
    setBusy(true); setErr('');
    const { error } = await supabase.rpc('add_pickups_to_batch', { p_batch: batch.id, p_pickups: sel });
    setBusy(false);
    if (error) return setErr(pesanGalat(error));
    setSel([]); free.reload(); onDone();
  };
  return (
    <Card>
      <p className="font-display text-lg font-bold text-ink">Setoran belum masuk batch</p>
      {free.error && <Notice tone="error" className="mt-3">{free.error}</Notice>}
      {free.loading ? <Spinner /> : !rows.length ? <p className="mt-2 text-sm text-muted">Semua setoran yang diterima sudah masuk batch.</p> : (
        <>
          <ul className="mt-3 max-h-80 divide-y divide-line overflow-y-auto rounded-xl border border-line">
            {rows.map((r) => (
              <li key={r.id}>
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm hover:bg-sand/50">
                  <input type="checkbox" className="h-4 w-4 accent-[#1f3d2b]" checked={sel.includes(r.id)} onChange={() => toggle(r.id)} />
                  <span className="flex-1">{r.site_name} <span className="text-muted">· {r.dapur_org || r.dapur_name} · {tanggal(r.received_at)}</span></span>
                  <span className="font-mono">{kg(r.received_weight_kg ?? r.weight_kg)}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button size="sm" variant="ghost" onClick={() => setSel(sel.length === rows.length ? [] : rows.map((r) => r.id))}>{sel.length === rows.length ? 'Lepas semua' : 'Pilih semua'}</Button>
            <Button busy={busy} disabled={!sel.length} onClick={go}>Masukkan {sel.length || ''} setoran{sel.length ? ` (${kg(total)})` : ''}</Button>
          </div>
        </>
      )}
      {err && <Notice tone="error" className="mt-3">{err}</Notice>}
    </Card>
  );
}

function Harvest({ b, onDone }) {
  const [f, setF] = useState({ kasgot: '', larva: '', date: todayLocal(), note: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const k = Number(f.kasgot) || 0;
  const go = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    const { error } = await supabase.rpc('harvest_batch', { p_batch: b.id, p_kasgot: Number(f.kasgot), p_larva: Number(f.larva || 0), p_note: f.note, p_date: f.date });
    setBusy(false);
    if (error) return setErr(pesanGalat(error));
    onDone();
  };
  const set = (x) => (e) => setF({ ...f, [x]: e.target.value });
  return (
    <Card as="form" onSubmit={go} className="space-y-4">
      <p className="font-display text-lg font-bold text-ink">Catat panen</p>
      <p className="text-sm text-muted">Timbang hasil panen. Kasgot tidak boleh melebihi berat masuk ({kg(b.input_kg)}). Setelah disimpan, batch ditutup dan stok bertambah.</p>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Kasgot (kg)" hint={k > 0 ? `${pct(k, Number(b.input_kg))} dari berat masuk` : undefined}>{(a) => <Input {...a} required type="number" min="0.01" step="0.01" max={b.input_kg} value={f.kasgot} onChange={set('kasgot')} />}</Field>
        <Field label="Larva (kg)" optional>{(a) => <Input {...a} type="number" min="0" step="0.01" value={f.larva} onChange={set('larva')} />}</Field>
        <Field label="Tanggal panen">{(a) => <Input {...a} required type="date" min={b.started_on} max={todayLocal()} value={f.date} onChange={set('date')} />}</Field>
      </div>
      <Field label="Catatan" optional>{(a) => <Input {...a} value={f.note} maxLength={500} onChange={set('note')} />}</Field>
      {err && <Notice tone="error">{err}</Notice>}
      <Button type="submit" busy={busy} disabled={!Number(b.input_kg)}>Simpan panen</Button>
    </Card>
  );
}

function CancelBatch({ b, onDone }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    const { error } = await supabase.rpc('cancel_batch', { p_batch: b.id, p_reason: reason });
    setBusy(false);
    if (error) return setErr(pesanGalat(error));
    onDone();
  };
  return (
    <details className="rounded-2xl border border-line bg-white/80 p-5">
      <summary className="cursor-pointer font-semibold text-[#9A3412]">Batalkan batch</summary>
      <form onSubmit={go} className="mt-4 space-y-3">
        <p className="text-sm text-muted">Setoran di dalamnya dilepas dan bisa dimasukkan ke batch lain.</p>
        <Field label="Alasan" error={err}>{(a) => <Textarea {...a} required minLength={5} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
        <Button type="submit" variant="danger" busy={busy}>Batalkan batch</Button>
      </form>
    </details>
  );
}

export function BatchDetail() {
  const { id } = useParams();
  const b = useLoad(() => supabase.from('batch_cards').select('*').eq('id', id).maybeSingle(), [id]);
  const ps = useLoad(() => supabase.from('pickup_cards').select('id,site_name,dapur_org,dapur_name,received_at,received_weight_kg,weight_kg,grade').eq('batch_id', id).order('received_at'), [id]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  if (b.loading) return <Spinner />;
  const x = b.data;
  if (!x) return <Empty title="Batch tidak ditemukan" />;
  const open = x.status === 'berjalan';
  const reload = (m) => () => { setMsg(m); b.reload(); ps.reload(); };
  const remove = async (pid) => {
    setErr('');
    const { error } = await supabase.rpc('remove_pickup_from_batch', { p_pickup: pid });
    if (error) return setErr(pesanGalat(error));
    reload('Setoran dikeluarkan dari batch.')();
  };
  return (
    <>
      <Link to="/app/batch" className="text-sm font-semibold text-forest hover:underline">← Semua batch</Link>
      <div className="mb-6 mt-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold text-ink">Batch #{x.no}</h1>
        <BBadge s={x.status} />
      </div>
      {msg && <Notice tone="ok" className="mb-6">{msg}</Notice>}
      {err && <Notice tone="error" className="mb-6">{err}</Notice>}
      <dl className="mb-6 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-4">
        <div className="bg-paper p-4"><dt className="text-sm text-muted">Mulai</dt><dd className="mt-1 font-semibold text-ink">{day(x.started_on)}</dd></div>
        <div className="bg-paper p-4"><dt className="text-sm text-muted">Berat masuk</dt><dd className="mt-1 font-display text-2xl font-bold text-ink">{kg(x.input_kg)}</dd><dd className="text-xs text-muted">{x.pickup_count} setoran</dd></div>
        <div className="bg-paper p-4"><dt className="text-sm text-muted">Kasgot</dt><dd className="mt-1 font-display text-2xl font-bold text-ink">{x.kasgot_kg == null ? '–' : kg(x.kasgot_kg)}</dd>{x.kasgot_kg != null && <dd className="text-xs text-muted">{pct(x.kasgot_kg, x.input_kg)} dari berat masuk</dd>}</div>
        <div className="bg-paper p-4"><dt className="text-sm text-muted">Larva</dt><dd className="mt-1 font-display text-2xl font-bold text-ink">{x.larva_kg == null ? '–' : kg(x.larva_kg)}</dd></div>
      </dl>
      {x.notes && <p className="mb-4 text-sm text-muted">Catatan: {x.notes}</p>}
      {x.harvest_note && <p className="mb-4 text-sm text-muted">{x.status === 'dibatalkan' ? 'Alasan batal' : 'Catatan panen'}: {x.harvest_note}</p>}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <p className="font-display text-lg font-bold text-ink">Setoran di batch ini</p>
          {ps.error && <Notice tone="error" className="mt-3">{ps.error}</Notice>}
          {!ps.data?.length ? <p className="mt-2 text-sm text-muted">Belum ada setoran.</p> : (
            <ul className="mt-3 divide-y divide-line text-sm">
              {ps.data.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5">
                  <span className="flex-1"><Link to={`/app/jemput/${p.id}`} className="font-medium text-ink hover:underline">{p.site_name}</Link> <span className="text-muted">· {p.dapur_org || p.dapur_name} · nilai {p.grade}</span></span>
                  <span className="font-mono">{kg(p.received_weight_kg ?? p.weight_kg)}</span>
                  {open && <Button size="sm" variant="ghost" onClick={() => remove(p.id)} aria-label={`Keluarkan ${p.site_name}`}>Keluarkan</Button>}
                </li>
              ))}
            </ul>
          )}
        </Card>
        {open && <AddPickups key={x.pickup_count} batch={x} onDone={reload('Setoran dimasukkan ke batch.')} />}
      </div>
      {open && (
        <div className="mt-6 space-y-6">
          <Harvest b={x} onDone={reload('Panen tercatat; stok kasgot bertambah.')} />
          <CancelBatch b={x} onDone={reload('Batch dibatalkan.')} />
        </div>
      )}
    </>
  );
}
