import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, pesanGalat } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { Button, Card, Empty, Field, Input, Notice, PageHeader, Select, Spinner, Textarea } from '../../components/ui';
import { daysText } from '../sites';
import { PickupList } from './PickupRow';
import { OPEN, addDays, isoDate, kg } from './status';

const cols = 'id,site_id,site_name,status,kind,scheduled_date,scheduled_time,weight_kg,grade,driver_name,flags';

/** Dapur: semua jemput milik sendiri, yang perlu tindakan di atas. */
export function JemputList() {
  const list = useLoad(() => supabase.from('pickup_cards').select(cols).order('scheduled_date', { ascending: false }).limit(200), []);
  const items = list.data || [];
  const waiting = items.filter((p) => p.status === 'ditimbang');
  const open = items.filter((p) => OPEN.includes(p.status) && p.status !== 'ditimbang').sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
  const past = items.filter((p) => !OPEN.includes(p.status));
  return (
    <>
      <PageHeader title="Jemput" lead="Jadwal rutin dibuat tim sesuai hari jemput lokasi Anda. Butuh jemput di luar jadwal? Minta di sini."
        actions={<Link to="/app/jemput/baru" className="rounded-full bg-forest px-5 py-2.5 font-semibold text-paper hover:bg-moss">Minta jemput</Link>} />
      {list.error && <Notice tone="error">{list.error}</Notice>}
      {list.loading ? <Spinner /> : !items.length ? (
        <Empty title="Belum ada penjemputan">Setelah lokasi aktif, jadwal rutin akan muncul di sini. Anda juga bisa minta jemput tambahan.</Empty>
      ) : (
        <div className="space-y-10">
          {waiting.length > 0 && (
            <section>
              <h2 className="mb-3 font-display text-xl font-bold text-ink">Perlu konfirmasi Anda</h2>
              <PickupList items={waiting} sub={(p) => p.driver_name} />
            </section>
          )}
          <section>
            <h2 className="mb-3 font-display text-xl font-bold text-ink">Akan datang</h2>
            <PickupList items={open} sub={(p) => p.driver_name || 'driver belum ditugaskan'} empty={<p className="text-muted">Tidak ada jadwal terbuka.</p>} />
          </section>
          {past.length > 0 && (
            <section>
              <h2 className="mb-3 font-display text-xl font-bold text-ink">Riwayat</h2>
              <PickupList items={past} />
            </section>
          )}
        </div>
      )}
    </>
  );
}

export function JemputBaru() {
  const nav = useNavigate();
  const sites = useLoad(() => supabase.from('sites').select('id,name,status,pickup_days,pickup_time,est_kg').eq('status', 'aktif').order('name'), []);
  const today = isoDate();
  const [f, setF] = useState({ site: '', date: addDays(today, 1), time: '', est: '', note: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  if (sites.loading) return <Spinner />;
  const list = sites.data || [];
  const site = list.find((s) => s.id === (f.site || list[0]?.id));

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    const est = f.est ? Number(String(f.est).replace(',', '.')) : null;
    if (est != null && !(est > 0 && est <= 5000)) return setErr('Perkiraan berat tidak wajar.');
    setBusy(true);
    const { data, error } = await supabase.rpc('request_pickup', { p_site: site.id, p_date: f.date, p_time: f.time || null, p_est_kg: est, p_note: f.note });
    setBusy(false);
    if (error) return setErr(pesanGalat(error));
    nav(`/app/jemput/${data}`, { replace: true });
  };

  return (
    <>
      <Link to="/app/jemput" className="text-sm font-semibold text-forest underline underline-offset-4">← Jemput</Link>
      <div className="mt-4"><PageHeader title="Minta jemput" lead="Untuk sisa di luar jadwal rutin, misalnya setelah acara. Tim akan menetapkan driver dan mengabari Anda." /></div>
      {!list.length ? (
        <Empty title="Belum ada lokasi aktif">Permintaan jemput bisa dibuat setelah lokasi diverifikasi tim. <Link to="/app/lokasi" className="font-semibold text-forest underline">Lihat lokasi</Link></Empty>
      ) : (
        <Card className="max-w-2xl">
          <form onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
            <Field label="Lokasi" className="sm:col-span-2" hint={site ? `Jadwal rutin: ${daysText(site.pickup_days)}${site.pickup_time ? `, ${site.pickup_time.slice(0, 5)}` : ''}` : undefined}>
              {(a) => <Select {...a} value={site?.id || ''} onChange={set('site')}>{list.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>}
            </Field>
            <Field label="Tanggal">{(a) => <Input {...a} type="date" required min={today} max={addDays(today, 30)} value={f.date} onChange={set('date')} />}</Field>
            <Field label="Jam siap diambil" optional>{(a) => <Input {...a} type="time" value={f.time} onChange={set('time')} />}</Field>
            <Field label="Perkiraan berat (kg)" optional hint={site?.est_kg ? `Biasanya ${kg(site.est_kg)}` : undefined}>
              {(a) => <Input {...a} inputMode="decimal" value={f.est} onChange={set('est')} placeholder="contoh: 25" />}
            </Field>
            <Field label="Catatan untuk tim" optional className="sm:col-span-2">{(a) => <Textarea {...a} value={f.note} onChange={set('note')} maxLength={500} placeholder="Contoh: sisa katering acara, 3 ember" />}</Field>
            {err && <Notice tone="error" className="sm:col-span-2">{err}</Notice>}
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" busy={busy}>Kirim permintaan</Button>
              <Button variant="ghost" onClick={() => nav('/app/jemput')}>Batal</Button>
            </div>
          </form>
        </Card>
      )}
    </>
  );
}
