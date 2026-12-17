import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { STATUS_LABEL } from '../../lib/auth';
import { Badge, Empty, Input, Notice, PageHeader, Select, Spinner } from '../../components/ui';
import { daysText, SITE_KINDS } from '../sites';

async function load() {
  const s = await supabase.from('sites').select('*').order('created_at', { ascending: false });
  const ids = [...new Set((s.data || []).map((x) => x.owner_id))];
  const o = ids.length ? await supabase.from('profiles').select('id,full_name,org_name').in('id', ids) : { data: [] };
  return { data: { sites: s.data || [], owners: Object.fromEntries((o.data || []).map((x) => [x.id, x])) }, error: s.error };
}

export default function AdminLokasi() {
  const q = useLoad(load, []);
  const [f, setF] = useState({ text: '', status: '' });
  const rows = useMemo(() => {
    const t = f.text.trim().toLowerCase();
    const owners = q.data?.owners || {};
    return (q.data?.sites || []).filter((s) => (!f.status || s.status === f.status)
      && (!t || [s.name, s.address, s.city, owners[s.owner_id]?.org_name, owners[s.owner_id]?.full_name].some((v) => v && v.toLowerCase().includes(t))));
  }, [q.data, f]);

  return (
    <>
      <PageHeader title="Lokasi dapur" lead="Semua titik jemput. Buka lokasi untuk mengubah status, data, atau membuat QR baru." />
      <div className="mb-6 grid gap-3 sm:grid-cols-[2fr_1fr]">
        <Input aria-label="Cari lokasi" placeholder="Cari nama, alamat, kota, pemilik…" value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} className="mt-0" />
        <Select aria-label="Saring status" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} className="mt-0"><option value="">Semua status</option>{Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
      </div>
      {q.error && <Notice tone="error">{q.error}</Notice>}
      {q.loading ? <Spinner /> : rows.length === 0 ? <Empty title="Belum ada lokasi">Lokasi muncul setelah dapur mitra menambahkannya dari akun mereka.</Empty> : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white/80">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-line text-muted">
              <tr><th className="px-4 py-3 font-medium">Lokasi</th><th className="px-4 py-3 font-medium">Pemilik</th><th className="px-4 py-3 font-medium">Jadwal</th><th className="px-4 py-3 font-medium">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((s) => {
                const o = q.data.owners[s.owner_id];
                return (
                  <tr key={s.id} className="hover:bg-sand/40">
                    <td className="px-4 py-3"><Link to={`/app/admin/lokasi/${s.id}`} className="font-semibold text-ink hover:text-moss">{s.name}</Link><span className="block text-muted">{SITE_KINDS[s.kind]}{s.city ? ` · ${s.city}` : ''}</span></td>
                    <td className="px-4 py-3 text-ink">{o?.org_name || o?.full_name || '–'}</td>
                    <td className="px-4 py-3 text-muted">{daysText(s.pickup_days)}{s.pickup_time ? `, ${s.pickup_time.slice(0, 5)}` : ''}</td>
                    <td className="px-4 py-3"><Badge tone={s.status}>{STATUS_LABEL[s.status]}</Badge></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
