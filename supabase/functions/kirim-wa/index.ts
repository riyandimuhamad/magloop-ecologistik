// Fungsi server Magloop: kirim antrean notifikasi WhatsApp lewat Fonnte.
// Dijalankan terjadwal (pg_cron + pg_net, lihat docs/SUPABASE.md). Token Fonnte hanya ada di sini, tidak di aplikasi.
//
// Rahasia yang diperlukan (supabase secrets set ...):
//   FONNTE_TOKEN     token perangkat dari dashboard Fonnte
//   KIRIM_WA_SECRET  kata sandi acak untuk memanggil fungsi ini (dikirim di header x-cron-secret)
// SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY sudah disediakan Supabase.

type Row = { id: number; phone: string; body: string; attempts: number };

const env = (k: string) => Deno.env.get(k) ?? '';
const FONNTE_URL = env('FONNTE_URL') || 'https://api.fonnte.com/send';
const BATCH = 20;

/** Bandingkan rahasia tanpa bocor lewat waktu. */
function same(a: string, b: string) {
  if (!a || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

async function rpc(name: string, args: Record<string, unknown>) {
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  const res = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`${name}: ${res.status} ${await res.text()}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function sendOne(row: Row): Promise<{ ok: boolean; error?: string }> {
  try {
    const form = new FormData();
    form.set('target', row.phone);
    form.set('message', row.body);
    form.set('countryCode', '62');
    const res = await fetch(FONNTE_URL, { method: 'POST', headers: { Authorization: env('FONNTE_TOKEN') }, body: form, signal: AbortSignal.timeout(15000) });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.status === true) return { ok: true };
    return { ok: false, error: String(data.reason ?? data.detail ?? `HTTP ${res.status}`) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Gunakan POST', { status: 405 });
  if (!same(req.headers.get('x-cron-secret') ?? '', env('KIRIM_WA_SECRET'))) return new Response('Tidak diizinkan', { status: 401 });
  // Tanpa token gerbang, antrean dibiarkan apa adanya: admin masih bisa mengirim manual dari aplikasi.
  if (!env('FONNTE_TOKEN')) return Response.json({ sent: 0, failed: 0, note: 'FONNTE_TOKEN belum diatur' }, { status: 503 });

  let sent = 0, failed = 0;
  const rows: Row[] = (await rpc('claim_notifications', { p_limit: BATCH })) ?? [];
  for (const row of rows) {
    const r = await sendOne(row);
    await rpc('finish_notification', { p_id: row.id, p_ok: r.ok, p_error: r.error ?? null });
    if (r.ok) sent++; else failed++;
    // Jeda singkat agar tidak dianggap spam oleh WhatsApp.
    if (rows.length > 1) await new Promise((res) => setTimeout(res, 1500));
  }
  return Response.json({ sent, failed });
});
