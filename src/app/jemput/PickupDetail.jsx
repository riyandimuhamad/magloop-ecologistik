import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase, pesanGalat } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { useAuth } from '../../lib/auth';
import { useSettings } from '../../lib/settings';
import { formatPhone } from '../../lib/phone';
import { tanggal } from '../../lib/format';
import { Badge, Button, Card, Field, Input, Notice, Select, Spinner, Textarea } from '../../components/ui';
import { SITE_KINDS } from '../sites';
import { FLAGS, GRADES, PICKUP_STATUS, STEPS, gc, gcEstimate, isoDate, kg, mapsUrl, tanggalJemput } from './status';
import { signedPhotos } from './photos';
import WeighForm from './WeighForm';
import { cacheGet, isNetworkError, useOnline } from '../../lib/offline';
import { useQueue } from '../../lib/queue';

function Progress({ status }) {
  const step = PICKUP_STATUS[status]?.step ?? 0;
  if (step < 0) return null;
  return (
    <ol className="grid grid-cols-6 gap-1.5" aria-label="Tahap penjemputan">
      {STEPS.map((s, i) => (
        <li key={s} className="min-w-0">
          <span className={`block h-1.5 rounded-full ${i <= step ? (status === 'dipersoalkan' && i === step ? 'bg-[#B5452B]' : 'bg-leaf') : 'bg-sand'}`} />
          <span className={`mt-1.5 hidden truncate text-xs sm:block ${i === step ? 'font-semibold text-ink' : 'text-muted'}`}>{s}</span>
        </li>
      ))}
    </ol>
  );
}

function Photos({ paths }) {
  const [urls, setUrls] = useState([]);
  const [err, setErr] = useState('');
  useEffect(() => {
    let alive = true;
    signedPhotos(paths).then((u) => alive && setUrls(u)).catch((e) => alive && setErr(pesanGalat(e)));
    return () => { alive = false; };
  }, [paths]);
  if (!paths?.length) return null;
  if (err) return <p className="text-sm text-muted">Foto tidak bisa dimuat: {err}</p>;
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {urls.map((u, i) => (
        <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl bg-sand">
          <img src={u} alt={`Foto timbangan ${i + 1}`} className="aspect-square w-full object-cover" loading="lazy" />
        </a>
      ))}
    </div>
  );
}

/** Kotak aksi kecil dengan alasan wajib (persoalkan, batalkan). */
function ReasonAction({ label, cta, variant = 'danger', placeholder, onSubmit }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (!open) return <Button variant={variant === 'danger' ? 'danger' : 'secondary'} onClick={() => setOpen(true)}>{label}</Button>;
  const go = async () => {
    setBusy(true); setErr('');
    const e = await onSubmit(text.trim());
    setBusy(false);
    if (e) setErr(e); else setOpen(false);
  };
  return (
    <div className="w-full rounded-xl bg-sand/60 p-4">
      <Field label={label} error={err}>{(a) => <Textarea {...a} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder={placeholder} autoFocus />}</Field>
      <div className="mt-3 flex gap-2">
        <Button variant={variant} size="sm" busy={busy} onClick={go}>{cta}</Button>
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Batal</Button>
      </div>
    </div>
  );
}

const rpc = async (fn, args) => { const { error } = await supabase.rpc(fn, args); return error ? pesanGalat(error) : null; };

