import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { supabase, pesanGalat } from '../lib/supabase';
import { useLoad } from '../lib/useLoad';
import { useAuth, STATUS_LABEL } from '../lib/auth';
import { formatPhone } from '../lib/phone';
import { Badge, Button, Card, Empty, Notice, PageHeader, Spinner } from '../components/ui';
import { tanggal } from '../lib/format';
import SiteForm from './SiteForm';
import QrCode from './QrCode';
import { daysText, qrUrl, SITE_KINDS } from './sites';

export function LokasiList() {
  const sites = useLoad(() => supabase.from('sites').select('*').order('created_at'), []);
  return (
    <>
      <PageHeader title="Lokasi & QR" lead="Setiap lokasi punya QR sendiri. Driver memindainya saat menjemput sebagai bukti hadir."
        actions={<Link to="/app/lokasi/baru" className="rounded-full bg-forest px-5 py-2.5 font-semibold text-paper hover:bg-moss">Tambah lokasi</Link>} />
      {sites.error && <Notice tone="error">{sites.error}</Notice>}
      {sites.loading ? <Spinner /> : !sites.data?.length ? (
        <Empty title="Belum ada lokasi">Tambahkan alamat dapur Anda. Setelah tim memverifikasi, QR bisa dicetak dan ditempel.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {sites.data.map((s) => (
            <Link key={s.id} to={`/app/lokasi/${s.id}`} className="group rounded-2xl border border-line bg-white/80 p-5 transition hover:border-forest">
              <div className="flex items-start justify-between gap-3">
                <p className="font-display text-xl font-bold text-ink group-hover:text-moss">{s.name}</p>
                <Badge tone={s.status}>{STATUS_LABEL[s.status]}</Badge>
              </div>
              <p className="mt-1 text-sm text-muted">{SITE_KINDS[s.kind]}{s.city ? ` · ${s.city}` : ''}</p>
              <p className="mt-3 text-sm text-ink">{s.address}</p>
              <p className="mt-3 text-sm text-muted">Jemput {daysText(s.pickup_days)}{s.pickup_time ? `, ${s.pickup_time.slice(0, 5)}` : ''}</p>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

export function LokasiBaru() {
  const nav = useNavigate();
  const { profile } = useAuth();
  if (profile.role !== 'dapur') return <Notice>Hanya akun dapur yang menambah lokasi dari sini. Admin menambah lewat menu Lokasi dapur.</Notice>;
  return (
    <>
      <PageHeader title="Tambah lokasi" lead="Isi sesuai keadaan di lapangan. Tim akan memeriksa saat survei." />
      <Card><SiteForm onSaved={(s) => nav(`/app/lokasi/${s.id}`, { replace: true })} onCancel={() => nav('/app/lokasi')} /></Card>
    </>
  );
}

/** Detail lokasi + QR. Dipakai pemilik dapur dan admin (admin bisa mengubah status). */
export function LokasiDetail({ admin = false }) {
  const { id } = useParams();
  const site = useLoad(() => supabase.from('sites').select('*').eq('id', id).maybeSingle(), [id]);
  const [edit, setEdit] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [msg, setMsg] = useState(null);

  if (site.loading) return <Spinner />;
  if (!site.data) return <Notice tone="error">{site.error || 'Lokasi tidak ditemukan.'}</Notice>;
  const s = site.data;
  const back = admin ? '/app/admin/lokasi' : '/app/lokasi';

  const rotate = async () => {
    setRotating(true);
    const { error } = await supabase.rpc('rotate_site_qr', { p_site: s.id });
    setRotating(false); setConfirmRotate(false);
    setMsg(error ? { tone: 'error', text: pesanGalat(error) } : { tone: 'ok', text: 'QR baru dibuat. Cetak ulang dan ganti stiker lama; QR lama sudah tidak berlaku.' });
    site.reload();
  };

  return (
    <>
      <Link to={back} className="text-sm font-semibold text-forest underline underline-offset-4">← Semua lokasi</Link>
      <div className="mt-4"><PageHeader title={s.name} lead={`${SITE_KINDS[s.kind]}${s.city ? ` · ${s.city}` : ''}`} actions={<Badge tone={s.status}>{STATUS_LABEL[s.status]}</Badge>} /></div>
      {s.status === 'menunggu' && !admin && <Notice tone="warn" className="mb-6">Lokasi ini menunggu verifikasi tim. QR sudah bisa dicetak, tetapi baru dipakai setelah lokasi aktif.</Notice>}
      {s.status === 'ditolak' && s.status_reason && <Notice tone="error" className="mb-6">Alasan: {s.status_reason}</Notice>}
      {msg && <Notice tone={msg.tone} className="mb-6">{msg.text}</Notice>}
      {admin && <AdminSiteStatus site={s} onChanged={site.reload} />}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card>
          {edit ? (
            <SiteForm site={s} onSaved={() => { setEdit(false); site.reload(); setMsg({ tone: 'ok', text: 'Lokasi tersimpan.' }); }} onCancel={() => setEdit(false)} />
          ) : (
            <>
              <dl className="grid gap-5 text-sm sm:grid-cols-2">
                <div className="sm:col-span-2"><dt className="text-muted">Alamat</dt><dd className="mt-0.5 text-ink">{s.address}</dd></div>
                <div><dt className="text-muted">Jadwal jemput</dt><dd className="mt-0.5 font-semibold text-ink">{daysText(s.pickup_days)}{s.pickup_time ? `, ${s.pickup_time.slice(0, 5)}` : ''}</dd></div>
                <div><dt className="text-muted">Perkiraan per jemput</dt><dd className="mt-0.5 font-semibold text-ink">{s.est_kg ? `${String(s.est_kg).replace('.', ',')} kg` : '–'}</dd></div>
                <div><dt className="text-muted">Penanggung jawab</dt><dd className="mt-0.5 font-semibold text-ink">{s.contact_name || '–'}{s.contact_phone && <span className="block font-normal text-muted">{formatPhone(s.contact_phone)}</span>}</dd></div>
                <div><dt className="text-muted">Titik peta</dt><dd className="mt-0.5 text-ink">{s.lat != null ? <a className="font-semibold text-forest underline" href={`https://www.google.com/maps?q=${s.lat},${s.lng}`} target="_blank" rel="noopener noreferrer">Buka di Google Maps</a> : '–'}</dd></div>
                {s.notes && <div className="sm:col-span-2"><dt className="text-muted">Catatan untuk driver</dt><dd className="mt-0.5 whitespace-pre-line text-ink">{s.notes}</dd></div>}
              </dl>
              <Button variant="secondary" size="sm" className="mt-6" onClick={() => setEdit(true)}>Ubah data lokasi</Button>
            </>
          )}
        </Card>

        <Card className="text-center">
          <p className="font-semibold text-ink">QR lokasi</p>
          <div className="mx-auto mt-4 w-56"><QrCode value={qrUrl(s.qr_token)} label={`QR lokasi ${s.name}`} /></div>
          <p className="mt-2 font-mono text-xs text-muted">Kode …{s.qr_token.slice(-6).toUpperCase()} · dibuat {tanggal(s.qr_rotated_at, false)}</p>
          <Link to={`/cetak/qr/${s.id}`} target="_blank" className="mt-5 inline-flex w-full justify-center rounded-full bg-forest px-5 py-2.5 font-semibold text-paper hover:bg-moss">Cetak stiker QR</Link>
          {confirmRotate ? (
            <div className="mt-4 rounded-xl bg-sand/70 p-3 text-left text-sm">
              <p className="text-ink">QR lama langsung tidak berlaku. Lanjutkan?</p>
              <div className="mt-3 flex gap-2"><Button size="sm" variant="danger" busy={rotating} onClick={rotate}>Ya, buat baru</Button><Button size="sm" variant="ghost" onClick={() => setConfirmRotate(false)}>Batal</Button></div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmRotate(true)} className="mt-3 text-sm text-muted underline underline-offset-4 hover:text-ink">Stiker hilang atau rusak? Buat QR baru</button>
          )}
        </Card>
      </div>
    </>
  );
}

function AdminSiteStatus({ site, onChanged }) {
  const [reason, setReason] = useState(site.status_reason || '');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const setStatus = async (status) => {
    if ((status === 'ditolak' || status === 'nonaktif') && reason.trim().length < 5) return setErr('Tulis alasan singkat (minimal 5 huruf) agar pemilik dapur tahu.');
    setBusy(status); setErr('');
    const { error } = await supabase.from('sites').update({ status, status_reason: status === 'aktif' ? null : reason.trim() }).eq('id', site.id);
    setBusy('');
    if (error) return setErr(pesanGalat(error));
    onChanged();
  };
  return (
    <Card className="mb-6">
      <p className="font-semibold text-ink">Status lokasi</p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="min-w-64 flex-1 text-sm text-muted">Alasan (untuk tolak / nonaktif)
          <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} className="mt-1.5 block w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-ink focus:border-forest focus:outline-none" />
        </label>
        {site.status !== 'aktif' && <Button size="sm" busy={busy === 'aktif'} onClick={() => setStatus('aktif')}>Aktifkan</Button>}
        {site.status === 'menunggu' && <Button size="sm" variant="danger" busy={busy === 'ditolak'} onClick={() => setStatus('ditolak')}>Tolak</Button>}
        {site.status === 'aktif' && <Button size="sm" variant="danger" busy={busy === 'nonaktif'} onClick={() => setStatus('nonaktif')}>Nonaktifkan</Button>}
      </div>
      {err && <Notice tone="error" className="mt-3">{err}</Notice>}
    </Card>
  );
}
