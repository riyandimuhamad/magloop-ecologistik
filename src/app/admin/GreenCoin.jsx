import { useMemo, useState } from 'react';
import { supabase, pesanGalat } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { useSettings } from '../../lib/settings';
import { rupiah } from '../../lib/coinRules';
import { Badge, Button, Card, Field, Input, Notice, PageHeader, Spinner, Textarea } from '../../components/ui';
import { tanggal } from '../../lib/format';

const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
const FIELDS = [
  { k: 'dapur', col: 'dapur_gc_per_kg', label: 'Dapur, GC per kg', hint: 'Untuk setoran nilai A/B yang dikonfirmasi dapur.', min: 0, max: 100, step: 0.5 },
  { k: 'driver', col: 'driver_gc_per_kg', label: 'Driver, GC per kg', hint: 'Upah per kg terkonfirmasi.', min: 0, max: 100, step: 0.5 },
  { k: 'rp', col: 'rp_per_gc', label: 'Nilai tukar, Rp per 1 GC', hint: 'Contoh: 100 berarti 10 GC = Rp1.000.', min: 1, max: 10000, step: 1 },
  { k: 'min', col: 'min_redeem_gc', label: 'Minimal tukar (GC)', hint: 'Saldo minimal untuk mengajukan penukaran.', min: 0, max: 1000000, step: 10 },
  { k: 'b', col: 'grade_b_percent', label: 'Koin untuk nilai B (%)', hint: '100 = koin penuh. Nilai C selalu 0.', min: 0, max: 100, step: 5 },
];

function statusOf(row, currentId) {
  if (row.id === currentId) return ['berlaku', 'Berlaku'];
  return new Date(row.effective_from) > new Date() ? ['terjadwal', 'Terjadwal'] : ['lampau', 'Lampau'];
}

// datetime-local ↔ ISO, dalam waktu lokal peramban.
const toLocalInput = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };

export default function GreenCoin() {
  const { reload: reloadPublic } = useSettings();
  const hist = useLoad(async () => {
    const h = await supabase.from('coin_settings').select('*').order('effective_from', { ascending: false }).order('id', { ascending: false }).limit(100);
    const ids = [...new Set((h.data || []).map((r) => r.created_by).filter(Boolean))];
    const who = ids.length ? await supabase.from('profiles').select('id,full_name').in('id', ids) : { data: [] };
    return { data: { rows: h.data || [], who: Object.fromEntries((who.data || []).map((w) => [w.id, w.full_name])) }, error: h.error };
  }, []);

  const rows = useMemo(() => hist.data?.rows || [], [hist.data]);
  const current = useMemo(() => rows.filter((r) => new Date(r.effective_from) <= new Date()).sort((a, b) => new Date(b.effective_from) - new Date(a.effective_from) || b.id - a.id)[0], [rows]);

  if (hist.loading) return <Spinner />;
  if (!current) return <Notice tone="error">{hist.error || 'Pengaturan koin belum ada. Jalankan migrasi database.'}</Notice>;
  return <Editor current={current} rows={rows} who={hist.data.who} onSaved={() => { hist.reload(); reloadPublic(); }} />;
}