function DapurActions({ p, done }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (p.status === 'ditimbang') {
    const confirm = async () => { setBusy(true); const e = await rpc('confirm_pickup', { p_pickup: p.id }); setBusy(false); if (e) setErr(e); else done('Setoran dikonfirmasi. Terima kasih.'); };
    return (
      <Card className="border-ochre bg-[#FBF1D9]">
        <p className="font-display text-xl font-bold text-ink">Apakah berat dan nilainya sesuai?</p>
        <p className="mt-1 text-sm text-[#6B4A0E]">Periksa foto timbangan di bawah. Bila tidak ditanggapi dalam 24 jam, setoran dianggap sesuai.</p>
        {err && <Notice tone="error" className="mt-3">{err}</Notice>}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button busy={busy} onClick={confirm}>Ya, sesuai</Button>
          <ReasonAction label="Tidak sesuai" cta="Kirim ke admin" placeholder="Contoh: kami timbang 14 kg sebelum diangkut" onSubmit={(r) => rpc('dispute_pickup', { p_pickup: p.id, p_reason: r }).then((e) => e || (done('Keberatan dikirim. Admin akan meninjau foto dan menghubungi Anda.'), null))} />
        </div>
      </Card>
    );
  }
  if (p.status === 'diminta' || p.status === 'dijadwalkan') {
    return <div className="flex flex-wrap gap-2"><ReasonAction label="Batalkan jemput" cta="Batalkan" placeholder="Alasan singkat" onSubmit={(r) => rpc('cancel_pickup', { p_pickup: p.id, p_reason: r }).then((e) => e || (done('Jemput dibatalkan.'), null))} /></div>;
  }
  return null;
}

function DriverActions({ p, done }) {
  const { profile } = useAuth();
  const online = useOnline();
  const queued = useQueue(profile.id).find((q) => q.pickup_id === p.id);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [weigh, setWeigh] = useState(false);
  if (p.status !== 'dijadwalkan' && p.status !== 'dalam_perjalanan') return null;
  if (queued) {
    return (
      <Notice tone={queued.error ? 'error' : 'warn'}>
        {queued.error
          ? <>Hasil timbang tersimpan di perangkat tetapi ditolak server: {queued.error} <Link to="/app/tugas#antrean" className="font-semibold underline underline-offset-4">Lihat antrean</Link></>
          : <>Hasil timbang ({queued.grade === 'C' ? 'tidak diangkut' : `${kg(queued.weight)}, nilai ${queued.grade}`}) tersimpan di perangkat. Dikirim otomatis saat sinyal kembali.</>}
      </Notice>
    );
  }
  if (p.scheduled_date > isoDate()) return <Notice>Tugas ini dijadwalkan {tanggalJemput(p).toLowerCase()}. Tombol mulai muncul pada harinya.</Notice>;
  if (weigh) return <Card><WeighForm pickup={p} onDone={(queued) => { setWeigh(false); done(queued ? '' : 'Setoran terkirim. Dapur akan mengonfirmasi beratnya.'); }} onCancel={() => setWeigh(false)} /></Card>;
  const start = async () => { setBusy(true); const e = await rpc('start_pickup', { p_pickup: p.id }); setBusy(false); if (e) setErr(e); else done(); };
  return (
    <Card className="bg-forest text-paper">
      <p className="font-display text-xl font-bold">{p.status === 'dijadwalkan' ? 'Siap berangkat?' : 'Sudah sampai di lokasi?'}</p>
      <p className="mt-1 text-sm text-paper/75">{p.status === 'dijadwalkan' ? 'Tekan Berangkat agar dapur tahu Anda di jalan.' : 'Pindai QR di titik ambil, timbang, lalu foto timbangannya.'}</p>
      {err && <Notice tone="error" className="mt-3">{err}</Notice>}
      <div className="mt-4 flex flex-wrap gap-2">
        {p.status === 'dijadwalkan' && online && <Button className="bg-ochre text-ink hover:bg-[#e6b75a]" busy={busy} onClick={start}>Berangkat</Button>}
        <Button className={p.status === 'dijadwalkan' ? 'border border-paper/30 bg-transparent text-paper hover:bg-paper/10' : 'bg-ochre text-ink hover:bg-[#e6b75a]'} onClick={() => setWeigh(true)}>Pindai QR &amp; timbang</Button>
        <a href={mapsUrl(p)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center rounded-full px-5 py-2.5 font-semibold text-paper underline-offset-4 hover:underline">Rute di Maps</a>
      </div>
    </Card>
  );
}

function ReceiveAction({ p, done }) {
  const [w, setW] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (p.status !== 'dikonfirmasi') return null;
  const go = async (e) => {
    e.preventDefault();
    const n = Number(String(w).replace(',', '.'));
    if (!(n > 0)) return setErr('Isi berat hasil timbang ulang.');
    setBusy(true); setErr('');
    const er = await rpc('receive_pickup', { p_pickup: p.id, p_weight: n });
    setBusy(false);
    if (er) setErr(er); else done('Setoran diterima di rumah maggot.');
  };
  return (
    <Card>
      <form onSubmit={go} className="flex flex-wrap items-end gap-3">
        <Field label="Timbang ulang di rumah maggot" hint={`Berat di lokasi: ${kg(p.weight_kg)}`} error={err} className="min-w-52 flex-1">
          {(a) => <Input {...a} inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} placeholder="kg" />}
        </Field>
        <Button type="submit" busy={busy}>Terima setoran</Button>
      </form>
    </Card>
  );
}

