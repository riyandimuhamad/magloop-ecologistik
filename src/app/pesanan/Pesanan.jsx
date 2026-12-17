import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase, pesanGalat } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { useAuth } from '../../lib/auth';
import { rupiah } from '../../lib/coinRules';
import { tanggal } from '../../lib/format';
import { Button, Card, Empty, Field, Input, Notice, PageHeader, Spinner, Textarea } from '../../components/ui';
import { Address, Items, OrderBadge, OrderTitle, ProofImage, Steps, Timeline } from './OrderParts';
import { kgText, orderNo } from './status';
import { sendProof } from './proof';

/** Petani: daftar pesanan sendiri. */
export function PesananList() {
  const { profile } = useAuth();
  const list = useLoad(() => supabase.from('orders').select('id,no,status,total_rp,subtotal_rp,kg_total,created_at').eq('petani_id', profile.id).order('created_at', { ascending: false }), [profile.id]);
  return (
    <>
      <PageHeader title="Pesanan saya" lead="Status setiap pesanan kasgot, dari konfirmasi sampai diterima." actions={<Link to="/app/katalog" className="rounded-full bg-forest px-5 py-2.5 font-semibold text-paper hover:bg-moss">Pesan kasgot</Link>} />
      {list.error && <Notice tone="error" className="mb-6">{list.error}</Notice>}
      {list.loading ? <Spinner /> : !list.data?.length ? <Empty title="Belum ada pesanan">Buka katalog untuk memesan kasgot pertama Anda.</Empty> : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white/80">
          {list.data.map((o) => (
            <li key={o.id}>
              <Link to={`/app/pesanan/${o.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 hover:bg-sand/50 sm:px-5">
                <span>
                  <span className="block font-semibold text-ink">{orderNo(o.no)} · {kgText(o.kg_total)}</span>
                  <span className="block text-sm text-muted">{tanggal(o.created_at)} · {rupiah(o.total_rp ?? o.subtotal_rp)}{o.total_rp == null ? ' + ongkir' : ''}</span>
                </span>
                <OrderBadge status={o.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function ActionBox({ title, children }) {
  return <Card className="bg-sand/60"><p className="mb-3 font-display text-lg font-bold text-ink">{title}</p>{children}</Card>;
}

/** Satu form kecil: teks + tombol, memanggil RPC. */
function TextAction({ label, placeholder, button, variant = 'primary', min = 0, multiline, run, onDone, extra }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async (e) => {
    e.preventDefault(); setErr('');
    setBusy(true);
    const { error } = await run(text);
    setBusy(false);
    if (error) return setErr(pesanGalat(error));
    setText(''); onDone();
  };
  const C = multiline ? Textarea : Input;
  return (
    <form onSubmit={go} className="space-y-3">
      {extra}
      <Field label={label} error={err}>{(a) => <C {...a} required={min > 0} minLength={min || undefined} value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} maxLength={500} />}</Field>
      <Button type="submit" variant={variant} busy={busy}>{button}</Button>
    </form>
  );
}

function PayInfo({ o, onDone }) {
  const shop = useLoad(() => supabase.from('shop_settings').select('*').maybeSingle(), []);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const s = shop.data;
  const upload = async (e) => {
    e.preventDefault(); setErr('');
    if (!file) return setErr('Pilih foto bukti transfer.');
    if (!file.type.startsWith('image/')) return setErr('Bukti harus berupa gambar (foto atau tangkapan layar).');
    setBusy(true);
    try { await sendProof(o.id, file); setFile(null); onDone(); } catch (x) { setErr(pesanGalat(x)); }
    setBusy(false);
  };
  return (
    <ActionBox title={o.status === 'bukti_dikirim' ? 'Bukti sudah dikirim' : `Transfer ${rupiah(o.total_rp)}`}>
      {o.status === 'bukti_dikirim' ? <p className="mb-4 text-sm text-muted">Tim sedang mencocokkan transfer. Salah unggah? Kirim ulang bukti di bawah.</p> : null}
      {s?.account_no ? (
        <dl className="mb-4 grid gap-3 text-sm sm:grid-cols-3">
          <div><dt className="text-muted">Bank</dt><dd className="font-semibold text-ink">{s.bank_name}</dd></div>
          <div><dt className="text-muted">Nomor rekening</dt><dd className="font-mono font-semibold text-ink">{s.account_no}</dd></div>
          <div><dt className="text-muted">Atas nama</dt><dd className="font-semibold text-ink">{s.account_name}</dd></div>
        </dl>
      ) : !shop.loading && <Notice tone="warn" className="mb-4">Rekening tujuan belum diisi tim. Hubungi admin lewat WhatsApp sebelum transfer.</Notice>}
      {s?.payment_note && <p className="mb-4 text-sm text-muted">{s.payment_note}</p>}
      {o.admin_note && (o.status === 'dikonfirmasi' && o.proof_path
        ? <Notice tone="error" className="mb-4">Bukti sebelumnya ditolak: {o.admin_note}</Notice>
        : <p className="mb-4 text-sm text-ink">Catatan tim: {o.admin_note}</p>)}
      <form onSubmit={upload} className="flex flex-wrap items-end gap-3">
        <Field label="Foto bukti transfer" error={err} className="min-w-64 flex-1">
          {(a) => <Input {...a} type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} />}
        </Field>
        <Button type="submit" busy={busy}>Kirim bukti</Button>
      </form>
    </ActionBox>
  );
}

function Stars({ value, onChange }) {
  return (
    <div role="radiogroup" aria-label="Penilaian" className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} bintang`} onClick={() => onChange?.(n)} disabled={!onChange}
          className={`text-2xl leading-none ${n <= value ? 'text-ochre' : 'text-line'} ${onChange ? 'hover:scale-110' : ''}`}>★</button>
      ))}
    </div>
  );
}

function Review({ o, onDone }) {
  const [rating, setRating] = useState(0);
  if (o.reviewed_at) {
    return (
      <ActionBox title="Ulasan Anda">
        <Stars value={o.rating} />
        {o.review && <p className="mt-2 text-sm text-ink">{o.review}</p>}
      </ActionBox>
    );
  }
  return (
    <ActionBox title="Bagaimana kasgotnya?">
      <TextAction label="Catatan" placeholder="mis. kelembapan, bau, hasil di lahan (opsional)" button="Kirim ulasan" multiline onDone={onDone}
        extra={<Stars value={rating} onChange={setRating} />}
        run={(t) => (rating ? supabase.rpc('review_order', { p_order: o.id, p_rating: rating, p_review: t }) : Promise.resolve({ error: { message: 'Pilih 1 sampai 5 bintang' } }))} />
    </ActionBox>
  );
}

function ConfirmBox({ o, onDone }) {
  const stock = useLoad(() => supabase.rpc('stock_summary'), []);
  const [ship, setShip] = useState('');
  const avail = Number(stock.data?.kasgot || 0);
  return (
    <ActionBox title="Konfirmasi pesanan">
      <p className="mb-3 text-sm text-muted">Stok kasgot {kgText(avail)}; pesanan ini {kgText(o.kg_total)}. Konfirmasi memotong stok, lalu petani diminta transfer.</p>
      {avail < Number(o.kg_total) && <Notice tone="warn" className="mb-3">Stok belum cukup. Tunggu panen berikutnya atau kabari petani.</Notice>}
      <TextAction label="Catatan untuk petani" placeholder="mis. perkiraan kirim (opsional)" button="Konfirmasi" onDone={onDone}
        extra={<Field label="Ongkir (Rp)">{(a) => <Input {...a} required type="number" min="0" max="10000000" step="500" value={ship} onChange={(e) => setShip(e.target.value)} />}</Field>}
        run={(t) => supabase.rpc('confirm_order', { p_order: o.id, p_shipping: Number(ship), p_note: t })} />
    </ActionBox>
  );
}

function RpcButton({ run, onDone, children }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async () => {
    setBusy(true); setErr('');
    const { error } = await run();
    setBusy(false);
    if (error) return setErr(pesanGalat(error));
    onDone();
  };
  return <><Button busy={busy} onClick={go}>{children}</Button>{err && <Notice tone="error" className="mt-3">{err}</Notice>}</>;
}

function VerifyBox({ o, onDone }) {
  return (
    <ActionBox title={`Periksa bukti transfer ${rupiah(o.total_rp)}`}>
      <ProofImage path={o.proof_path} />
      <div className="mt-4"><RpcButton onDone={onDone} run={() => supabase.rpc('verify_payment', { p_order: o.id, p_ok: true })}>Dana sudah masuk</RpcButton></div>
      <div className="mt-6 border-t border-line pt-4">
        <TextAction label="Atau tolak bukti ini" placeholder="alasan, terlihat oleh petani" button="Tolak bukti" variant="danger" min={5} onDone={onDone}
          run={(t) => supabase.rpc('verify_payment', { p_order: o.id, p_ok: false, p_note: t })} />
      </div>
    </ActionBox>
  );
}

export function PesananDetail() {
  const { id } = useParams();
  const { profile } = useAuth();
  const order = useLoad(() => supabase.from('order_cards').select('*').eq('id', id).maybeSingle(), [id]);
  const events = useLoad(() => supabase.from('order_events').select('*').eq('order_id', id).order('at'), [id]);
  const [msg, setMsg] = useState('');
  const o = order.data;
  if (order.loading) return <Spinner />;
  if (!o) return <Empty title="Pesanan tidak ditemukan">Pesanan ini tidak ada atau bukan untuk akun Anda.</Empty>;
  const mine = o.petani_id === profile.id;
  const admin = profile.role === 'admin';
  const operator = profile.role === 'operator';
  const done = (m) => () => { setMsg(m); order.reload(); events.reload(); };
  const back = mine ? '/app/pesanan' : '/app/pesanan-masuk';
  const canCancel = (mine && ['baru', 'dikonfirmasi'].includes(o.status)) || (admin && ['baru', 'dikonfirmasi', 'bukti_dikirim', 'dibayar'].includes(o.status));

  return (
    <>
      <Link to={back} className="text-sm font-semibold text-forest hover:underline">← Semua pesanan</Link>
      <div className="mb-6 mt-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold text-ink"><OrderTitle o={o} /></h1>
        <OrderBadge status={o.status} />
      </div>
      <Steps status={o.status} />
      {msg && <Notice tone="ok" className="mb-6">{msg}</Notice>}
      {o.status === 'dibatalkan' && <Notice tone="warn" className="mb-6">Dibatalkan: {o.cancel_reason}</Notice>}
      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="space-y-6">
          <Card><p className="mb-3 font-display text-lg font-bold text-ink">Isi pesanan</p><Items o={o} /></Card>
          <Card>
            <p className="mb-3 font-display text-lg font-bold text-ink">Kirim ke</p>
            <Address o={o} />
            {o.note && <p className="mt-3 text-sm text-muted">Catatan pemesan: {o.note}</p>}
            {o.ship_note && <p className="mt-3 text-sm text-ink">Pengiriman: {o.ship_note}{o.shipped_at ? ` · ${tanggal(o.shipped_at)}` : ''}</p>}
          </Card>
        </div>
        <div className="space-y-6">
          {mine && o.status === 'baru' && <ActionBox title="Menunggu konfirmasi tim">
            <p className="text-sm text-muted">Tim mengecek stok dan menghitung ongkir ke {o.city}. Setelah itu nomor rekening dan total yang harus ditransfer muncul di sini.</p>
          </ActionBox>}
          {mine && ['dikonfirmasi', 'bukti_dikirim'].includes(o.status) && <PayInfo o={o} onDone={done('Bukti transfer terkirim. Tim akan mencocokkannya.')} />}
          {mine && o.status === 'dibayar' && <ActionBox title="Pembayaran diterima"><p className="text-sm text-muted">Kasgot sedang disiapkan untuk dikirim.</p></ActionBox>}
          {mine && o.status === 'dikirim' && (
            <ActionBox title="Sudah sampai?">
              <p className="mb-3 text-sm text-muted">Tandai diterima setelah kasgot sampai di tempat Anda.</p>
              <RpcButton onDone={done('Terima kasih, pesanan ditandai diterima.')} run={() => supabase.rpc('receive_order', { p_order: o.id })}>Pesanan sudah diterima</RpcButton>
            </ActionBox>
          )}
          {mine && o.status === 'diterima' && <Review o={o} onDone={done('Ulasan tersimpan.')} />}
          {!mine && o.reviewed_at && <ActionBox title="Ulasan petani"><Stars value={o.rating} />{o.review && <p className="mt-2 text-sm">{o.review}</p>}</ActionBox>}

          {admin && o.status === 'baru' && <ConfirmBox o={o} onDone={done('Pesanan dikonfirmasi; stok dialokasikan.')} />}
          {admin && o.status === 'bukti_dikirim' && <VerifyBox o={o} onDone={done('Pemeriksaan bukti tersimpan.')} />}
          {admin && ['dibayar', 'dikirim', 'diterima'].includes(o.status) && o.proof_path && <ActionBox title="Bukti transfer"><ProofImage path={o.proof_path} /></ActionBox>}
          {(admin || operator) && o.status === 'dibayar' && (
            <ActionBox title="Kirim pesanan">
              <TextAction label="Kurir / nomor resi / pengantar" placeholder="mis. diantar pickup Pak Udin, Jumat pagi" button="Tandai dikirim" min={3} onDone={done('Pesanan ditandai dikirim.')}
                run={(t) => supabase.rpc('ship_order', { p_order: o.id, p_note: t })} />
            </ActionBox>
          )}
          {canCancel && (
            <details className="rounded-2xl border border-line bg-white/80 p-5">
              <summary className="cursor-pointer font-semibold text-[#9A3412]">Batalkan pesanan</summary>
              <div className="mt-4">
                <TextAction label="Alasan" button="Batalkan pesanan" variant="danger" min={3} onDone={done('Pesanan dibatalkan; stok yang sudah dialokasikan dikembalikan.')}
                  run={(t) => supabase.rpc('cancel_order', { p_order: o.id, p_reason: t })} />
              </div>
            </details>
          )}
          <Card><p className="mb-3 font-display text-lg font-bold text-ink">Riwayat</p><Timeline events={events.data} /></Card>
        </div>
      </div>
    </>
  );
}
