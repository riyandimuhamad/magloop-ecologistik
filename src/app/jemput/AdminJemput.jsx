import { useState } from 'react';
import { supabase, pesanGalat } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { Button, Card, Field, Input, Notice, PageHeader, Select, Spinner } from '../../components/ui';
import { PickupList } from './PickupRow';
import { PICKUP_STATUS, addDays, isoDate } from './status';

const TABS = [['tindakan', 'Perlu tindakan'], ['tinjau', 'Ditinjau'], ['tanggal', 'Per tanggal'], ['semua', 'Semua']];

/** Admin: antrean penjemputan, jadwal rutin, dan tinjauan. Memuat 60 hari terakhir + semua yang akan datang. */
export default function AdminJemput() {
  const today = isoDate();
  const list = useLoad(async () => {
    const r = await supabase.from('pickup_cards')
      .select('id,site_name,site_city,status,kind,scheduled_date,scheduled_time,weight_kg,grade,driver_id,driver_name,flags,weighed_at,dapur_org')
      .gte('scheduled_date', addDays(today, -60)).order('scheduled_date').order('scheduled_time', { ascending: true, nullsFirst: false }).limit(1000);
    const now = Date.now();
    // Tandai setoran yang 24 jam belum ditanggapi dapur.
    return { ...r, data: (r.data || []).map((p) => ({ ...p, late: p.status === 'ditimbang' && p.weighed_at && now - new Date(p.weighed_at) > 24 * 3600e3 })) };
  }, []);
  const [tab, setTab] = useState('tindakan');
  const [date, setDate] = useState(today);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(null);
  const items = list.data || [];

  const needAction = items.filter((p) => p.status === 'diminta' || (p.status === 'dijadwalkan' && !p.driver_id));
  const late = items.filter((p) => p.late);
  const review = items.filter((p) => p.status === 'dipersoalkan' || (p.flags?.length && ['ditimbang', 'dikonfirmasi', 'diterima'].includes(p.status) && p.flags.some((f) => f !== 'dipersoalkan')));
  const onDate = items.filter((p) => p.scheduled_date === date);
  const all = items.filter((p) => !status || p.status === status).slice().reverse();
  const counts = { tindakan: needAction.length, tinjau: review.length, tanggal: onDate.length, semua: items.length };

  const generate = async () => {
    setBusy('gen'); setMsg(null);
    const { data, error } = await supabase.rpc('generate_routine_pickups', { p_date: date });
    setBusy('');
    setMsg(error ? { tone: 'error', text: pesanGalat(error) } : { tone: 'ok', text: data ? `${data} jadwal rutin dibuat untuk tanggal ini. Tugaskan driver di tiap jemput.` : 'Tidak ada jadwal baru: semua lokasi dengan hari jemput ini sudah terjadwal.' });
    list.reload();
  };
  const autoConfirm = async () => {
    setBusy('auto'); setMsg(null);
    const { data, error } = await supabase.rpc('auto_confirm_pickups', {});
    setBusy('');
    setMsg(error ? { tone: 'error', text: pesanGalat(error) } : { tone: 'ok', text: `${data} setoran dikonfirmasi otomatis.` });
    list.reload();
  };

  return (
    <>
      <PageHeader title="Penjemputan" lead="Buat jadwal rutin, tugaskan driver, dan tinjau setoran yang dipersoalkan atau janggal." />
      {msg && <Notice tone={msg.tone} className="mb-6">{msg.text}</Notice>}
      {list.error && <Notice tone="error" className="mb-6">{list.error}</Notice>}
      {late.length > 0 && (
        <Notice tone="warn" className="mb-6">
          {late.length} setoran sudah lebih dari 24 jam belum ditanggapi dapur.{' '}
          <button type="button" onClick={autoConfirm} disabled={busy === 'auto'} className="font-semibold underline underline-offset-4">Konfirmasi otomatis sekarang</button>
        </Notice>
      )}
      <div role="tablist" aria-label="Tampilan" className="mb-6 flex flex-wrap gap-1 rounded-2xl bg-sand/60 p-1">
        {TABS.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${tab === k ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>
            {l} <span className="ml-1 font-mono text-xs">{counts[k]}</span>
          </button>
        ))}
      </div>
      {list.loading ? <Spinner /> : (
        <>
          {tab === 'tindakan' && (
            <PickupList items={needAction} sub={(p) => `${p.kind === 'permintaan' ? 'Permintaan' : 'Rutin'} · ${p.driver_name || 'belum ada driver'}`}
              empty={<p className="text-muted">Semua permintaan sudah dijadwalkan dan punya driver.</p>} />
          )}
          {tab === 'tinjau' && <PickupList items={review} sub={(p) => p.driver_name} showFlags empty={<p className="text-muted">Tidak ada yang perlu ditinjau.</p>} />}
          {tab === 'tanggal' && (
            <>
              <Card className="mb-4">
                <div className="flex flex-wrap items-end gap-3">
                  <Field label="Tanggal">{(a) => <Input {...a} type="date" value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
                  <Button variant="secondary" busy={busy === 'gen'} disabled={date < today} onClick={generate}>Buat jadwal rutin</Button>
                </div>
                <p className="mt-2 text-sm text-muted">Membuat jemput untuk setiap lokasi aktif yang hari jemputnya jatuh di tanggal ini. Aman diulang: yang sudah ada dilewati.</p>
              </Card>
              <PickupList items={onDate} sub={(p) => p.driver_name || 'belum ada driver'} empty={<p className="text-muted">Belum ada jemput di tanggal ini.</p>} />
            </>
          )}
          {tab === 'semua' && (
            <>
              <div className="mb-4 max-w-xs">
                <Field label="Status">{(a) => (
                  <Select {...a} value={status} onChange={(e) => setStatus(e.target.value)}>
                    <option value="">Semua status</option>
                    {Object.entries(PICKUP_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </Select>
                )}</Field>
              </div>
              <PickupList items={all} sub={(p) => p.driver_name} showFlags empty={<p className="text-muted">Tidak ada data.</p>} />
            </>
          )}
        </>
      )}
    </>
  );
}