function AdminActions({ p, done }) {
  const drivers = useLoad(() => supabase.rpc('active_drivers'), []);
  const [driver, setDriver] = useState(p.driver_id || '');
  const [date, setDate] = useState(p.scheduled_date);
  const [time, setTime] = useState(p.scheduled_time?.slice(0, 5) || '');
  const [w, setW] = useState(p.weight_kg ?? '');
  const [grade, setGrade] = useState(p.grade === 'C' ? 'B' : p.grade || 'A');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const run = async (key, fn, args, msg) => { setBusy(key); setErr(''); const e = await rpc(fn, args); setBusy(''); if (e) setErr(e); else done(msg); };

  return (
    <div className="space-y-4">
      {err && <Notice tone="error">{err}</Notice>}
      {(p.status === 'diminta' || p.status === 'dijadwalkan') && (
        <Card>
          <p className="font-semibold text-ink">Jadwal &amp; driver</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-[1.4fr_1fr_0.8fr_auto] sm:items-end">
            <Field label="Driver">{(a) => (
              <Select {...a} value={driver} onChange={(e) => setDriver(e.target.value)}>
                <option value="">Belum ditugaskan</option>
                {(drivers.data || []).map((d) => <option key={d.id} value={d.id}>{d.full_name || formatPhone(d.phone)}{d.city ? ` · ${d.city}` : ''}</option>)}
              </Select>
            )}</Field>
            <Field label="Tanggal">{(a) => <Input {...a} type="date" min={isoDate()} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
            <Field label="Jam" optional>{(a) => <Input {...a} type="time" value={time} onChange={(e) => setTime(e.target.value)} />}</Field>
            <Button busy={busy === 'assign'} onClick={() => run('assign', 'assign_pickup', { p_pickup: p.id, p_driver: driver || null, p_date: date, p_time: time || null }, 'Jadwal disimpan.')}>Simpan</Button>
          </div>
          {!drivers.loading && !drivers.data?.length && <p className="mt-2 text-sm text-muted">Belum ada driver aktif. Verifikasi akun driver dulu di menu Verifikasi.</p>}
        </Card>
      )}
      {(p.status === 'dipersoalkan' || p.status === 'ditimbang') && (
        <Card className={p.status === 'dipersoalkan' ? 'border-[#E8C4B8]' : ''}>
          <p className="font-semibold text-ink">{p.status === 'dipersoalkan' ? 'Putuskan keberatan dapur' : 'Koreksi sebelum dapur mengonfirmasi'}</p>
          {p.dispute_reason && <p className="mt-1 text-sm text-muted">Alasan dapur: “{p.dispute_reason}”</p>}
          <div className="mt-3 grid gap-3 sm:grid-cols-[0.8fr_1.2fr] sm:items-end">
            <Field label="Berat yang disepakati">{(a) => <Input {...a} inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} />}</Field>
            <Field label="Nilai">{(a) => <Select {...a} value={grade} onChange={(e) => setGrade(e.target.value)}><option value="A">{GRADES.A}</option><option value="B">{GRADES.B}</option></Select>}</Field>
            <Field label="Catatan keputusan" className="sm:col-span-2" hint="Terlihat oleh dapur dan driver.">{(a) => <Textarea {...a} rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />}</Field>
          </div>
          <Button className="mt-3" busy={busy === 'resolve'} onClick={() => run('resolve', 'resolve_pickup', { p_pickup: p.id, p_weight: Number(String(w).replace(',', '.')), p_grade: grade, p_note: note }, 'Keputusan disimpan; setoran dikonfirmasi.')}>Simpan &amp; konfirmasi</Button>
        </Card>
      )}
      {['diminta', 'dijadwalkan', 'dalam_perjalanan'].includes(p.status) && (
        <ReasonAction label="Batalkan jemput" cta="Batalkan" placeholder="Alasan (terlihat oleh dapur)" onSubmit={(r) => rpc('cancel_pickup', { p_pickup: p.id, p_reason: r }).then((e) => e || (done('Jemput dibatalkan.'), null))} />
      )}
    </div>
  );
}

