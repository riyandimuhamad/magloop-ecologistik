import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, pesanGalat } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { useAuth } from '../../lib/auth';
import { rupiah } from '../../lib/coinRules';
import { formatPhone } from '../../lib/phone';
import { Button, Card, Empty, Field, Input, Notice, PageHeader, Spinner, Textarea } from '../../components/ui';
import { kgText } from './status';

/** Petani: katalog kasgot dengan ketersediaan stok, lalu formulir pesan. */
export default function Katalog() {
  const nav = useNavigate();
  const { profile } = useAuth();
  const products = useLoad(() => supabase.from('products').select('*').eq('active', true).order('sort').order('name'), []);
  const stock = useLoad(() => supabase.rpc('stock_summary'), []);
  const shop = useLoad(() => supabase.from('shop_settings').select('shipping_note').maybeSingle(), []);
  const [qty, setQty] = useState({});
  const [f, setF] = useState({ address: '', city: profile.city || '', phone: formatPhone(profile.phone) || '', note: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (products.loading || stock.loading) return <Spinner />;
  const list = products.data || [];
  const avail = Number(stock.data?.kasgot || 0);
  const lines = list.filter((p) => qty[p.id] > 0).map((p) => ({ p, q: qty[p.id] }));
  const kg = lines.reduce((a, { p, q }) => a + Number(p.pack_kg) * q, 0);
  const sub = lines.reduce((a, { p, q }) => a + p.price_rp * q, 0);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const change = (id, d) => setQty((x) => ({ ...x, [id]: Math.max(0, Math.min(500, (x[id] || 0) + d)) }));

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (!lines.length) return setErr('Pilih minimal satu kemasan.');
    setBusy(true);
    const { data, error } = await supabase.rpc('place_order', {
      p_items: lines.map(({ p, q }) => ({ product_id: p.id, qty: q })), p_address: f.address, p_city: f.city, p_phone: f.phone, p_note: f.note,
    });
    setBusy(false);
    if (error) return setErr(pesanGalat(error));
    nav(`/app/pesanan/${data}`, { replace: true });
  };

  return (
    <>
      <PageHeader title="Pesan kasgot" lead="Kasgot (bekas maggot) dari sisa dapur mitra yang ditimbang dan tercatat. Ongkir dihitung tim setelah pesanan masuk." />
      <Notice tone={avail > 0 ? 'ok' : 'warn'} className="mb-6">
        {avail > 0 ? <>Stok siap kirim saat ini sekitar <b>{kgText(avail)}</b>.</> : 'Stok sedang kosong. Anda tetap bisa memesan; tim mengabari jadwal panen berikutnya.'}
      </Notice>
      {shop.data?.shipping_note && <p className="-mt-3 mb-6 text-sm text-muted">{shop.data.shipping_note}</p>}
      {!list.length ? <Empty title="Belum ada produk">Tim Magloop belum membuka daftar produk.</Empty> : (
        <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <div className="space-y-3">
            {list.map((p) => (
              <Card key={p.id} className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-display text-xl font-bold text-ink">{p.name}</p>
                  <p className="text-sm text-muted">Kemasan {kgText(p.pack_kg)}{p.description ? ` · ${p.description}` : ''}</p>
                  <p className="mt-1 font-semibold text-forest">{rupiah(p.price_rp)}</p>
                </div>
                <div className="flex items-center gap-2" role="group" aria-label={`Jumlah ${p.name}`}>
                  <Button variant="secondary" size="sm" aria-label="Kurangi" onClick={() => change(p.id, -1)} disabled={!qty[p.id]}>−</Button>
                  <span className="w-10 text-center font-mono text-lg" aria-live="polite">{qty[p.id] || 0}</span>
                  <Button variant="secondary" size="sm" aria-label="Tambah" onClick={() => change(p.id, 1)}>+</Button>
                </div>
              </Card>
            ))}
          </div>
          <Card className="self-start lg:sticky lg:top-6">
            <p className="font-display text-xl font-bold text-ink">Ringkasan</p>
            {lines.length ? (
              <ul className="mt-3 space-y-1 text-sm">
                {lines.map(({ p, q }) => <li key={p.id} className="flex justify-between gap-3"><span>{q} × {p.name}</span><span className="font-mono">{rupiah(p.price_rp * q)}</span></li>)}
              </ul>
            ) : <p className="mt-2 text-sm text-muted">Belum ada yang dipilih.</p>}
            <div className="mt-3 flex justify-between border-t border-line pt-3"><span className="text-muted">Subtotal · {kgText(kg)}</span><span className="font-display text-xl font-bold text-ink">{rupiah(sub)}</span></div>
            {kg > avail && lines.length > 0 && <p className="mt-2 text-xs text-[#9A3412]">Melebihi stok saat ini; tim akan mengabari kapan bisa dikirim.</p>}
            <div className="mt-5 space-y-4">
              <Field label="Alamat kirim">{(a) => <Textarea {...a} required rows={2} value={f.address} onChange={set('address')} maxLength={300} placeholder="Jalan, desa/kelurahan, patokan" />}</Field>
              <Field label="Kota / kabupaten">{(a) => <Input {...a} required value={f.city} onChange={set('city')} maxLength={80} />}</Field>
              <Field label="WhatsApp penerima">{(a) => <Input {...a} required inputMode="tel" value={f.phone} onChange={set('phone')} />}</Field>
              <Field label="Catatan" optional>{(a) => <Input {...a} value={f.note} onChange={set('note')} maxLength={500} />}</Field>
            </div>
            {err && <Notice tone="error" className="mt-4">{err}</Notice>}
            <Button type="submit" busy={busy} className="mt-5 w-full">Kirim pesanan</Button>
            <p className="mt-2 text-xs text-muted">Belum perlu bayar. Tim mengonfirmasi stok dan ongkir dulu.</p>
          </Card>
        </form>
      )}
    </>
  );
}
