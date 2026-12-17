import { useState } from 'react';
import { supabase, pesanGalat } from '../lib/supabase';
import { formatPhone, normalizePhone, validPhone } from '../lib/phone';
import { Button, Field, Input, Notice, Select, Textarea } from '../components/ui';
import { DAYS, SITE_KINDS } from './sites';

const toForm = (s = {}) => ({
  name: s.name || '', kind: s.kind || 'restoran', address: s.address || '', city: s.city || '',
  contact_name: s.contact_name || '', contact_phone: formatPhone(s.contact_phone), pickup_days: s.pickup_days || [1, 2, 3, 4, 5],
  pickup_time: s.pickup_time ? s.pickup_time.slice(0, 5) : '15:00', est_kg: s.est_kg ?? '', notes: s.notes || '',
  lat: s.lat ?? '', lng: s.lng ?? '',
});

/** Formulir tambah/ubah lokasi dapur. Dipakai pemilik dapur dan admin. */
export default function SiteForm({ site, onSaved, onCancel }) {
  const [form, setForm] = useState(() => toForm(site));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [geo, setGeo] = useState('');
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const toggleDay = (d) => setForm((f) => ({ ...f, pickup_days: f.pickup_days.includes(d) ? f.pickup_days.filter((x) => x !== d) : [...f.pickup_days, d].sort() }));

  const locate = () => {
    if (!navigator.geolocation) return setGeo('Peramban ini tidak mendukung lokasi.');
    setGeo('Mencari lokasi…');
    navigator.geolocation.getCurrentPosition(
      (p) => { setForm((f) => ({ ...f, lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6) })); setGeo('Titik tersimpan dari lokasi HP Anda.'); },
      () => setGeo('Lokasi tidak bisa diambil. Izinkan akses lokasi atau lewati saja.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const submit = async (e) => {
    e.preventDefault();
    const phone = form.contact_phone ? normalizePhone(form.contact_phone) : null;
    if (phone && !validPhone(phone)) return setErr('Nomor WhatsApp penanggung jawab belum benar.');
    const row = {
      name: form.name.trim(), kind: form.kind, address: form.address.trim(), city: form.city.trim() || null,
      contact_name: form.contact_name.trim() || null, contact_phone: phone, pickup_days: form.pickup_days,
      pickup_time: form.pickup_time || null, est_kg: form.est_kg === '' ? null : Number(form.est_kg), notes: form.notes.trim() || null,
      lat: form.lat === '' ? null : Number(form.lat), lng: form.lng === '' ? null : Number(form.lng),
    };
    setBusy(true); setErr('');
    const q = site ? supabase.from('sites').update(row).eq('id', site.id) : supabase.from('sites').insert(row);
    const { data, error } = await q.select().single();
    setBusy(false);
    if (error) return setErr(pesanGalat(error));
    onSaved(data);
  };

  return (
    <form onSubmit={submit}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Nama lokasi" hint="Nama yang dikenali driver, mis. Dapur belakang Hotel Contoh.">{(a) => <Input {...a} required minLength={2} maxLength={120} value={form.name} onChange={set('name')} />}</Field>
        <Field label="Jenis">{(a) => <Select {...a} value={form.kind} onChange={set('kind')}>{Object.entries(SITE_KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>}</Field>
        <Field label="Alamat lengkap" hint="Sertakan patokan: pintu belakang, dekat parkir, dll." className="sm:col-span-2">{(a) => <Textarea {...a} required minLength={5} maxLength={300} rows={2} value={form.address} onChange={set('address')} />}</Field>
        <Field label="Kota / kabupaten">{(a) => <Input {...a} maxLength={80} value={form.city} onChange={set('city')} />}</Field>
        <div>
          <p className="text-sm font-medium text-ink">Titik peta <span className="font-normal text-muted">(opsional)</span></p>
          <div className="mt-1.5 flex flex-wrap items-center gap-3">
            <Button variant="secondary" size="sm" onClick={locate}>Pakai lokasi HP</Button>
            {form.lat !== '' && <span className="font-mono text-xs text-muted">{form.lat}, {form.lng}</span>}
          </div>
          {geo && <p className="mt-1.5 text-xs text-muted" role="status">{geo}</p>}
        </div>
        <Field label="Penanggung jawab di lokasi" optional>{(a) => <Input {...a} maxLength={120} value={form.contact_name} onChange={set('contact_name')} />}</Field>
        <Field label="WhatsApp penanggung jawab" optional>{(a) => <Input {...a} type="tel" inputMode="tel" placeholder="0812 3456 7890" value={form.contact_phone} onChange={set('contact_phone')} />}</Field>
      </div>

      <fieldset className="mt-6 border-t border-line pt-6">
        <legend className="text-sm font-semibold text-ink">Jadwal jemput yang diinginkan</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {DAYS.map(([d, l]) => {
            const on = form.pickup_days.includes(d);
            return (
              <button key={d} type="button" aria-pressed={on} onClick={() => toggleDay(d)}
                className={`h-10 w-12 rounded-xl text-sm font-semibold transition ${on ? 'bg-forest text-paper' : 'border border-line bg-white text-muted hover:border-forest'}`}>{l}</button>
            );
          })}
        </div>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Field label="Jam jemput">{(a) => <Input {...a} type="time" value={form.pickup_time} onChange={set('pickup_time')} />}</Field>
          <Field label="Perkiraan sisa makanan per jemput (kg)" optional>{(a) => <Input {...a} type="number" min="0" max="5000" step="0.5" value={form.est_kg} onChange={set('est_kg')} />}</Field>
        </div>
        <p className="mt-3 text-xs text-muted">Jadwal final disepakati bersama tim saat survei.</p>
      </fieldset>

      <Field label="Catatan untuk driver" optional className="mt-6">{(a) => <Textarea {...a} maxLength={1000} value={form.notes} onChange={set('notes')} />}</Field>
      {err && <Notice tone="error" className="mt-5">{err}</Notice>}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button type="submit" busy={busy}>{site ? 'Simpan perubahan' : 'Tambah lokasi'}</Button>
        {onCancel && <Button variant="ghost" onClick={onCancel}>Batal</Button>}
      </div>
    </form>
  );
}
