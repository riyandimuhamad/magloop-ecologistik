import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase, pesanGalat } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { useSettings } from '../../lib/settings';
import { cacheGet, isNetworkError, qrHash, useOnline } from '../../lib/offline';
import { addToQueue } from '../../lib/queue';
import { Button, Field, Input, Notice, Textarea } from '../../components/ui';
import QrScanner from './QrScanner';
import { GRADES, gc, kg } from './status';
import { compress, photoQuality, toBase64Jpeg, uploadPhotos } from './photos';

// Tombol saran AI hanya tampil bila admin sudah memasang fungsi saran-foto (lihat docs/SUPABASE.md).
const AI_ON = import.meta.env.VITE_SARAN_AI === '1';

/** Kirim foto ke fungsi saran-foto. Kunci API ada di server, bukan di aplikasi. */
async function askAi(pickupId, photos) {
  const b64 = await Promise.all(photos.map((p) => toBase64Jpeg(p.blob)));
  const { data, error } = await supabase.functions.invoke('saran-foto', { body: { pickup_id: pickupId, photos: b64 } });
  if (error) {
    const body = await error.context?.json?.().catch(() => null);
    throw new Error(body?.error || (isNetworkError(error) ? 'Tidak bisa terhubung. Coba lagi saat sinyal bagus.' : 'Saran AI gagal. Nilai sendiri dari foto.'));
  }
  return data;
}

