import { supabase } from '../../lib/supabase';

export const BUCKET = 'pickup-photos';

/** Perkecil foto di perangkat (sisi terpanjang 1600 px, JPEG) agar unggahan ringan di sinyal lemah. */
export async function compress(file, max = 1600, quality = 0.8) {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  return new Promise((res) => c.toBlob((b) => res(b || file), 'image/jpeg', quality));
}

/**
 * Unggah foto ke <id jemput>/…; kembalikan daftar path untuk weigh_pickup.
 * stamp tetap untuk satu setoran, jadi bila unggahan terputus lalu diulang, foto yang sudah masuk tidak dobel.
 */
export async function uploadPhotos(pickupId, blobs, stamp = Date.now()) {
  const paths = [];
  for (let i = 0; i < blobs.length; i++) {
    const path = `${pickupId}/${stamp}-${i + 1}.jpg`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, blobs[i], { contentType: 'image/jpeg', upsert: false });
    if (error && !(String(error.statusCode) === '409' || /already exists|duplicate/i.test(error.message || ''))) throw error;
    paths.push(path);
  }
  return paths;
}

/**
 * Cek cepat kualitas foto di perangkat (tanpa sinyal): terlalu gelap atau buram.
 * Kecerahan = rata-rata luminans; ketajaman = ragam Laplacian pada versi kecil 160 px.
 * Hanya petunjuk untuk memotret ulang, bukan penilaian isi.
 */
export async function photoQuality(blob) {
  const bmp = await createImageBitmap(blob).catch(() => null);
  if (!bmp) return { dark: false, blurry: false };
  const s = Math.min(1, 160 / Math.max(bmp.width, bmp.height));
  const w = Math.max(3, Math.round(bmp.width * s)), h = Math.max(3, Math.round(bmp.height * s));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0, w, h); bmp.close?.();
  const px = ctx.getImageData(0, 0, w, h).data;
  const g = new Float32Array(w * h);
  let sum = 0;
  for (let i = 0; i < w * h; i++) { g[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]; sum += g[i]; }
  const mean = sum / (w * h);
  let n = 0, m = 0, m2 = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const v = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w];
    n++; const d = v - m; m += d / n; m2 += d * (v - m);
  }
  const sharp = n ? m2 / n : 0;
  return { dark: mean < 55, blurry: sharp < 25, mean: Math.round(mean), sharp: Math.round(sharp) };
}

/** Perkecil lagi untuk dikirim ke saran AI (sisi 1024 px), kembalikan base64 JPEG tanpa awalan. */
export async function toBase64Jpeg(blob, max = 1024) {
  const small = await compress(blob, max, 0.75);
  const buf = new Uint8Array(await small.arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}

export async function signedPhotos(paths) {
  if (!paths?.length) return [];
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
  if (error) throw error;
  return (data || []).map((d) => d.signedUrl).filter(Boolean);
}