const EVENT_LABEL = { ...Object.fromEntries(Object.entries(PICKUP_STATUS).map(([k, v]) => [k, v.label])), dalam_perjalanan: 'Driver berangkat', ditimbang: 'Ditimbang di lokasi' };

/** Untuk admin: saran AI terakhir dibanding nilai yang dipilih driver. */
function AiNote({ s, grade }) {
  const r = s.result || {};
  const differs = grade && s.grade && s.grade !== grade;
  return (
    <div className={`mt-5 rounded-xl border p-4 text-sm ${differs ? 'border-[#E8C3B5] bg-[#FBEEE9]' : 'border-line bg-sand/40'}`}>
      <p className="font-semibold text-ink">Saran AI dari foto: nilai {s.grade} <span className="font-normal text-muted">(keyakinan {s.confidence})</span>{differs && <span className="text-[#7A2E17]"> · driver memilih {grade}</span>}</p>
      {r.reasons?.length > 0 && <p className="mt-1 text-muted">{r.reasons.join(' ')}</p>}
      {r.scale_reading && <p className="mt-1 text-muted">Angka timbangan terbaca: {r.scale_reading}</p>}
      <p className="mt-2 text-xs text-muted">Hanya saran untuk membantu driver; keputusan tetap pada driver dan dapur. {tanggal(s.created_at, true)}.</p>
    </div>
  );
}

