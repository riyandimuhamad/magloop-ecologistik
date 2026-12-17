import { useEffect, useRef, useState } from 'react';
import { Button, Notice } from '../../components/ui';

// Baca QR dari gambar: pakai BarcodeDetector bawaan peramban bila ada, selain itu jsQR (dimuat saat perlu).
let detector;
async function decode(source, w, h) {
  if ('BarcodeDetector' in window) {
    try {
      detector ||= new window.BarcodeDetector({ formats: ['qr_code'] });
      const r = await detector.detect(source);
      if (r[0]?.rawValue) return r[0].rawValue;
      return null;
    } catch { /* jatuh ke jsQR */ }
  }
  const { default: jsQR } = await import('jsqr');
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, w, h);
  return jsQR(ctx.getImageData(0, 0, w, h).data, w, h)?.data || null;
}

/** Pemindai QR lewat kamera belakang, dengan cadangan: ambil foto QR. Memanggil onResult(teks). */
export default function QrScanner({ onResult, onCancel }) {
  const video = useRef(null);
  const [err, setErr] = useState('');
  const [camera, setCamera] = useState('meminta');
  const done = useRef(false);

  useEffect(() => {
    let stream; let timer; let alive = true;
    const finish = (text) => { if (done.current) return; done.current = true; onResult(text); };
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { setCamera('tidak'); return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (!alive) return stream.getTracks().forEach((t) => t.stop());
        video.current.srcObject = stream;
        await video.current.play();
        setCamera('aktif');
        const tick = async () => {
          if (!alive || done.current) return;
          const v = video.current;
          if (v && v.videoWidth) {
            const s = Math.min(1, 640 / v.videoWidth);
            const text = await decode(v, Math.round(v.videoWidth * s), Math.round(v.videoHeight * s)).catch(() => null);
            if (text) return finish(text);
          }
          timer = setTimeout(tick, 250);
        };
        tick();
      } catch {
        if (alive) setCamera('tidak');
      }
    })();
    return () => { alive = false; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, [onResult]);

  const fromPhoto = async (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    setErr('');
    const bmp = await createImageBitmap(f).catch(() => null);
    if (!bmp) return setErr('Foto tidak bisa dibaca. Coba lagi.');
    const s = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
    const text = await decode(bmp, Math.round(bmp.width * s), Math.round(bmp.height * s)).catch(() => null);
    if (text) { done.current = true; onResult(text); } else setErr('QR tidak terbaca di foto itu. Dekatkan kamera ke stiker dan pastikan cukup terang.');
  };

  return (
    <div>
      <div className="relative overflow-hidden rounded-2xl bg-ink" style={{ aspectRatio: '1 / 1' }}>
        <video ref={video} muted playsInline className={`h-full w-full object-cover ${camera === 'aktif' ? '' : 'hidden'}`} />
        {camera === 'aktif' && (
          <div className="pointer-events-none absolute inset-[16%] rounded-3xl border-2 border-ochre/90 shadow-[0_0_0_999px_rgba(23,38,29,0.45)]" aria-hidden="true" />
        )}
        {camera !== 'aktif' && (
          <div className="grid h-full place-items-center p-6 text-center text-sm text-paper/80">
            {camera === 'meminta' ? 'Membuka kamera…' : 'Kamera tidak bisa dibuka. Izinkan akses kamera di peramban, atau ambil foto QR di bawah.'}
          </div>
        )}
      </div>
      <p className="mt-3 text-center text-sm text-muted">Arahkan kamera ke stiker QR di titik ambil.</p>
      {err && <Notice tone="error" className="mt-3">{err}</Notice>}
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <label className="inline-flex cursor-pointer items-center justify-center rounded-full border border-line bg-white px-3.5 py-1.5 text-sm font-semibold text-ink hover:border-forest">
          Ambil foto QR
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={fromPhoto} />
        </label>
        {onCancel && <Button variant="ghost" size="sm" onClick={onCancel}>Batal</Button>}
      </div>
    </div>
  );
}
