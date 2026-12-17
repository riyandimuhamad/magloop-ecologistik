import { useState } from 'react';
import { supabase, pesanGalat } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { tanggal } from '../../lib/format';
import { formatPhone, normalizePhone, validPhone } from '../../lib/phone';
import { Badge, Button, Card, Field, Input, Notice, PageHeader, Spinner } from '../../components/ui';

const EVENTS = [
  ['akun_baru', 'Pendaftar baru menunggu verifikasi', 'admin'],
  ['akun_aktif', 'Akun diaktifkan', 'pengguna'],
  ['jemput_tugas', 'Tugas jemput baru', 'driver'],
  ['jemput_dijadwalkan', 'Jemput dijadwalkan + nama driver', 'dapur'],
  ['jemput_ditimbang', 'Hasil timbang, minta konfirmasi', 'dapur'],
  ['jemput_dipersoalkan', 'Keberatan timbang', 'admin'],
  ['tukar_diajukan', 'Penukaran koin diajukan', 'admin'],
  ['tukar_selesai', 'Penukaran ditransfer / ditolak', 'pengguna'],
  ['pesanan_baru', 'Pesanan kasgot baru', 'admin'],
  ['pesanan_dikonfirmasi', 'Pesanan dikonfirmasi, minta transfer', 'petani'],
  ['pesanan_bukti', 'Bukti transfer masuk', 'admin'],
  ['pesanan_bukti_ditolak', 'Bukti transfer ditolak', 'petani'],
  ['pesanan_dibayar', 'Pesanan dibayar, siap kirim', 'operator'],
  ['pesanan_dikirim', 'Pesanan dikirim', 'petani'],
];
const LABEL = Object.fromEntries(EVENTS.map(([k, l]) => [k, l]));
const ST = { menunggu: ['Menunggu', 'menunggu'], mengirim: ['Mengirim', 'terjadwal'], terkirim: ['Terkirim', 'aktif'], manual: ['Dikirim manual', 'aktif'], gagal: ['Gagal', 'ditolak'] };

function Settings({ initial, onSaved }) {
  const [f, setF] = useState({ enabled: initial.enabled, admin_phone: formatPhone(initial.admin_phone), app_url: initial.app_url || '', events: initial.events || [] });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const toggle = (k) => setF((x) => ({ ...x, events: x.events.includes(k) ? x.events.filter((e) => e !== k) : [...x.events, k] }));
  const save = async (e) => {
    e.preventDefault(); setMsg(null);
    const phone = f.admin_phone ? normalizePhone(f.admin_phone) : null;
    if (phone && !validPhone(phone)) return setMsg({ tone: 'error', text: 'Nomor WhatsApp admin belum benar.' });
    const url = f.app_url.trim().replace(/\/+$/, '');
    if (url && !/^https?:\/\/\S{3,200}$/.test(url)) return setMsg({ tone: 'error', text: 'Alamat aplikasi harus diawali https://' });
    setBusy(true);
    const { error } = await supabase.from('notify_settings').update({ enabled: f.enabled, admin_phone: phone, app_url: url || null, events: f.events }).eq('id', 1);
    setBusy(false);
    if (error) return setMsg({ tone: 'error', text: pesanGalat(error) });
    setMsg({ tone: 'ok', text: f.enabled ? 'Tersimpan. Peristiwa yang dipilih masuk antrean WhatsApp.' : 'Tersimpan. Notifikasi dimatikan; tidak ada pesan baru yang diantrekan.' });
    onSaved();
  };
  return (
    <Card as="form" onSubmit={save} className="space-y-5">
      <label className="flex items-start gap-3">
        <input type="checkbox" className="mt-1 h-4 w-4 accent-[#1f3d2b]" checked={f.enabled} onChange={(e) => setF({ ...f, enabled: e.target.checked })} />
        <span><span className="font-semibold text-ink">Nyalakan notifikasi WhatsApp</span><br /><span className="text-sm text-muted">Pengguna yang mematikan notifikasi di profilnya tidak dikirimi.</span></span>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="WhatsApp admin" hint="Menerima pesanan baru, keberatan, bukti transfer.">{(a) => <Input {...a} type="tel" value={f.admin_phone} onChange={(e) => setF({ ...f, admin_phone: e.target.value })} placeholder="0812 3456 7890" />}</Field>
        <Field label="Alamat aplikasi" hint="Untuk tautan di pesan, mis. https://magloop.id">{(a) => <Input {...a} type="url" value={f.app_url} onChange={(e) => setF({ ...f, app_url: e.target.value })} placeholder="https://" />}</Field>
      </div>
      <fieldset>
        <legend className="text-sm font-medium text-ink">Peristiwa yang dikirim</legend>
        <ul className="mt-2 grid gap-1 sm:grid-cols-2">
          {EVENTS.map(([k, l, to]) => (
            <li key={k}><label className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-sand/60">
              <input type="checkbox" className="h-4 w-4 accent-[#1f3d2b]" checked={f.events.includes(k)} onChange={() => toggle(k)} />
              <span className="flex-1 text-ink">{l}</span><span className="text-xs text-muted">ke {to}</span>
            </label></li>
          ))}
        </ul>
      </fieldset>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <Button type="submit" busy={busy}>Simpan pengaturan</Button>
    </Card>
  );
}

