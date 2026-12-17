import { useMemo, useState } from 'react';
import { supabase, pesanGalat } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { ROLE_LABEL, STATUS_LABEL, useAuth } from '../../lib/auth';
import { formatPhone } from '../../lib/phone';
import { Badge, Button, Card, Empty, Field, Input, Notice, PageHeader, Select, Spinner } from '../../components/ui';
import { tanggal } from '../../lib/format';

function Editor({ p, self, onDone }) {
  const [role, setRole] = useState(p.role);
  const [status, setStatus] = useState(p.status);
  const [reason, setReason] = useState(p.status_reason || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const needReason = status === 'ditolak' || status === 'nonaktif';
  const changed = role !== p.role || status !== p.status || (needReason && reason !== (p.status_reason || ''));

  const save = async () => {
    if (needReason && reason.trim().length < 5) return setErr('Tulis alasan singkat (minimal 5 huruf).');
    setBusy(true); setErr('');
    const { error } = await supabase.from('profiles').update({ role, status, status_reason: needReason ? reason.trim() : null }).eq('id', p.id);
    setBusy(false);
    if (error) return setErr(pesanGalat(error));
    onDone();
  };

  return (
    <div className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-[1fr_1fr_2fr_auto] sm:items-end">
      <Field label="Peran">{(a) => <Select {...a} value={role} disabled={self} onChange={(e) => setRole(e.target.value)}>{Object.entries(ROLE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>}</Field>
      <Field label="Status">{(a) => <Select {...a} value={status} disabled={self} onChange={(e) => setStatus(e.target.value)}>{Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>}</Field>
      <Field label="Alasan" optional={!needReason}>{(a) => <Input {...a} value={reason} disabled={!needReason} onChange={(e) => setReason(e.target.value)} maxLength={500} />}</Field>
      <Button onClick={save} busy={busy} disabled={!changed || self}>Simpan</Button>
      {role === 'admin' && p.role !== 'admin' && <Notice tone="warn" className="sm:col-span-4">Admin bisa mengubah tarif koin, konten situs, dan semua akun. Pastikan orangnya tepat.</Notice>}
      {self && <p className="text-xs text-muted sm:col-span-4">Anda tidak bisa mengubah peran atau status akun sendiri.</p>}
      {err && <Notice tone="error" className="sm:col-span-4">{err}</Notice>}
    </div>
  );
}

export default function Pengguna() {
  const { profile: me } = useAuth();
  const q = useLoad(() => supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(1000), []);
  const [filter, setFilter] = useState({ role: '', status: '', text: '' });
  const [openId, setOpenId] = useState(null);

  const rows = useMemo(() => {
    const t = filter.text.trim().toLowerCase();
    return (q.data || []).filter((p) => (!filter.role || p.role === filter.role) && (!filter.status || p.status === filter.status)
      && (!t || [p.full_name, p.email, p.org_name, p.city, p.phone].some((v) => v && v.toLowerCase().includes(t))));
  }, [q.data, filter]);

  const exportCsv = () => {
    const head = ['nama', 'email', 'whatsapp', 'peran', 'status', 'usaha', 'kota', 'daftar'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [head.join(','), ...rows.map((p) => [p.full_name, p.email, p.phone, ROLE_LABEL[p.role], STATUS_LABEL[p.status], p.org_name, p.city, p.created_at].map(esc).join(','))];
    const url = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `pengguna-magloop-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click(); URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHeader title="Pengguna" lead="Ubah peran atau status akun. Setiap perubahan tercatat di log aktivitas."
        actions={<Button variant="secondary" size="sm" onClick={exportCsv} disabled={!rows.length}>Unduh CSV</Button>} />
      <div className="mb-6 grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
        <Input aria-label="Cari" placeholder="Cari nama, email, usaha, kota, nomor…" value={filter.text} onChange={(e) => setFilter({ ...filter, text: e.target.value })} className="mt-0" />
        <Select aria-label="Saring peran" value={filter.role} onChange={(e) => setFilter({ ...filter, role: e.target.value })} className="mt-0"><option value="">Semua peran</option>{Object.entries(ROLE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
        <Select aria-label="Saring status" value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })} className="mt-0"><option value="">Semua status</option>{Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
      </div>
      {q.error && <Notice tone="error">{q.error}</Notice>}
      {q.loading ? <Spinner /> : rows.length === 0 ? <Empty title="Tidak ada yang cocok" /> : (
        <ul className="space-y-3">
          {rows.map((p) => (
            <Card as="li" key={p.id} className="py-4">
              <button type="button" onClick={() => setOpenId(openId === p.id ? null : p.id)} aria-expanded={openId === p.id}
                className="flex w-full flex-wrap items-center justify-between gap-3 text-left">
                <span className="min-w-0">
                  <span className="font-semibold text-ink">{p.full_name || '(tanpa nama)'}{p.id === me.id && <span className="text-muted"> (Anda)</span>}</span>
                  <span className="block truncate text-sm text-muted">{ROLE_LABEL[p.role]}{p.org_name ? ` · ${p.org_name}` : ''} · {p.email}{p.phone ? ` · ${formatPhone(p.phone)}` : ''}</span>
                </span>
                <span className="flex items-center gap-3"><span className="hidden text-xs text-muted sm:inline">{tanggal(p.created_at, false)}</span><Badge tone={p.status}>{STATUS_LABEL[p.status]}</Badge></span>
              </button>
              {openId === p.id && <Editor p={p} self={p.id === me.id} onDone={() => { setOpenId(null); q.reload(); }} />}
            </Card>
          ))}
        </ul>
      )}
      <p className="mt-6 text-xs text-muted">Menampilkan {rows.length} dari {q.data?.length || 0} akun.</p>
    </>
  );
}
