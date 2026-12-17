import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase, pesanGalat } from '../../lib/supabase';
import { useSettings } from '../../lib/settings';
import { Button, Field, Input, Notice, Textarea } from '../../components/ui';
import QrScanner from './QrScanner';
import { GRADES, gc, kg } from './status';
import { compress, uploadPhotos } from './photos';

/** Langkah driver di lokasi: pindai QR → isi berat, nilai, foto → kirim. */
export default function WeighForm({ pickup, onDone, onCancel }) {
  const { coin } = useSettings();
  const [token, setToken] = useState('');
  const [checking, setChecking] = useState(false);
  const [scanErr, setScanErr] = useState('');
  const [pos, setPos] = useState(null);
  const [grade, setGrade] = useState('A');
  const [weight, setWeight] = useState('');
  const [photos, setPhotos] = useState([]); // { blob, url }
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');

  // Lepas pratinjau foto dari memori saat formulir ditutup.
  const made = useRef([]);
  useEffect(() => { const list = made.current; return () => list.forEach((u) => URL.revokeObjectURL(u)); }, []);

  const onScan = useCallback(async (text) => {
    setChecking(true); setScanErr('');
    // Titik GPS dicatat sebagai bukti tambahan bila diizinkan; tidak wajib.
    navigator.geolocation?.getCurrentPosition((g) => setPos({ lat: g.coords.latitude, lng: g.coords.longitude }), () => {}, { timeout: 8000, maximumAge: 60000 });
    const { data, error } = await supabase.rpc('check_pickup_qr', { p_pickup: pickup.id, p_token: text });
    setChecking(false);
    if (error) return setScanErr(pesanGalat(error));
    if (!data) return setScanErr('QR ini bukan milik lokasi tugas ini. Pastikan Anda di lokasi yang benar, lalu pindai lagi.');
    setToken(text);
  }, [pickup.id]);

  const addPhotos = async (e) => {
    const files = [...(e.target.files || [])]; e.target.value = '';
    const room = 4 - photos.length;
    const list = await Promise.all(files.slice(0, room).map(async (f) => { const blob = await compress(f); const url = URL.createObjectURL(blob); made.current.push(url); return { blob, url }; }));
    setPhotos((p) => [...p, ...list]);
  };
  const removePhoto = (i) => setPhotos((p) => p.filter((_, j) => j !== i));

  const w = Number(String(weight).replace(',', '.'));
  const tooHeavy = pickup.est_kg && w > pickup.est_kg * 3;
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (grade !== 'C' && !(w > 0 && w <= 2000)) return setErr('Isi berat antara 0,1 dan 2.000 kg.');
    if (!photos.length) return setErr('Ambil minimal 1 foto: angka timbangan dan isi wadah.');
    if (grade === 'C' && note.trim().length < 5) return setErr('Untuk nilai C, tulis alasan tidak diangkut.');
    try {
      setBusy('Mengunggah foto…');
      const paths = await uploadPhotos(pickup.id, photos.map((p) => p.blob));
      setBusy('Menyimpan…');
      const { error } = await supabase.rpc('weigh_pickup', {
        p_pickup: pickup.id, p_token: token, p_grade: grade, p_weight: grade === 'C' && !(w > 0) ? null : w,
        p_photos: paths, p_note: note.trim() || null, p_lat: pos?.lat ?? null, p_lng: pos?.lng ?? null,
      });
      if (error) throw error;
      onDone();
    } catch (er) {
      setErr(pesanGalat(er));
    } finally { setBusy(''); }
  };

  if (!token) {
    return (
      <div className="mx-auto max-w-sm">
        <p className="mb-3 font-display text-xl font-bold text-ink">1. Pindai QR lokasi</p>
        {checking ? <Notice>Memeriksa QR…</Notice> : <QrScanner key={scanErr} onResult={onScan} onCancel={onCancel} />}
        {scanErr && <Notice tone="error" className="mt-3">{scanErr}</Notice>}
      </div>
    );
  }

  const estDapur = grade === 'C' || !(w > 0) ? null : w * coin.dapurGcPerKg * (grade === 'B' ? coin.gradeBPercent / 100 : 1);
  return (
    <form onSubmit={submit} className="space-y-5">
      <Notice tone="ok">QR cocok: {pickup.site_name}.{pos ? ' Lokasi GPS tercatat.' : ''}</Notice>
      <p className="font-display text-xl font-bold text-ink">2. Timbang &amp; foto</p>
      <fieldset>
        <legend className="text-sm font-medium text-ink">Nilai kualitas</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {Object.entries(GRADES).map(([g, label]) => (
            <label key={g} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm ${grade === g ? 'border-forest bg-[#E4EEDC]' : 'border-line bg-white'}`}>
              <input type="radio" name="grade" value={g} checked={grade === g} onChange={() => setGrade(g)} className="mt-0.5 accent-forest" />
              <span><b className="font-display text-lg">{g}</b><span className="block text-muted">{label.split(' · ')[1]}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Berat bersih (tanpa wadah)" optional={grade === 'C'} hint={pickup.est_kg ? `Perkiraan dapur: ${kg(pickup.est_kg)}` : undefined}
        error={tooHeavy ? 'Jauh di atas perkiraan. Periksa lagi; bila benar, tetap kirim dan admin akan meninjau.' : undefined}>
        {(a) => <Input {...a} inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="contoh: 18,5" className="max-w-48 text-lg" />}
      </Field>
      <div>
        <p className="text-sm font-medium text-ink">Foto ({photos.length}/4)</p>
        <p className="text-xs text-muted">Wajib: angka di timbangan. Tambahan: isi wadah dari atas.</p>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {photos.map((p, i) => (
            <div key={p.url} className="relative">
              <img src={p.url} alt={`Foto ${i + 1}`} className="aspect-square w-full rounded-xl object-cover" />
              <button type="button" onClick={() => removePhoto(i)} className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-ink/80 text-paper" aria-label={`Hapus foto ${i + 1}`}>×</button>
            </div>
          ))}
          {photos.length < 4 && (
            <label className="grid aspect-square cursor-pointer place-items-center rounded-xl border-2 border-dashed border-line text-center text-xs font-semibold text-forest hover:border-forest">
              + Foto
              <input type="file" accept="image/*" capture="environment" multiple className="sr-only" onChange={addPhotos} />
            </label>
          )}
        </div>
      </div>
      <Field label={grade === 'C' ? 'Alasan tidak diangkut' : 'Catatan'} optional={grade !== 'C'}>
        {(a) => <Textarea {...a} rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder={grade === 'C' ? 'Contoh: tercampur plastik dan tisu' : ''} />}
      </Field>
      {estDapur != null && <p className="text-sm text-muted">Perkiraan upah Anda {gc(w * coin.driverGcPerKg)}; dapur {gc(estDapur)}. Pasti setelah dapur mengonfirmasi.</p>}
      {err && <Notice tone="error">{err}</Notice>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" busy={!!busy}>{busy || (grade === 'C' ? 'Kirim: tidak diangkut' : 'Kirim setoran')}</Button>
        <Button variant="ghost" onClick={onCancel} disabled={!!busy}>Batal</Button>
      </div>
    </form>
  );
}