function Row({ n, onDone }) {
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const act = async (fn) => {
    setBusy(fn); setErr('');
    const { error } = await supabase.rpc(fn, { p_id: n.id });
    setBusy('');
    if (error) return setErr(pesanGalat(error));
    onDone();
  };
  const [label, tone] = ST[n.status];
  return (
    <li className="px-4 py-3.5 sm:px-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">{LABEL[n.event] || (n.event === 'uji' ? 'Pesan uji' : n.event)} <span className="font-normal text-muted">· ke {formatPhone(n.phone)} · {tanggal(n.created_at)}</span></p>
          <p className="mt-1 whitespace-pre-line text-sm text-muted">{n.body}</p>
          {n.last_error && <p className="mt-1 text-xs text-[#9A3412]">Galat terakhir: {n.last_error} (percobaan {n.attempts})</p>}
          {err && <p className="mt-1 text-xs text-[#9A3412]">{err}</p>}
        </div>
        <Badge tone={tone}>{label}</Badge>
      </div>
      {['menunggu', 'gagal'].includes(n.status) && (
        <div className="mt-2 flex flex-wrap gap-2">
          <a className="rounded-full border border-line bg-white px-3.5 py-1.5 text-sm font-semibold text-ink hover:border-forest" target="_blank" rel="noreferrer"
            href={`https://wa.me/${n.phone}?text=${encodeURIComponent(n.body)}`}>Buka di WhatsApp</a>
          <Button size="sm" variant="ghost" busy={busy === 'mark_notification_manual'} onClick={() => act('mark_notification_manual')}>Tandai sudah dikirim</Button>
          {n.status === 'gagal' && <Button size="sm" variant="secondary" busy={busy === 'retry_notification'} onClick={() => act('retry_notification')}>Kirim ulang</Button>}
        </div>
      )}
    </li>
  );
}

/** Admin: pengaturan & antrean notifikasi WhatsApp. */
export default function Notifikasi() {
  const s = useLoad(() => supabase.from('notify_settings').select('*').maybeSingle(), []);
  const sum = useLoad(() => supabase.rpc('notification_summary'), []);
  const [filter, setFilter] = useState('antre');
  const list = useLoad(() => {
    let q = supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(100);
    if (filter === 'antre') q = q.in('status', ['menunggu', 'mengirim', 'gagal']);
    return q;
  }, [filter]);
  const [msg, setMsg] = useState('');
  const reload = () => { sum.reload(); list.reload(); };
  const test = async () => {
    setMsg('');
    const { error } = await supabase.rpc('send_test_notification');
    setMsg(error ? pesanGalat(error) : 'Pesan uji masuk antrean.');
    reload();
  };
  const sm = sum.data;
  return (
    <>
      <PageHeader title="Notifikasi WhatsApp" lead="Pesan otomatis untuk jadwal jemput, hasil timbang, penukaran koin, dan pesanan. Dikirim fungsi server lewat gerbang WhatsApp; bila gerbang belum dipasang, kirim manual dari daftar di bawah." />
      {sm && (
        <dl className="mb-8 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3">
          <div className="bg-paper p-5"><dt className="text-sm text-muted">Dalam antrean</dt><dd className="mt-1 font-display text-3xl font-bold text-ink">{sm.menunggu}</dd></div>
          <div className="bg-paper p-5"><dt className="text-sm text-muted">Gagal</dt><dd className="mt-1 font-display text-3xl font-bold text-ink">{sm.gagal}</dd></div>
          <div className="bg-paper p-5"><dt className="text-sm text-muted">Terkirim 7 hari</dt><dd className="mt-1 font-display text-3xl font-bold text-ink">{sm.terkirim_7h}</dd>
            <dd className="text-xs text-muted">{sm.terakhir_terkirim ? `Terakhir lewat gerbang ${tanggal(sm.terakhir_terkirim)}` : 'Belum ada yang terkirim lewat gerbang.'}</dd></div>
        </dl>
      )}
      {s.loading ? <Spinner /> : s.data && <Settings initial={s.data} onSaved={() => { s.reload(); reload(); }} />}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={test}>Kirim pesan uji ke admin</Button>
        {msg && <span className="text-sm text-muted" role="status">{msg}</span>}
      </div>

      <section className="mt-10">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-ink">Pesan</h2>
          <div className="flex gap-2" role="group" aria-label="Saring pesan">
            {[['antre', 'Belum terkirim'], ['semua', '100 terakhir']].map(([k, l]) => (
              <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold ${filter === k ? 'bg-forest text-paper' : 'border border-line bg-white text-ink'}`}>{l}</button>
            ))}
          </div>
        </div>
        {list.error && <Notice tone="error">{list.error}</Notice>}
        {list.loading ? <Spinner /> : !list.data?.length ? <p className="text-muted">Tidak ada pesan.</p> : (
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white/80">{list.data.map((n) => <Row key={n.id} n={n} onDone={reload} />)}</ul>
        )}
      </section>
    </>
  );
}