/** Langkah driver di lokasi: pindai QR → isi berat, nilai, foto → kirim (atau simpan di perangkat bila tanpa sinyal). */
export default function WeighForm({ pickup, onDone, onCancel }) {
  const { profile } = useAuth();
  const { coin } = useSettings();
  const online = useOnline();
  const [token, setToken] = useState('');
  const [qrNote, setQrNote] = useState('');
  const [checking, setChecking] = useState(false);
  const [scanErr, setScanErr] = useState('');
  const [pos, setPos] = useState(null);
  const [grade, setGrade] = useState('A');
  const [weight, setWeight] = useState('');
  const [photos, setPhotos] = useState([]); // { blob, url, q }
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [ai, setAi] = useState(null); // { loading } | { error } | hasil

  // Lepas pratinjau foto dari memori saat formulir ditutup.
  const made = useRef([]);
  useEffect(() => { const list = made.current; return () => list.forEach((u) => URL.revokeObjectURL(u)); }, []);

  const onScan = useCallback(async (text) => {
    setChecking(true); setScanErr(''); setQrNote('');
    // Titik GPS dicatat sebagai bukti tambahan bila diizinkan; tidak wajib.
    navigator.geolocation?.getCurrentPosition((g) => setPos({ lat: g.coords.latitude, lng: g.coords.longitude }), () => {}, { timeout: 8000, maximumAge: 60000 });
    let match = null;
    if (navigator.onLine) {
      const { data, error } = await supabase.rpc('check_pickup_qr', { p_pickup: pickup.id, p_token: text });
      if (!error) match = !!data;
      else if (!isNetworkError(error)) { setChecking(false); return setScanErr(pesanGalat(error)); }
    }
    if (match === null) {
      // Tanpa sinyal: cocokkan dengan sidik QR yang disimpan saat daftar tugas terakhir dibuka.
      const known = cacheGet(`qr:${profile.id}`)?.value?.[pickup.id];
      if (known) match = known === await qrHash(text);
      else { match = true; setQrNote('QR belum bisa dicek tanpa sinyal; server memeriksanya saat setoran dikirim.'); }
    }
    setChecking(false);
    if (!match) return setScanErr('QR ini bukan milik lokasi tugas ini. Pastikan Anda di lokasi yang benar, lalu pindai lagi.');
    setToken(text);
  }, [pickup.id, profile.id]);

  const addPhotos = async (e) => {
    const files = [...(e.target.files || [])]; e.target.value = '';
    const room = 4 - photos.length;
    const list = await Promise.all(files.slice(0, room).map(async (f) => {
      const blob = await compress(f);
      const url = URL.createObjectURL(blob); made.current.push(url);
      return { blob, url, q: await photoQuality(blob) };
    }));
    setPhotos((p) => [...p, ...list]);
    setAi(null);
  };
  const removePhoto = (i) => { setPhotos((p) => p.filter((_, j) => j !== i)); setAi(null); };

  const requestAi = async () => {
    setAi({ loading: true });
    try { setAi(await askAi(pickup.id, photos)); } catch (er) { setAi({ error: er.message }); }
  };

  const w = Number(String(weight).replace(',', '.'));
  const tooHeavy = pickup.est_kg && w > pickup.est_kg * 3;
  const weightOut = grade === 'C' && !(w > 0) ? null : w;

  const saveLocal = async (capturedAt) => {
    await addToQueue({
      user_id: profile.id, pickup_id: pickup.id, site_name: pickup.site_name, token, grade, weight: weightOut,
      note: note.trim() || null, lat: pos?.lat ?? null, lng: pos?.lng ?? null, captured_at: capturedAt,
      blobs: photos.map((p) => p.blob),
    });
    onDone(true);
  };

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (grade !== 'C' && !(w > 0 && w <= 2000)) return setErr('Isi berat antara 0,1 dan 2.000 kg.');
    if (!photos.length) return setErr('Ambil minimal 1 foto: angka timbangan dan isi wadah.');
    if (grade === 'C' && note.trim().length < 5) return setErr('Untuk nilai C, tulis alasan tidak diangkut.');
    const capturedAt = new Date().toISOString();
    try {
      if (!navigator.onLine) { setBusy('Menyimpan…'); await saveLocal(capturedAt); return; }
      setBusy('Mengunggah foto…');
      const paths = await uploadPhotos(pickup.id, photos.map((p) => p.blob));
      setBusy('Menyimpan…');
      const { error } = await supabase.rpc('weigh_pickup', {
        p_pickup: pickup.id, p_token: token, p_grade: grade, p_weight: weightOut,
        p_photos: paths, p_note: note.trim() || null, p_lat: pos?.lat ?? null, p_lng: pos?.lng ?? null,
      });
      if (error) throw error;
      onDone(false);
    } catch (er) {
      // Sinyal putus di tengah jalan: simpan di perangkat, jangan minta driver mengulang.
      if (isNetworkError(er)) { try { await saveLocal(capturedAt); } catch (e2) { setErr(`Gagal menyimpan di perangkat: ${pesanGalat(e2)}`); } }
      else setErr(pesanGalat(er));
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
  const weak = photos.map((p, i) => [i, p.q]).filter(([, q]) => q?.dark || q?.blurry);
  return (
    <form onSubmit={submit} className="space-y-5">
      <Notice tone={qrNote ? 'warn' : 'ok'}>{qrNote || `QR cocok: ${pickup.site_name}.`}{pos ? ' Lokasi GPS tercatat.' : ''}</Notice>
      {!online && <Notice tone="warn">Tanpa sinyal. Isi seperti biasa; setoran disimpan di perangkat dan dikirim otomatis saat online.</Notice>}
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
              <img src={p.url} alt={`Foto ${i + 1}`} className={`aspect-square w-full rounded-xl object-cover ${p.q?.dark || p.q?.blurry ? 'ring-2 ring-ochre' : ''}`} />
              {(p.q?.dark || p.q?.blurry) && <span className="absolute bottom-1 left-1 rounded-full bg-ink/85 px-2 py-0.5 text-[11px] font-semibold text-paper">{p.q.dark ? 'Gelap' : 'Buram'}</span>}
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
        {weak.length > 0 && (
          <p className="mt-2 text-sm text-[#6B4A0E]">
            Foto {weak.map(([i]) => i + 1).join(', ')} tampak {[...new Set(weak.map(([, q]) => (q.dark ? 'gelap' : 'buram')))].join(' dan ')}. Ambil ulang bila angka timbangan tidak terbaca jelas.
          </p>
        )}
      </div>

      {AI_ON && photos.length > 0 && (
        <div className="rounded-xl border border-line bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-ink">Ragu menilai? <span className="font-normal text-muted">Saran, keputusan tetap di Anda.</span></p>
            <Button size="sm" variant="secondary" busy={ai?.loading} disabled={!online} onClick={requestAi}>{online ? 'Minta saran AI' : 'Saran AI perlu sinyal'}</Button>
          </div>
          {ai?.error && <Notice tone="error" className="mt-3">{ai.error}</Notice>}
          {ai?.grade && (
            <div className="mt-3 space-y-2 text-sm" aria-live="polite">
              <p className="text-ink">Saran: <b className="font-display text-lg">{ai.grade}</b> <span className="text-muted">· keyakinan {ai.confidence}</span>{ai.grade !== grade && <span className="text-muted"> · Anda memilih {grade}</span>}</p>
              {ai.reasons?.length > 0 && <p className="text-muted">{ai.reasons.join(' ')}</p>}
              {ai.photo_issues?.length > 0 && <p className="text-[#6B4A0E]">Foto: {ai.photo_issues.join('; ')}</p>}
              {ai.scale_reading && <p className="text-muted">Angka timbangan terbaca: {ai.scale_reading}. Pastikan sama dengan yang Anda isi.</p>}
              {ai.grade !== grade && <Button size="sm" variant="ghost" onClick={() => setGrade(ai.grade)}>Pakai nilai {ai.grade}</Button>}
            </div>
          )}
        </div>
      )}

      <Field label={grade === 'C' ? 'Alasan tidak diangkut' : 'Catatan'} optional={grade !== 'C'}>
        {(a) => <Textarea {...a} rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder={grade === 'C' ? 'Contoh: tercampur plastik dan tisu' : ''} />}
      </Field>
      {estDapur != null && <p className="text-sm text-muted">Perkiraan upah Anda {gc(w * coin.driverGcPerKg)}; dapur {gc(estDapur)}. Pasti setelah dapur mengonfirmasi.</p>}
      {err && <Notice tone="error">{err}</Notice>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" busy={!!busy}>{busy || (!online ? 'Simpan di perangkat' : grade === 'C' ? 'Kirim: tidak diangkut' : 'Kirim setoran')}</Button>
        <Button variant="ghost" onClick={onCancel} disabled={!!busy}>Batal</Button>
      </div>
    </form>
  );
}
