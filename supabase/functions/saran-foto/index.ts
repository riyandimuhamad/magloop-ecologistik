// Fungsi server Magloop: saran nilai kualitas (A/B/C) dari foto timbangan, memakai Claude.
// Saran hanya membantu driver; nilai akhir tetap dipilih driver dan dikonfirmasi dapur.
// Kunci API hanya ada di sini, tidak pernah dikirim ke aplikasi.
//
// Rahasia yang diperlukan (supabase secrets set ...):
//   ANTHROPIC_API_KEY  kunci API dari console Anthropic
// SUPABASE_URL, SUPABASE_ANON_KEY, dan SUPABASE_SERVICE_ROLE_KEY sudah disediakan Supabase.
//
// Alur: aplikasi mengirim foto yang sudah diperkecil (base64 JPEG) + id tugas dengan token pengguna →
// begin_photo_suggestion (dengan token pengguna: cek pemilik tugas & batas harian) → Claude →
// finish_photo_suggestion (dengan service role, supaya hasil tidak bisa dipalsukan dari aplikasi).
import Anthropic from 'npm:@anthropic-ai/sdk@^1';

const env = (k: string) => Deno.env.get(k) ?? '';
const MODEL = 'claude-opus-5-5';
const MAX_PHOTOS = 4;
const MAX_B64 = 1_500_000; // ± 1,1 MB per foto setelah diperkecil di perangkat

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });

const SCHEMA = {
  type: 'object',
  properties: {
    grade: { type: 'string', enum: ['A', 'B', 'C'] },
    confidence: { type: 'string', enum: ['rendah', 'sedang', 'tinggi'] },
    reasons: { type: 'array', items: { type: 'string' } },
    photo_issues: { type: 'array', items: { type: 'string' } },
    scale_visible: { type: 'boolean' },
    scale_reading: { type: 'string' },
  },
  required: ['grade', 'confidence', 'reasons', 'photo_issues', 'scale_visible', 'scale_reading'],
  additionalProperties: false,
};

const SYSTEM = `Anda membantu driver Magloop menilai sisa makanan yang dijemput dari dapur untuk pakan maggot (larva BSF).
Nilai kualitas:
- A: sisa makanan organik bersih, siap jadi pakan.
- B: sebagian besar organik, tetapi ada sedikit bahan non-organik (plastik kecil, tisu, tusuk sate) yang perlu dipilah.
- C: banyak tercampur sampah non-organik, cairan kimia/sabun, tulang besar dalam jumlah banyak, atau basi berjamur parah; tidak layak diangkut.

Aturan:
- Nilai hanya dari yang terlihat di foto. Bila foto gelap, buram, atau isi wadah tidak terlihat, pilih confidence "rendah" dan jelaskan di photo_issues.
- reasons: 1–3 kalimat pendek dalam bahasa Indonesia sehari-hari tentang apa yang terlihat.
- photo_issues: masalah foto (gelap, buram, angka timbangan tidak terbaca, wadah tidak terlihat). Kosongkan bila tidak ada.
- scale_visible: true bila layar/angka timbangan terlihat di salah satu foto.
- scale_reading: angka yang terbaca di timbangan apa adanya (mis. "18.5 kg"), atau "" bila tidak terbaca. Jangan menebak.
- Ini saran; driver tetap memutuskan.`;

/** Panggil RPC Supabase dengan token tertentu. */
async function rpc(name: string, args: Record<string, unknown>, token: string, apikey: string) {
  const res = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw Object.assign(new Error(data?.message ?? `${name}: HTTP ${res.status}`), { status: res.status });
  return data;
}
const service = () => env('SUPABASE_SERVICE_ROLE_KEY');
const finish = (id: string, result: unknown, error: string | null) =>
  rpc('finish_photo_suggestion', { p_id: id, p_model: MODEL, p_result: result, p_error: error }, service(), service()).catch(() => {});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Gunakan POST' }, 405);
  if (!env('ANTHROPIC_API_KEY')) return json({ error: 'Saran AI belum diaktifkan oleh admin.' }, 503);

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Masuk dulu.' }, 401);

  let body: { pickup_id?: string; photos?: string[] };
  try { body = await req.json(); } catch { return json({ error: 'Permintaan tidak valid' }, 400); }
  const photos = Array.isArray(body.photos) ? body.photos : [];
  if (typeof body.pickup_id !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.pickup_id)) return json({ error: 'Tugas tidak valid' }, 400);
  if (photos.length < 1 || photos.length > MAX_PHOTOS) return json({ error: `Kirim 1–${MAX_PHOTOS} foto` }, 400);
  if (photos.some((p) => typeof p !== 'string' || p.length > MAX_B64 || !/^[A-Za-z0-9+/=]+$/.test(p) || !p.startsWith('/9j/'))) {
    return json({ error: 'Foto harus JPEG yang sudah diperkecil' }, 400);
  }

  // Cek kepemilikan tugas + batas, memakai token pengguna (RLS & aturan di database yang menentukan).
  let id: string;
  try {
    id = await rpc('begin_photo_suggestion', { p_pickup: body.pickup_id }, token, env('SUPABASE_ANON_KEY'));
  } catch (e) {
    const status = (e as { status?: number }).status;
    return json({ error: e instanceof Error ? e.message : 'Gagal' }, status === 401 ? 401 : 403);
  }

  try {
    const client = new Anthropic({ apiKey: env('ANTHROPIC_API_KEY'), maxRetries: 1, timeout: 60_000 });
    const res = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      // Bila model utama menolak karena kebijakan keamanan, server Anthropic mencoba model cadangan.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      // Penilaian visual sederhana: usaha rendah supaya cepat di lapangan.
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEM,
      messages: [{
        role: 'user',
        content: [
          ...photos.map((data) => ({ type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data } })),
          { type: 'text' as const, text: 'Beri saran nilai kualitas untuk setoran ini.' },
        ],
      }],
    });

    if (res.stop_reason === 'refusal') {
      await finish(id, null, 'ditolak model');
      return json({ error: 'AI tidak bisa menilai foto ini. Nilai sendiri dari foto.' }, 422);
    }
    const block = res.content.find((b) => b.type === 'text');
    const text = block?.type === 'text' ? block.text : '';
    let result: Record<string, unknown>;
    try { result = JSON.parse(text); } catch {
      await finish(id, null, `jawaban tidak terbaca (${res.stop_reason})`);
      return json({ error: 'Jawaban AI tidak lengkap. Coba lagi atau nilai sendiri.' }, 502);
    }
    await finish(id, result, null);
    return json({ id, ...result });
  } catch (e) {
    const msg = e instanceof Anthropic.RateLimitError ? 'AI sedang sibuk. Coba lagi sebentar.'
      : e instanceof Anthropic.APIConnectionError ? 'Tidak bisa terhubung ke layanan AI.'
      : 'Saran AI gagal. Nilai sendiri dari foto.';
    await finish(id, null, e instanceof Error ? e.message : String(e));
    return json({ error: msg }, 502);
  }
});
