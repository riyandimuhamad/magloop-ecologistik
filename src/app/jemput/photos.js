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

/** Unggah foto ke <id jemput>/…; kembalikan daftar path untuk weigh_pickup. */
export async function uploadPhotos(pickupId, blobs) {
  const stamp = Date.now();
  const paths = [];
  for (let i = 0; i < blobs.length; i++) {
    const path = `${pickupId}/${stamp}-${i + 1}.jpg`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, blobs[i], { contentType: 'image/jpeg', upsert: false });
    if (error) throw error;
    paths.push(path);
  }
  return paths;
}

export async function signedPhotos(paths) {
  if (!paths?.length) return [];
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
  if (error) throw error;
  return (data || []).map((d) => d.signedUrl).filter(Boolean);
}
