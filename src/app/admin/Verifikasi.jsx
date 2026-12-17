import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, pesanGalat } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { ROLE_LABEL, STATUS_LABEL } from '../../lib/auth';
import { formatPhone } from '../../lib/phone';
import { Badge, Button, Card, Empty, Notice, PageHeader, Spinner } from '../../components/ui';
import { tanggal } from '../../lib/format';
import { SITE_KINDS } from '../sites';

async function load() {
  const [p, s] = await Promise.all([
    supabase.from('profiles').select('*').eq('status', 'menunggu').order('created_at'),
    supabase.from('sites').select('*').eq('status', 'menunggu').order('created_at'),
  ]);
  const ownerIds = [...new Set((s.data || []).map((x) => x.owner_id))];
  const owners = ownerIds.length ? await supabase.from('profiles').select('id,full_name,org_name,status').in('id', ownerIds) : { data: [] };
  return { data: { profiles: p.data || [], sites: s.data || [], owners: Object.fromEntries((owners.data || []).map((o) => [o.id, o])) }, error: p.error || s.error };
}

function Decide({ onDecide, approveLabel = 'Setujui', busy }) {
  const [reject, setReject] = useState(false);
  const [reason, setReason] = useState('');
  if (reject) {
    return (
      <div className="w-full">
        <label className="block text-sm text-muted">Alasan penolakan (dibaca pendaftar)
          <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} autoFocus
            className="mt-1.5 block w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-ink focus:border-forest focus:outline-none" />
        </label>
        <div className="mt-3 flex gap-2">
          <Button size="sm" variant="danger" busy={busy === 'ditolak'} disabled={reason.trim().length < 5} onClick={() => onDecide('ditolak', reason.trim())}>Tolak</Button>
          <Button size="sm" variant="ghost" onClick={() => setReject(false)}>Batal</Button>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" busy={busy === 'aktif'} onClick={() => onDecide('aktif')}>{approveLabel}</Button>
      <Button size="sm" variant="secondary" onClick={() => setReject(true)}>Tolak…</Button>
    </div>
  );
}

export default function Verifikasi() {
  const q = useLoad(load, []);
  const [busy, setBusy] = useState({});
  const [err, setErr] = useState('');

  const decideProfile = async (p, status, reason) => {
    setBusy((b) => ({ ...b, [p.id]: status })); setErr('');
    const { error } = await supabase.from('profiles').update({ status, status_reason: reason || null }).eq('id', p.id);
    if (!error && status === 'aktif') {
      // Lokasi milik dapur yang baru disetujui ikut diaktifkan; survei sudah dilakukan bersamaan.
      await supabase.from('sites').update({ status: 'aktif' }).eq('owner_id', p.id).eq('status', 'menunggu');
    }
    setBusy((b) => ({ ...b, [p.id]: '' }));
    if (error) setErr(pesanGalat(error)); else q.reload();
  };
  const decideSite = async (s, status, reason) => {
    setBusy((b) => ({ ...b, [s.id]: status })); setErr('');
    const { error } = await supabase.from('sites').update({ status, status_reason: reason || null }).eq('id', s.id);
    setBusy((b) => ({ ...b, [s.id]: '' }));
    if (error) setErr(pesanGalat(error)); else q.reload();
  };

  if (q.loading) return <Spinner />;
  const { profiles = [], sites = [], owners = {} } = q.data || {};
  const sitesOf = (id) => sites.filter((s) => s.owner_id === id);
  const orphanSites = sites.filter((s) => !profiles.some((p) => p.id === s.owner_id));

  return (
    <>
      <PageHeader title="Verifikasi" lead="Periksa pendaftar baru. Hubungi lewat WhatsApp untuk survei sebelum menyetujui dapur." />
      {(q.error || err) && <Notice tone="error" className="mb-6">{q.error || err}</Notice>}

      <h2 className="font-display text-xl font-bold text-ink">Akun baru <span className="text-muted">({profiles.length})</span></h2>
      {profiles.length === 0 ? <div className="mt-4"><Empty title="Tidak ada akun yang menunggu">Pendaftar baru akan muncul di sini.</Empty></div> : (
        <ul className="mt-4 space-y-4">
          {profiles.map((p) => (
            <Card as="li" key={p.id}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-display text-xl font-bold text-ink">{p.full_name || '(tanpa nama)'}</p>
                  <p className="text-sm text-muted">{ROLE_LABEL[p.role]}{p.org_name ? ` · ${p.org_name}` : ''}{p.city ? ` · ${p.city}` : ''}</p>
                </div>
                <p className="text-xs text-muted">Daftar {tanggal(p.created_at)}</p>
              </div>
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="text-muted">WhatsApp</dt><dd className="mt-0.5">{p.phone ? <a className="font-semibold text-forest underline" href={`https://wa.me/${p.phone}`} target="_blank" rel="noopener noreferrer">{formatPhone(p.phone)}</a> : '–'}</dd></div>
                <div><dt className="text-muted">Email</dt><dd className="mt-0.5 break-all text-ink">{p.email}</dd></div>
                {p.signup_note && <div className="sm:col-span-2"><dt className="text-muted">Catatan pendaftaran</dt><dd className="mt-0.5 whitespace-pre-line text-ink">{p.signup_note}</dd></div>}
              </dl>
              {p.role === 'dapur' && (
                <div className="mt-4 rounded-xl bg-sand/50 p-4 text-sm">
                  {sitesOf(p.id).length ? sitesOf(p.id).map((s) => (
                    <p key={s.id}><Link to={`/app/admin/lokasi/${s.id}`} className="font-semibold text-forest underline">{s.name}</Link> · {SITE_KINDS[s.kind]} · {s.address}</p>
                  )) : <p className="text-muted">Belum menambahkan lokasi dapur.</p>}
                </div>
              )}
              <div className="mt-5 border-t border-line pt-4">
                <Decide busy={busy[p.id]} approveLabel={p.role === 'dapur' && sitesOf(p.id).length ? 'Setujui akun & lokasi' : 'Setujui'} onDecide={(st, r) => decideProfile(p, st, r)} />
              </div>
            </Card>
          ))}
        </ul>
      )}

      <h2 className="mt-12 font-display text-xl font-bold text-ink">Lokasi baru dari dapur aktif <span className="text-muted">({orphanSites.length})</span></h2>
      {orphanSites.length === 0 ? <p className="mt-3 text-sm text-muted">Tidak ada.</p> : (
        <ul className="mt-4 space-y-4">
          {orphanSites.map((s) => (
            <Card as="li" key={s.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link to={`/app/admin/lokasi/${s.id}`} className="font-display text-lg font-bold text-ink hover:text-moss">{s.name}</Link>
                  <p className="text-sm text-muted">{owners[s.owner_id]?.org_name || owners[s.owner_id]?.full_name} · {SITE_KINDS[s.kind]} · {s.address}</p>
                </div>
                <Badge tone="menunggu">{STATUS_LABEL.menunggu}</Badge>
              </div>
              <div className="mt-4"><Decide busy={busy[s.id]} approveLabel="Aktifkan lokasi" onDecide={(st, r) => decideSite(s, st, r)} /></div>
            </Card>
          ))}
        </ul>
      )}
    </>
  );
}