export default function PickupDetail() {
  const { id } = useParams();
  const { profile } = useAuth();
  const { coin } = useSettings();
  const isAdmin = profile.role === 'admin' && profile.status === 'aktif';
  const pk = useLoad(async () => {
    // Tanpa sinyal: pakai data tugas yang tersimpan saat daftar tugas terakhir dibuka.
    const fromCache = () => {
      const c = cacheGet(`tugas:${profile.id}`);
      const row = c?.value?.find((x) => x.id === id);
      return row && { data: { ...row, cachedAt: c.at } };
    };
    if (!navigator.onLine && fromCache()) return fromCache();
    const r = await supabase.from('pickup_cards').select('*').eq('id', id).maybeSingle();
    return (r.error && isNetworkError(r.error) && fromCache()) || r;
  }, [id]);
  const ai = useLoad(() => (isAdmin && navigator.onLine ? supabase.from('photo_suggestions').select('*').eq('pickup_id', id).eq('status', 'selesai').order('created_at', { ascending: false }).limit(1) : { data: [] }), [id, isAdmin]);
  const ev = useLoad(() => (navigator.onLine ? supabase.from('pickup_events').select('*').eq('pickup_id', id).order('at') : { data: [] }), [id]);
  const [msg, setMsg] = useState('');

  if (pk.loading) return <Spinner />;
  const p = pk.data;
  if (!p) return <Notice tone="error">{pk.error || 'Penjemputan tidak ditemukan atau bukan milik Anda.'}</Notice>;
  const st = PICKUP_STATUS[p.status];
  const done = (m) => { setMsg(m || ''); pk.reload(); ev.reload(); };
  const back = isAdmin ? '/app/admin/jemput' : { driver: '/app/tugas', operator: '/app/terima' }[profile.role] || '/app/jemput';
  const isDapur = p.dapur_id === profile.id;
  const isDriver = p.driver_id === profile.id;
  const est = p.status === 'ditimbang' || p.status === 'dipersoalkan' ? gcEstimate(p, coin) : null;
  const showDapurGc = isDapur || isAdmin;
  const showDriverGc = isDriver || isAdmin;

  return (
    <>
      <Link to={back} className="text-sm font-semibold text-forest underline underline-offset-4">← Kembali</Link>
      <div className="mt-4 mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted">{p.kind === 'rutin' ? 'Jemput rutin' : 'Permintaan tambahan'} · {tanggalJemput(p)}</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">{p.site_name}</h1>
          <p className="mt-1 text-muted">{SITE_KINDS[p.site_kind]}{p.dapur_org ? ` · ${p.dapur_org}` : ''}</p>
        </div>
        <Badge tone={st.tone}>{st.label}</Badge>
      </div>
      <Progress status={p.status} />
      {msg && <Notice tone="ok" className="mt-6">{msg}</Notice>}
      {p.cachedAt && <Notice tone="warn" className="mt-6">Tanpa sinyal: data dari {tanggal(p.cachedAt, true)}. Anda tetap bisa memindai QR dan menimbang; hasilnya dikirim saat online.</Notice>}
      {p.flags?.length > 0 && (isAdmin || profile.role === 'operator') && (
        <div className="mt-4 flex flex-wrap gap-2">{p.flags.map((f) => <span key={f} className="rounded-full bg-[#FBEEE9] px-3 py-1 text-xs font-semibold text-[#7A2E17]">{FLAGS[f] || f}</span>)}</div>
      )}

      <div className="mt-6 space-y-4">
        {isDapur && !isAdmin && <DapurActions p={p} done={done} />}
        {isDriver && <DriverActions p={p} done={done} />}
        {(profile.role === 'operator' || isAdmin) && <ReceiveAction p={p} done={done} />}
        {isAdmin && <AdminActions key={p.updated_at} p={p} done={done} />}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          {p.weight_kg != null || p.status === 'ditolak' ? (
            <Card>
              <p className="font-semibold text-ink">Hasil timbang</p>
              <dl className="mt-4 grid grid-cols-2 gap-5 text-sm sm:grid-cols-3">
                <div><dt className="text-muted">Berat</dt><dd className="mt-0.5 font-display text-2xl font-bold text-ink">{kg(p.weight_kg)}</dd>{p.original_weight_kg != null && Number(p.original_weight_kg) !== Number(p.weight_kg) && <dd className="text-xs text-muted">semula {kg(p.original_weight_kg)}</dd>}</div>
                <div><dt className="text-muted">Nilai</dt><dd className="mt-0.5 font-display text-2xl font-bold text-ink">{p.grade || '–'}</dd><dd className="text-xs text-muted">{GRADES[p.grade]?.split(' · ')[1]}</dd></div>
                {p.received_weight_kg != null && <div><dt className="text-muted">Timbang ulang</dt><dd className="mt-0.5 font-display text-2xl font-bold text-ink">{kg(p.received_weight_kg)}</dd></div>}
              </dl>
              {(p.gc_dapur != null || est) && (showDapurGc || showDriverGc) && (
                <div className="mt-5 rounded-xl bg-sand/60 p-4 text-sm">
                  {p.gc_dapur != null ? (
                    <>
                      <p className="text-ink">{showDapurGc && <>Dapur <b>{gc(p.gc_dapur)}</b></>}{showDapurGc && showDriverGc && ' · '}{showDriverGc && <>Driver <b>{gc(p.gc_driver)}</b></>}</p>
                      <p className="mt-1 text-muted">Dihitung dengan tarif saat dikonfirmasi{p.auto_confirmed ? ' (otomatis setelah 24 jam)' : ''} dan sudah masuk saldo. {(isDapur || isDriver) && <Link to="/app/koin" className="font-semibold text-forest underline underline-offset-4">Lihat saldo</Link>}</p>
                    </>
                  ) : (
                    <>
                      <p className="text-ink">Perkiraan: {showDapurGc && <>dapur <b>{gc(est.dapur)}</b></>}{showDapurGc && showDriverGc && ' · '}{showDriverGc && <>driver <b>{gc(est.driver)}</b></>}</p>
                      <p className="mt-1 text-muted">Angka pasti dihitung saat dikonfirmasi, dengan tarif yang berlaku saat itu.</p>
                    </>
                  )}
                </div>
              )}
              {p.driver_note && <p className="mt-4 text-sm text-ink"><span className="text-muted">Catatan driver:</span> {p.driver_note}</p>}
              {p.resolution_note && <p className="mt-2 text-sm text-ink"><span className="text-muted">Keputusan admin:</span> {p.resolution_note}</p>}
              <div className="mt-5"><Photos paths={p.photos} /></div>
              {ai.data?.[0] && <AiNote s={ai.data[0]} grade={p.grade} />}
            </Card>
          ) : null}

          <Card>
            <p className="font-semibold text-ink">Riwayat</p>
            {p.cachedAt ? <p className="mt-2 text-sm text-muted">Riwayat tampil saat online.</p> : ev.loading ? <Spinner /> : (
              <ol className="mt-4 space-y-4 border-l-2 border-line pl-5">
                {(ev.data || []).map((e) => (
                  <li key={e.id} className="relative">
                    <span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-paper bg-leaf" aria-hidden="true" />
                    <p className="font-medium text-ink">{EVENT_LABEL[e.status]}</p>
                    <p className="text-xs text-muted">{tanggal(e.at)}</p>
                    {e.note && <p className="mt-1 text-sm text-muted">{e.note}</p>}
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <Card className="self-start">
          <dl className="space-y-4 text-sm">
            <div><dt className="text-muted">Alamat</dt><dd className="mt-0.5 text-ink">{p.site_address}{p.site_city ? `, ${p.site_city}` : ''}</dd>
              <dd className="mt-1"><a className="font-semibold text-forest underline underline-offset-4" href={mapsUrl(p)} target="_blank" rel="noopener noreferrer">Buka di Google Maps</a></dd></div>
            {p.site_notes && <div><dt className="text-muted">Catatan lokasi</dt><dd className="mt-0.5 whitespace-pre-line text-ink">{p.site_notes}</dd></div>}
            {p.est_kg != null && <div><dt className="text-muted">Perkiraan</dt><dd className="mt-0.5 text-ink">{kg(p.est_kg)}</dd></div>}
            {p.request_note && <div><dt className="text-muted">Catatan permintaan</dt><dd className="mt-0.5 text-ink">{p.request_note}</dd></div>}
            {!isDapur && <div><dt className="text-muted">Kontak dapur</dt><dd className="mt-0.5 text-ink">{p.site_contact_name || p.dapur_name || '–'}</dd>
              {(p.site_contact_phone || p.dapur_phone) && <dd><a className="font-semibold text-forest underline underline-offset-4" href={`https://wa.me/${p.site_contact_phone || p.dapur_phone}`} target="_blank" rel="noopener noreferrer">{formatPhone(p.site_contact_phone || p.dapur_phone)}</a></dd>}</div>}
            {!isDriver && <div><dt className="text-muted">Driver</dt><dd className="mt-0.5 text-ink">{p.driver_name || 'Belum ditugaskan'}</dd>
              {p.driver_phone && <dd><a className="font-semibold text-forest underline underline-offset-4" href={`https://wa.me/${p.driver_phone}`} target="_blank" rel="noopener noreferrer">{formatPhone(p.driver_phone)}</a></dd>}</div>}
            {p.cancel_reason && <div><dt className="text-muted">Alasan batal</dt><dd className="mt-0.5 text-ink">{p.cancel_reason}</dd></div>}
          </dl>
        </Card>
      </div>
    </>
  );
}
