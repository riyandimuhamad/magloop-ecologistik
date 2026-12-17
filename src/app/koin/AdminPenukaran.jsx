import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, pesanGalat } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { ROLE_LABEL } from '../../lib/auth';
import { rupiah } from '../../lib/coinRules';
import { tanggal } from '../../lib/format';
import { Badge, Button, Card, Field, Input, Notice, PageHeader, Spinner } from '../../components/ui';
import { METHOD, RED_STATUS, gcText } from './ledger';

async function loadAll() {
  const r = await supabase.from('redemptions').select('*').order('created_at', { ascending: false }).limit(300);
  if (r.error) return r;
  const ids = [...new Set((r.data || []).map((x) => x.user_id))];
  const p = ids.length ? await supabase.from('profiles').select('id,full_name,org_name,role,phone').in('id', ids) : { data: [] };
  const by = Object.fromEntries((p.data || []).map((x) => [x.id, x]));
  return { data: (r.data || []).map((x) => ({ ...x, who: by[x.user_id] })), error: p.error };
}

function Copy({ text }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" onClick={() => navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); })}
      className="ml-2 rounded-md px-1.5 text-xs font-semibold text-forest hover:bg-sand">{done ? 'Tersalin' : 'Salin'}</button>
  );
}

function Pending({ r, onDone }) {
  const [mode, setMode] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async () => {
    setBusy(true); setErr('');
    const { error } = await supabase.rpc('process_redemption', { p_id: r.id, p_action: mode, p_ref: mode === 'bayar' ? text : null, p_reason: mode === 'tolak' ? text : null });
    setBusy(false);
    if (error) return setErr(pesanGalat(error));
    onDone(mode === 'bayar' ? `Ditandai sudah ditransfer: ${rupiah(r.rupiah)} ke ${r.who?.full_name || 'pengguna'}.` : 'Penukaran ditolak; koin dikembalikan ke saldo pengguna.');
  };
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-display text-2xl font-bold text-ink">{rupiah(r.rupiah)} <span className="font-sans text-base font-medium text-muted">· {gcText(r.gc)} × {rupiah(r.rp_per_gc)}</span></p>
          <p className="mt-1 text-sm text-muted">
            <Link to={`/app/admin/saldo/${r.user_id}`} className="font-semibold text-ink underline-offset-4 hover:underline">{r.who?.full_name || '–'}</Link>
            {r.who?.org_name ? ` · ${r.who.org_name}` : ''} · {ROLE_LABEL[r.who?.role] || ''} · diajukan {tanggal(r.created_at)}
          </p>
        </div>
        <Badge tone="menunggu">Menunggu transfer</Badge>
      </div>
      <dl className="mt-4 grid gap-3 rounded-xl bg-sand/60 p-4 text-sm sm:grid-cols-3">
        <div><dt className="text-muted">{METHOD[r.method]}</dt><dd className="font-semibold text-ink">{r.provider}</dd></div>
        <div><dt className="text-muted">Nomor</dt><dd className="font-mono font-semibold text-ink">{r.account_no}<Copy text={r.account_no} /></dd></div>
        <div><dt className="text-muted">Atas nama</dt><dd className="font-semibold text-ink">{r.account_name}</dd></div>
      </dl>
      {mode ? (
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <Field label={mode === 'bayar' ? 'Nomor referensi transfer' : 'Alasan penolakan'} error={err} className="min-w-64 flex-1">
            {(a) => <Input {...a} autoFocus value={text} onChange={(e) => setText(e.target.value)} maxLength={mode === 'bayar' ? 120 : 500} placeholder={mode === 'bayar' ? 'dari bukti transfer' : 'terlihat oleh pengguna'} />}
          </Field>
          <Button busy={busy} variant={mode === 'tolak' ? 'danger' : 'primary'} onClick={go}>{mode === 'bayar' ? 'Simpan: sudah ditransfer' : 'Tolak & kembalikan koin'}</Button>
          <Button variant="ghost" onClick={() => { setMode(''); setText(''); setErr(''); }}>Batal</Button>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => setMode('bayar')}>Sudah ditransfer</Button>
          <Button variant="danger" onClick={() => setMode('tolak')}>Tolak</Button>
        </div>
      )}
    </Card>
  );
}

export default function AdminPenukaran() {
  const list = useLoad(loadAll, []);
  const totals = useLoad(() => supabase.rpc('coin_totals'), []);
  const [msg, setMsg] = useState('');
  const items = list.data || [];
  const pending = items.filter((r) => r.status === 'diajukan').reverse();
  const past = items.filter((r) => r.status !== 'diajukan');
  const t = totals.data;
  const done = (m) => { setMsg(m); list.reload(); totals.reload(); };
  return (
    <>
      <PageHeader title="Penukaran koin" lead="Transfer dilakukan manual dari rekening program, lalu catat nomor referensinya di sini. Yang terlama di atas." />
      {t && (
        <dl className="mb-8 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3">
          <div className="bg-paper p-5"><dt className="text-sm text-muted">Koin beredar (saldo semua pengguna)</dt><dd className="mt-1 font-display text-2xl font-bold text-ink">{gcText(t.outstanding)}</dd><dd className="text-sm text-muted">≈ {rupiah(t.outstanding * t.rpPerGc)}</dd></div>
          <div className="bg-paper p-5"><dt className="text-sm text-muted">Menunggu ditransfer</dt><dd className="mt-1 font-display text-2xl font-bold text-ink">{rupiah(t.heldRp)}</dd><dd className="text-sm text-muted">{gcText(t.held)}</dd></div>
          <div className="bg-paper p-5"><dt className="text-sm text-muted">Ditransfer bulan ini</dt><dd className="mt-1 font-display text-2xl font-bold text-ink">{rupiah(t.paidMonthRp)}</dd><dd className="text-sm text-muted">Koin terbit bulan ini {gcText(t.issuedMonth)}</dd></div>
        </dl>
      )}
      {msg && <Notice tone="ok" className="mb-6">{msg}</Notice>}
      {list.error && <Notice tone="error" className="mb-6">{list.error}</Notice>}
      {list.loading ? <Spinner /> : (
        <>
          <h2 className="mb-3 font-display text-xl font-bold text-ink">Menunggu <span className="font-sans text-base font-medium text-muted">({pending.length})</span></h2>
          {pending.length ? <div className="space-y-4">{pending.map((r) => <Pending key={r.id} r={r} onDone={done} />)}</div> : <p className="text-muted">Tidak ada penukaran yang menunggu.</p>}
          {past.length > 0 && (
            <section className="mt-10">
              <h2 className="mb-3 font-display text-xl font-bold text-ink">Riwayat</h2>
              <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white/80">
                {past.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                    <span>
                      <span className="block font-medium text-ink">{r.who?.full_name || '–'} · {rupiah(r.rupiah)}</span>
                      <span className="block text-sm text-muted">{tanggal(r.processed_at || r.created_at)} · {r.provider} {r.account_no}{r.transfer_ref ? ` · ref ${r.transfer_ref}` : ''}{r.reject_reason ? ` · ${r.reject_reason}` : ''}</span>
                    </span>
                    <Badge tone={RED_STATUS[r.status].tone}>{RED_STATUS[r.status].label}</Badge>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </>
  );
}
