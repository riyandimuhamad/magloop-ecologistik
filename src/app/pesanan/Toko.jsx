import { useState } from 'react';
import { supabase, pesanGalat } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { Button, Card, Field, Input, Notice, PageHeader, Spinner, Textarea } from '../../components/ui';

const KEYS = ['bank_name', 'account_no', 'account_name', 'payment_note', 'shipping_note'];

function Form({ initial }) {
  const [f, setF] = useState(() => Object.fromEntries(KEYS.map((k) => [k, initial?.[k] || ''])));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setMsg(''); };
  const save = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    setBusy(true);
    const body = Object.fromEntries(KEYS.map((k) => [k, f[k].trim() || null]));
    const { error } = await supabase.from('shop_settings').update(body).eq('id', 1);
    setBusy(false);
    if (error) return setErr(pesanGalat(error));
    setMsg('Tersimpan. Petani melihat info ini saat diminta transfer.');
  };
  return (
    <form onSubmit={save}>
      <Card className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Bank">{(a) => <Input {...a} value={f.bank_name} onChange={set('bank_name')} maxLength={60} placeholder="mis. BRI" />}</Field>
          <Field label="Nomor rekening">{(a) => <Input {...a} value={f.account_no} onChange={set('account_no')} inputMode="numeric" pattern="[0-9 .\-]{5,40}" maxLength={40} />}</Field>
          <Field label="Atas nama">{(a) => <Input {...a} value={f.account_name} onChange={set('account_name')} maxLength={80} />}</Field>
        </div>
        <Field label="Catatan pembayaran" optional hint="Mis. cantumkan nomor pesanan di berita transfer.">{(a) => <Textarea {...a} value={f.payment_note} onChange={set('payment_note')} maxLength={500} />}</Field>
        <Field label="Catatan pengiriman" optional hint="Mis. wilayah yang dilayani, hari kirim.">{(a) => <Textarea {...a} value={f.shipping_note} onChange={set('shipping_note')} maxLength={500} />}</Field>
        {err && <Notice tone="error">{err}</Notice>}
        {msg && <Notice tone="ok">{msg}</Notice>}
        <Button type="submit" busy={busy}>Simpan</Button>
      </Card>
    </form>
  );
}

/** Admin: rekening tujuan transfer dan catatan toko. Hanya kolom ini yang boleh diubah (dijaga di database). */
export default function Toko() {
  const s = useLoad(() => supabase.from('shop_settings').select('*').maybeSingle(), []);
  return (
    <>
      <PageHeader title="Pembayaran & pengiriman" lead="Rekening program yang ditampilkan ke petani setelah pesanan dikonfirmasi. Setiap perubahan tercatat di log aktivitas." />
      {s.error && <Notice tone="error" className="mb-6">{s.error}</Notice>}
      {s.loading ? <Spinner /> : <Form initial={s.data} />}
    </>
  );
}
