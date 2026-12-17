import { useState } from 'react';
import { supabase, pesanGalat } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { useAuth } from '../../lib/auth';
import { useSettings } from '../../lib/settings';
import { rupiah } from '../../lib/coinRules';
import { tanggal } from '../../lib/format';
import { Badge, Button, Card, Field, Input, Notice, PageHeader, Spinner } from '../../components/ui';
import { METHOD, RED_STATUS, gcText } from './ledger';
import LedgerList from './LedgerList';
import TariffNotice from './TariffNotice';

const PROVIDERS = {
  bank: ['BCA', 'BRI', 'BNI', 'Mandiri', 'BSI', 'CIMB Niaga', 'Permata', 'BTN', 'Bank Jago', 'SeaBank'],
  ewallet: ['DANA', 'OVO', 'GoPay', 'ShopeePay', 'LinkAja'],
};

function RedeemForm({ balance, coin, last, onDone }) {
  const max = Math.floor(balance);
  const [f, setF] = useState(() => ({
    gc: String(max), method: last?.method || 'ewallet', provider: last?.provider || '', account: last?.account_no || '', name: last?.account_name || '',
  }));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const gc = parseInt(f.gc, 10) || 0;
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (gc < coin.minRedeemGc) return setErr(`Minimal tukar ${coin.minRedeemGc} GC.`);
    if (gc > max) return setErr('Melebihi saldo.');
    setBusy(true);
    const { error } = await supabase.rpc('request_redemption', { p_gc: gc, p_method: f.method, p_provider: f.provider, p_account_no: f.account, p_account_name: f.name });
    setBusy(false);
    if (error) return setErr(pesanGalat(error));
    onDone();
  };
  return (
    <form onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
      <Field label="Jumlah koin" hint={`Minimal ${coin.minRedeemGc} GC · saldo ${gcText(max)}`} className="sm:col-span-2">
        {(a) => (
          <div className="flex flex-wrap items-center gap-2">
            <Input {...a} inputMode="numeric" value={f.gc} onChange={(e) => setF((x) => ({ ...x, gc: e.target.value.replace(/\D/g, '') }))} className="max-w-40 font-mono text-lg" />
            <Button variant="secondary" size="sm" onClick={() => setF((x) => ({ ...x, gc: String(coin.minRedeemGc) }))}>Minimal</Button>
            <Button variant="secondary" size="sm" onClick={() => setF((x) => ({ ...x, gc: String(max) }))}>Semua</Button>
            <span className="ml-auto font-display text-2xl font-bold text-forest">{rupiah(gc * coin.rpPerGc)}</span>
          </div>
        )}
      </Field>
      <fieldset className="sm:col-span-2">
        <legend className="text-sm font-medium text-ink">Dikirim ke</legend>
        <div className="mt-2 flex gap-2">
          {Object.entries(METHOD).map(([k, l]) => (
            <label key={k} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-sm ${f.method === k ? 'border-forest bg-[#E4EEDC]' : 'border-line bg-white'}`}>
              <input type="radio" name="method" value={k} checked={f.method === k} onChange={set('method')} className="accent-forest" />{l}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label={f.method === 'bank' ? 'Nama bank' : 'Nama dompet digital'}>
        {(a) => <><Input {...a} list={`prov-${f.method}`} required value={f.provider} onChange={set('provider')} maxLength={40} placeholder={f.method === 'bank' ? 'contoh: BCA' : 'contoh: DANA'} />
          <datalist id={`prov-${f.method}`}>{PROVIDERS[f.method].map((p) => <option key={p} value={p} />)}</datalist></>}
      </Field>
      <Field label={f.method === 'bank' ? 'Nomor rekening' : 'Nomor akun (HP)'}>{(a) => <Input {...a} inputMode="numeric" required value={f.account} onChange={set('account')} maxLength={40} />}</Field>
      <Field label="Nama pemilik" hint="Sesuai yang tertera di bank / aplikasi." className="sm:col-span-2">{(a) => <Input {...a} required value={f.name} onChange={set('name')} maxLength={80} />}</Field>
      {err && <Notice tone="error" className="sm:col-span-2">{err}</Notice>}
      <div className="sm:col-span-2">
        <Button type="submit" busy={busy}>Ajukan penukaran</Button>
        <p className="mt-2 text-xs text-muted">Koin langsung ditahan saat diajukan. Tim mentransfer secara manual dan nomor referensinya muncul di sini. Bila ditolak atau Anda batalkan, koin kembali utuh.</p>
      </div>
    </form>
  );
}

export default function Koin() {
  const { profile } = useAuth();
  const { coin } = useSettings();
  const sum = useLoad(() => supabase.rpc('my_coin_summary'), []);
  const ledger = useLoad(() => supabase.from('ledger').select('*').order('created_at', { ascending: false }).order('id', { ascending: false }).limit(300), []);
  const reds = useLoad(() => supabase.from('redemptions').select('*').order('created_at', { ascending: false }).limit(50), []);
  const [form, setForm] = useState(false);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const reload = () => { sum.reload(); ledger.reload(); reds.reload(); };

  if (sum.loading || reds.loading) return <Spinner />;
  if (sum.error) return <Notice tone="error">{sum.error}</Notice>;
  const s = sum.data;
  const open = (reds.data || []).find((r) => r.status === 'diajukan');
  const past = (reds.data || []).filter((r) => r.status !== 'diajukan');
  const canRedeem = !open && s.balance >= coin.minRedeemGc;
  const isDriver = profile.role === 'driver';
  const cancel = async () => {
    setBusy(true);
    const { error } = await supabase.rpc('cancel_redemption', { p_id: open.id });
    setBusy(false);
    setMsg(error ? { tone: 'error', text: pesanGalat(error) } : { tone: 'ok', text: 'Penukaran dibatalkan. Koin kembali ke saldo.' });
    reload();
  };

  return (
    <>
      <PageHeader title={isDriver ? 'Upah & GreenCoin' : 'GreenCoin'} lead={isDriver ? 'Upah dihitung dari setiap kilogram yang dikonfirmasi dapur.' : 'Koin dari setiap setoran yang Anda konfirmasi. Saldo dihitung dari catatan di bawah, satu per satu.'} />
      <TariffNotice coin={coin} role={profile.role} />
      {msg && <Notice tone={msg.tone} className="mb-6">{msg.text}</Notice>}

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Card className="bg-forest text-paper">
          <p className="text-sm text-paper/70">Saldo</p>
          <p className="mt-2 font-display text-5xl font-bold">{gcText(s.balance).replace(' GC', '')}<span className="ml-2 text-xl font-medium text-paper/70">GC</span></p>
          <p className="mt-1 text-paper/75">≈ {rupiah(s.balance * coin.rpPerGc)} dengan nilai tukar sekarang</p>
          {!open && s.balance < coin.minRedeemGc && (
            <div className="mt-5">
              <div className="h-2 overflow-hidden rounded-full bg-paper/15"><div className="h-full rounded-full bg-ochre" style={{ width: `${Math.min(100, (s.balance / coin.minRedeemGc) * 100)}%` }} /></div>
              <p className="mt-2 text-sm text-paper/75">{gcText(coin.minRedeemGc - s.balance)} lagi untuk bisa ditukar (minimal {gcText(coin.minRedeemGc)}).</p>
            </div>
          )}
          {canRedeem && !form && <Button className="mt-5 bg-ochre text-ink hover:bg-[#e6b75a]" onClick={() => setForm(true)}>Tukar koin</Button>}
        </Card>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line">
          <div className="bg-paper p-5"><dt className="text-sm text-muted">Total diperoleh</dt><dd className="mt-1 font-display text-2xl font-bold text-ink">{gcText(s.earned)}</dd></div>
          <div className="bg-paper p-5"><dt className="text-sm text-muted">Dari</dt><dd className="mt-1 font-display text-2xl font-bold text-ink">{new Intl.NumberFormat('id-ID').format(s.kg)} kg</dd></div>
          <div className="bg-paper p-5"><dt className="text-sm text-muted">Sudah ditukar</dt><dd className="mt-1 font-display text-2xl font-bold text-ink">{gcText(s.redeemed)}</dd></div>
          <div className="bg-paper p-5"><dt className="text-sm text-muted">Sedang diproses</dt><dd className="mt-1 font-display text-2xl font-bold text-ink">{gcText(s.held)}</dd></div>
        </dl>
      </div>

      {open && (
        <Card className="mt-6 border-ochre bg-[#FBF1D9]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-display text-xl font-bold text-ink">Penukaran {gcText(open.gc)} → {rupiah(open.rupiah)}</p>
              <p className="mt-1 text-sm text-[#6B4A0E]">Diajukan {tanggal(open.created_at)} · {open.provider} {open.account_no} a.n. {open.account_name}</p>
            </div>
            <Badge tone="menunggu">Diproses</Badge>
          </div>
          <Button variant="danger" size="sm" className="mt-4" busy={busy} onClick={cancel}>Batalkan penukaran</Button>
        </Card>
      )}
      {form && canRedeem && (
        <Card className="mt-6">
          <p className="mb-5 font-display text-xl font-bold text-ink">Tukar koin</p>
          <RedeemForm balance={s.balance} coin={coin} last={reds.data?.[0]} onDone={() => { setForm(false); setMsg({ tone: 'ok', text: 'Penukaran diajukan. Koin ditahan sampai tim mentransfer.' }); reload(); }} />
          <Button variant="ghost" size="sm" className="mt-3" onClick={() => setForm(false)}>Tutup</Button>
        </Card>
      )}

      {past.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 font-display text-xl font-bold text-ink">Riwayat penukaran</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white/80">
            {past.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                <span>
                  <span className="block font-medium text-ink">{gcText(r.gc)} → {rupiah(r.rupiah)}</span>
                  <span className="block text-sm text-muted">{tanggal(r.created_at, false)} · {r.provider} {r.account_no}{r.transfer_ref ? ` · ref ${r.transfer_ref}` : ''}{r.reject_reason ? ` · ${r.reject_reason}` : ''}</span>
                </span>
                <Badge tone={RED_STATUS[r.status].tone}>{RED_STATUS[r.status].label}</Badge>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <h2 className="mb-3 font-display text-xl font-bold text-ink">Buku koin</h2>
        {ledger.loading ? <Spinner /> : <LedgerList rows={ledger.data} />}
      </section>
    </>
  );
}