function Editor({ current, rows, who, onSaved }) {
  const init = () => Object.fromEntries(FIELDS.map((f) => [f.k, String(Number(current[f.col]))]));
  const [form, setForm] = useState(init);
  const [when, setWhen] = useState('now');
  const [at, setAt] = useState(() => toLocalInput(Date.now() + 864e5));
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [cancelling, setCancelling] = useState(null);

  const next = Object.fromEntries(FIELDS.map((f) => [f.k, Number(form[f.k])]));
  const cur = Object.fromEntries(FIELDS.map((f) => [f.k, Number(current[f.col])]));
  const changed = FIELDS.some((f) => next[f.k] !== cur[f.k]);
  const invalid = FIELDS.find((f) => form[f.k] === '' || !Number.isFinite(next[f.k]) || next[f.k] < f.min || next[f.k] > f.max);

  // Pratinjau: satu setoran 20 kg nilai A dan B, serta 30 kg × 26 jemput per bulan.
  const ex = (r, kg, grade) => kg * r.dapur * (grade === 'B' ? r.b / 100 : 1);
  const preview = [
    ['Setoran 20 kg, nilai A', (r) => `${nf.format(ex(r, 20, 'A'))} GC · ${rupiah(ex(r, 20, 'A') * r.rp)}`],
    ['Setoran 20 kg, nilai B', (r) => `${nf.format(ex(r, 20, 'B'))} GC · ${rupiah(ex(r, 20, 'B') * r.rp)}`],
    ['Driver mengangkut 20 kg', (r) => `${nf.format(20 * r.driver)} GC · ${rupiah(20 * r.driver * r.rp)}`],
    ['Restoran 30 kg × 26 jemput/bulan', (r) => rupiah(ex(r, 780, 'A') * r.rp)],
    ['Minimal tukar', (r) => `${nf.format(r.min)} GC · ${rupiah(r.min * r.rp)}`],
  ];

  const save = async (e) => {
    e.preventDefault();
    if (invalid) return setMsg({ tone: 'error', text: `${invalid.label}: harus antara ${nf.format(invalid.min)} dan ${nf.format(invalid.max)}.` });
    if (reason.trim().length < 5) return setMsg({ tone: 'error', text: 'Tulis alasan perubahan (minimal 5 huruf). Alasan tampil di riwayat.' });
    const effective = when === 'now' ? new Date() : new Date(at);
    if (when === 'later' && !(effective > new Date())) return setMsg({ tone: 'error', text: 'Tanggal berlaku harus di masa depan.' });
    setBusy(true); setMsg(null);
    const { error } = await supabase.rpc('set_coin_settings', {
      p_dapur: next.dapur, p_driver: next.driver, p_rp_per_gc: next.rp, p_min_redeem: Math.round(next.min), p_grade_b: Math.round(next.b),
      p_reason: reason.trim(), p_effective_from: effective.toISOString(),
    });
    setBusy(false);
    if (error) return setMsg({ tone: 'error', text: pesanGalat(error) });
    setReason('');
    setMsg({ tone: 'ok', text: when === 'now' ? 'Tarif baru berlaku sekarang. Halaman depan dan aplikasi sudah memakai angka ini.' : `Tarif baru dijadwalkan berlaku ${tanggal(effective)}.` });
    onSaved();
  };

  const cancel = async (id) => {
    setCancelling(id);
    const { error } = await supabase.rpc('cancel_coin_settings', { p_id: id });
    setCancelling(null);
    setMsg(error ? { tone: 'error', text: pesanGalat(error) } : { tone: 'ok', text: 'Jadwal tarif dibatalkan.' });
    onSaved();
  };

  return (
    <>
      <PageHeader title="Pengaturan GreenCoin" lead="Perubahan dibuat sebagai versi baru dan tidak berlaku surut: setoran yang sudah tercatat tetap memakai tarif saat itu." />
      <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        <Card as="form" onSubmit={save}>
          <div className="grid gap-5 sm:grid-cols-2">
            {FIELDS.map((f) => (
              <Field key={f.k} label={f.label} hint={next[f.k] !== cur[f.k] && form[f.k] !== '' ? `Sekarang ${nf.format(cur[f.k])} → ${nf.format(next[f.k])}` : f.hint}>
                {(a) => <Input {...a} type="number" inputMode="decimal" min={f.min} max={f.max} step={f.step} required value={form[f.k]} onChange={(e) => setForm({ ...form, [f.k]: e.target.value })} />}
              </Field>
            ))}
          </div>
          <fieldset className="mt-6 border-t border-line pt-5">
            <legend className="text-sm font-semibold text-ink">Mulai berlaku</legend>
            <div className="mt-3 flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2"><input type="radio" name="when" checked={when === 'now'} onChange={() => setWhen('now')} className="accent-forest" />Sekarang</label>
              <label className="flex items-center gap-2"><input type="radio" name="when" checked={when === 'later'} onChange={() => setWhen('later')} className="accent-forest" />Pada tanggal</label>
              {when === 'later' && <input type="datetime-local" aria-label="Tanggal dan jam mulai berlaku" value={at} onChange={(e) => setAt(e.target.value)} className="rounded-xl border border-line bg-white px-3 py-1.5 text-ink" />}
            </div>
          </fieldset>
          <Field label="Alasan perubahan" hint="Tampil di riwayat dan log aktivitas." className="mt-5">{(a) => <Textarea {...a} rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="mis. Penyesuaian harga kasgot bulan Januari" />}</Field>
          {msg && <Notice tone={msg.tone} className="mt-5">{msg.text}</Notice>}
          <div className="mt-6 flex flex-wrap gap-3">
            <Button type="submit" busy={busy} disabled={!changed}>{when === 'now' ? 'Simpan & berlakukan' : 'Jadwalkan'}</Button>
            {changed && <Button variant="ghost" onClick={() => setForm(init())}>Kembalikan</Button>}
          </div>
        </Card>

        <Card className="self-start">
          <p className="font-semibold text-ink">Pratinjau dampak</p>
          <table className="mt-4 w-full text-sm">
            <thead><tr className="text-left text-muted"><th className="pb-2 font-medium">Contoh</th><th className="pb-2 font-medium">Sekarang</th>{changed && !invalid && <th className="pb-2 font-medium">Baru</th>}</tr></thead>
            <tbody className="divide-y divide-line">
              {preview.map(([label, fn]) => (
                <tr key={label}><td className="py-2.5 pr-3 text-muted">{label}</td><td className="py-2.5 pr-3 text-ink">{fn(cur)}</td>{changed && !invalid && <td className="py-2.5 font-semibold text-forest">{fn(next)}</td>}</tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <h2 className="mt-12 font-display text-xl font-bold text-ink">Riwayat tarif</h2>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-white/80">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-line text-muted"><tr>
            <th className="px-4 py-3 font-medium">Mulai berlaku</th><th className="px-4 py-3 font-medium">Dapur</th><th className="px-4 py-3 font-medium">Driver</th><th className="px-4 py-3 font-medium">Rp/GC</th><th className="px-4 py-3 font-medium">Min. tukar</th><th className="px-4 py-3 font-medium">Nilai B</th><th className="px-4 py-3 font-medium">Alasan</th><th className="px-4 py-3" />
          </tr></thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => {
              const [tone, label] = statusOf(r, current.id);
              return (
                <tr key={r.id}>
                  <td className="px-4 py-3"><span className="block text-ink">{tanggal(r.effective_from)}</span><Badge tone={tone}>{label}</Badge></td>
                  <td className="px-4 py-3">{nf.format(r.dapur_gc_per_kg)}</td><td className="px-4 py-3">{nf.format(r.driver_gc_per_kg)}</td>
                  <td className="px-4 py-3">{nf.format(r.rp_per_gc)}</td><td className="px-4 py-3">{nf.format(r.min_redeem_gc)}</td><td className="px-4 py-3">{r.grade_b_percent}%</td>
                  <td className="max-w-64 px-4 py-3 text-muted">{r.reason}<span className="block text-xs">{who[r.created_by] || 'Sistem'}</span></td>
                  <td className="px-4 py-3 text-right">{tone === 'terjadwal' && <Button size="sm" variant="danger" busy={cancelling === r.id} onClick={() => cancel(r.id)}>Batalkan</Button>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
