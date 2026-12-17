import { supabase } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { ROLE_LABEL, STATUS_LABEL } from '../../lib/auth';
import { Empty, Notice, PageHeader, Spinner } from '../../components/ui';
import { tanggal } from '../../lib/format';

const TABLE = { profiles: 'Akun', sites: 'Lokasi', coin_settings: 'Tarif GreenCoin', site_content: 'Konten situs', products: 'Produk' };
const ACTION = { insert: 'menambah', update: 'mengubah', delete: 'menghapus' };
const SKIP = new Set(['updated_at', 'verified_at', 'verified_by', 'qr_rotated_at']);

/** Ringkasan manusiawi dari satu baris log. */
function summary(r) {
  const b = r.before || {}; const a = r.after || {};
  const name = a.name || b.name || a.full_name || b.full_name || a.key || b.key || '';
  if (r.table_name === 'profiles') {
    const parts = [];
    if (b.role !== a.role) parts.push(`peran ${ROLE_LABEL[b.role]} → ${ROLE_LABEL[a.role]}`);
    if (b.status !== a.status) parts.push(`status ${STATUS_LABEL[b.status]} → ${STATUS_LABEL[a.status]}`);
    return `${name}: ${parts.join(', ')}${a.status_reason ? ` (${a.status_reason})` : ''}`;
  }
  if (r.table_name === 'coin_settings') {
    const x = r.action === 'delete' ? b : a;
    return `${r.action === 'delete' ? 'Batal jadwal' : 'Versi baru'}: dapur ${x.dapur_gc_per_kg}, driver ${x.driver_gc_per_kg} GC/kg, Rp${x.rp_per_gc}/GC, min ${x.min_redeem_gc} GC, B ${x.grade_b_percent}% — ${x.reason}`;
  }
  if (r.action === 'update') {
    const keys = Object.keys(a).filter((k) => !SKIP.has(k) && JSON.stringify(a[k]) !== JSON.stringify(b[k]));
    if (keys.includes('qr_token')) return `${name}: QR baru dibuat`;
    if (keys.includes('status')) return `${name}: status ${STATUS_LABEL[b.status]} → ${STATUS_LABEL[a.status]}`;
    return `${name}${keys.length ? `: ${keys.join(', ')}` : ''}`;
  }
  return name;
}

export default function Log() {
  const q = useLoad(async () => {
    const l = await supabase.from('audit_log').select('*').order('at', { ascending: false }).limit(300);
    const ids = [...new Set((l.data || []).map((r) => r.actor).filter(Boolean))];
    const who = ids.length ? await supabase.from('profiles').select('id,full_name,email').in('id', ids) : { data: [] };
    return { data: { rows: l.data || [], who: Object.fromEntries((who.data || []).map((w) => [w.id, w.full_name || w.email])) }, error: l.error };
  }, []);

  return (
    <>
      <PageHeader title="Log aktivitas" lead="Perubahan akun, lokasi, tarif, konten, dan produk. Log tidak bisa diubah atau dihapus dari aplikasi." />
      {q.error && <Notice tone="error">{q.error}</Notice>}
      {q.loading ? <Spinner /> : !q.data?.rows.length ? <Empty title="Belum ada aktivitas" /> : (
        <ol className="divide-y divide-line rounded-2xl border border-line bg-white/80">
          {q.data.rows.map((r) => (
            <li key={r.id} className="grid gap-1 px-5 py-3.5 sm:grid-cols-[170px_1fr]">
              <time className="text-xs text-muted sm:pt-0.5" dateTime={r.at}>{tanggal(r.at)}</time>
              <p className="text-sm text-ink">
                <span className="font-semibold">{q.data.who[r.actor] || (r.actor ? 'Pengguna' : 'Sistem')}</span>{' '}
                <span className="text-muted">{ACTION[r.action]} {TABLE[r.table_name]?.toLowerCase()}</span>{' '}
                {summary(r)}
              </p>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
