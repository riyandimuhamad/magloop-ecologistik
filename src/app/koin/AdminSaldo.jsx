import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase, pesanGalat } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { useAuth, ROLE_LABEL } from '../../lib/auth';
import { rupiah } from '../../lib/coinRules';
import { useSettings } from '../../lib/settings';
import { tanggal } from '../../lib/format';
import { Button, Card, Field, Input, Notice, PageHeader, Spinner } from '../../components/ui';
import { gcText } from './ledger';
import LedgerList from './LedgerList';

/** Admin: saldo semua pengguna yang pernah punya catatan koin. */
export function SaldoList() {
  const list = useLoad(() => supabase.rpc('user_balances'), []);
  const [q, setQ] = useState('');
  const { coin } = useSettings();
  const items = (list.data || []).filter((u) => !q || `${u.full_name} ${u.org_name}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <PageHeader title="Saldo pengguna" lead="Saldo = jumlah catatan di buku koin. Koreksi selalu menjadi catatan baru dengan alasan." />
      <div className="mb-4 max-w-sm"><Field label="Cari nama">{(a) => <Input {...a} value={q} onChange={(e) => setQ(e.target.value)} />}</Field></div>
      {list.error && <Notice tone="error">{list.error}</Notice>}
      {list.loading ? <Spinner /> : !items.length ? <p className="text-muted">Belum ada pengguna dengan catatan koin.</p> : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white/80">
          <table className="w-full min-w-[560px] text-sm">
            <thead><tr className="border-b border-line text-left text-muted"><th className="px-4 py-3 font-medium">Nama</th><th className="px-4 py-3 font-medium">Peran</th><th className="px-4 py-3 text-right font-medium">Diperoleh</th><th className="px-4 py-3 text-right font-medium">Saldo</th><th className="px-4 py-3 font-medium">Terakhir</th></tr></thead>
            <tbody className="divide-y divide-line">
              {items.map((u) => (
                <tr key={u.user_id} className="hover:bg-sand/40">
                  <td className="px-4 py-3"><Link to={`/app/admin/saldo/${u.user_id}`} className="font-semibold text-ink underline-offset-4 hover:underline">{u.full_name || '–'}</Link>{u.org_name && <span className="block text-muted">{u.org_name}</span>}</td>
                  <td className="px-4 py-3 text-muted">{ROLE_LABEL[u.role]}</td>
                  <td className="px-4 py-3 text-right font-mono">{gcText(u.earned)}</td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-ink">{gcText(u.balance)}<span className="block font-sans text-xs font-normal text-muted">≈ {rupiah(u.balance * coin.rpPerGc)}</span></td>
                  <td className="px-4 py-3 text-muted">{tanggal(u.last_at, false)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/** Admin: buku koin satu pengguna + koreksi. */
export function SaldoDetail() {
  const { id } = useParams();
  const { profile: me } = useAuth();
  const who = useLoad(() => supabase.from('profiles').select('id,full_name,org_name,role,status').eq('id', id).maybeSingle(), [id]);
  const rows = useLoad(() => supabase.from('ledger').select('*').eq('user_id', id).order('created_at', { ascending: false }).order('id', { ascending: false }), [id]);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  if (who.loading || rows.loading) return <Spinner />;
  if (!who.data) return <Notice tone="error">Pengguna tidak ditemukan.</Notice>;
  const balance = (rows.data || []).reduce((a, l) => a + Number(l.amount), 0);
  const submit = async (e) => {
    e.preventDefault();
    const n = Number(String(amount).replace(',', '.'));
    if (!n) return setMsg({ tone: 'error', text: 'Isi jumlah, misalnya 50 atau -30.' });
    setBusy(true); setMsg(null);
    const { error } = await supabase.rpc('adjust_balance', { p_user: id, p_amount: n, p_reason: reason });
    setBusy(false);
    if (error) return setMsg({ tone: 'error', text: pesanGalat(error) });
    setMsg({ tone: 'ok', text: 'Koreksi dicatat.' }); setAmount(''); setReason(''); rows.reload();
  };
  return (
    <>
      <Link to="/app/admin/saldo" className="text-sm font-semibold text-forest underline underline-offset-4">← Saldo pengguna</Link>
      <div className="mt-4"><PageHeader title={who.data.full_name || 'Pengguna'} lead={`${ROLE_LABEL[who.data.role]}${who.data.org_name ? ` · ${who.data.org_name}` : ''}`}
        actions={<p className="font-display text-3xl font-bold text-ink">{gcText(balance)}</p>} /></div>
      {id !== me.id && (
        <Card className="mb-8">
          <p className="font-semibold text-ink">Koreksi saldo</p>
          <p className="mt-1 text-sm text-muted">Untuk salah hitung atau kesepakatan di luar aplikasi. Tidak menghapus catatan lama; pengguna melihat alasannya.</p>
          <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-[10rem_1fr_auto] sm:items-end">
            <Field label="Jumlah (GC)" hint="Minus untuk mengurangi">{(a) => <Input {...a} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="-30" />}</Field>
            <Field label="Alasan">{(a) => <Input {...a} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder="contoh: salah timbang 12 Des, berat sebenarnya 17 kg" />}</Field>
            <Button type="submit" busy={busy}>Catat koreksi</Button>
          </form>
          {msg && <Notice tone={msg.tone} className="mt-3">{msg.text}</Notice>}
        </Card>
      )}
      <LedgerList rows={rows.data} />
    </>
  );
}
