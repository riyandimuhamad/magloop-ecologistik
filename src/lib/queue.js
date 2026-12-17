import { useCallback, useEffect, useState } from 'react';
import { supabase, pesanGalat } from './supabase';
import { isNetworkError } from './offline';
import { uploadPhotos } from '../app/jemput/photos';
import { PICKUP_STATUS } from '../app/jemput/status';

// Antrean setoran di perangkat (IndexedDB). Hasil timbang yang tidak bisa dikirim karena sinyal hilang
// disimpan di sini lengkap dengan fotonya, lalu dikirim otomatis begitu online. Server tetap memeriksa
// QR, pemilik tugas, dan status; waktu timbang asli ikut dikirim (p_weighed_at).

const DB = 'magloop';
const STORE = 'setoran';
const EVENT = 'magloop-antrean';

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => { db.close(); resolve(out?.result); };
    t.onerror = () => { db.close(); reject(t.error); };
  });
}
const changed = () => window.dispatchEvent(new Event(EVENT));

export async function listQueue(userId) {
  const all = (await tx('readonly', (s) => s.getAll())) || [];
  return all.filter((x) => x.user_id === userId).sort((a, b) => a.captured_at.localeCompare(b.captured_at));
}
export async function addToQueue(item) {
  const row = { ...item, id: crypto.randomUUID(), stamp: Date.now(), error: null, tries: 0 };
  await tx('readwrite', (s) => s.put(row)); changed();
  return row;
}
export async function removeFromQueue(id) { await tx('readwrite', (s) => s.delete(id)); changed(); }
const save = (row) => tx('readwrite', (s) => s.put(row));

/** Daftar antrean milik pengguna; diperbarui otomatis saat antrean berubah. */
export function useQueue(userId) {
  const [items, setItems] = useState([]);
  const load = useCallback(() => { if (userId) listQueue(userId).then(setItems).catch(() => setItems([])); }, [userId]);
  useEffect(() => {
    load();
    window.addEventListener(EVENT, load);
    return () => window.removeEventListener(EVENT, load);
  }, [load]);
  return items;
}

/** Alasan penolakan yang bisa dipahami driver: biasanya tugas sudah dibatalkan atau dipindah saat ia luring. */
async function explain(item, e) {
  const { data } = await supabase.from('pickup_cards').select('status,driver_id').eq('id', item.pickup_id).maybeSingle();
  if (!data || data.driver_id !== item.user_id) return 'Tugas ini sudah tidak ditugaskan kepada Anda. Hubungi admin.';
  if (!['dijadwalkan', 'dalam_perjalanan'].includes(data.status)) return `Tugas ini sudah berstatus "${PICKUP_STATUS[data.status]?.label || data.status}", jadi setoran tidak bisa dikirim. Hubungi admin bila keliru.`;
  return pesanGalat(e);
}

let running = null;
/**
 * Kirim semua setoran yang menunggu. Berhenti di galat jaringan (dicoba lagi nanti);
 * galat dari server (mis. QR salah) dicatat di item supaya driver bisa melihat dan memutuskan.
 * Mengembalikan jumlah yang berhasil terkirim.
 */
export function syncQueue(userId) {
  if (running) return running;
  running = (async () => {
    let sent = 0;
    try {
      for (const item of await listQueue(userId)) {
        if (item.error) continue;
        try {
          if (!item.paths) {
            item.paths = await uploadPhotos(item.pickup_id, item.blobs, item.stamp);
            await save(item);
          }
          const { error } = await supabase.rpc('weigh_pickup', {
            p_pickup: item.pickup_id, p_token: item.token, p_grade: item.grade, p_weight: item.weight,
            p_photos: item.paths, p_note: item.note, p_lat: item.lat, p_lng: item.lng, p_weighed_at: item.captured_at,
          });
          if (error) throw error;
          await removeFromQueue(item.id); sent++;
        } catch (e) {
          if (isNetworkError(e)) break;
          // Kiriman sebelumnya mungkin sudah sampai tetapi jawabannya hilang: cek dulu sebelum menandai gagal.
          if (/sudah ditimbang/i.test(e?.message || '')) {
            const { data } = await supabase.from('pickup_cards').select('grade,weight_kg,photos').eq('id', item.pickup_id).maybeSingle();
            if (data && data.grade === item.grade && (data.photos || []).some((p) => item.paths?.includes(p))) { await removeFromQueue(item.id); sent++; continue; }
          }
          await save({ ...item, error: await explain(item, e), tries: (item.tries || 0) + 1 }); changed();
        }
      }
    } finally { running = null; }
    if (sent) changed();
    return sent;
  })();
  return running;
}

/** Coba kirim ulang item yang gagal (mis. setelah admin memperbaiki penugasan). */
export async function retryItem(item) { await save({ ...item, error: null }); changed(); }
