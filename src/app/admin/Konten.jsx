import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase, pesanGalat } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { DEFAULT_CONTENT, useSettings } from '../../lib/settings';
import { Badge, Button, Card, Notice, PageHeader, Spinner, inputCls } from '../../components/ui';
import { tanggal } from '../../lib/format';

/*
 * Skema tiap bagian halaman depan. kind:
 *  object  = satu set isian           list = daftar yang bisa ditambah/dihapus/diurutkan
 *  fixed   = daftar dengan jumlah tetap (mis. 3 peran)   strings = daftar kalimat
 */
const SECTIONS = {
  hero: {
    title: 'Pembuka', desc: 'Judul besar dan kalimat pertama di halaman depan.', kind: 'object',
    fields: [
      { k: 'status', label: 'Baris kecil di atas judul', max: 80, optional: true },
      { k: 'title', label: 'Judul', max: 80 },
      { k: 'accent', label: 'Akhir judul (diberi garis bawah)', max: 40, optional: true },
      { k: 'body', label: 'Paragraf pembuka', type: 'textarea', max: 400 },
    ],
  },
  roles: {
    title: 'Untuk siapa', desc: 'Teks tiga tab peran: dapur, petani, driver.', kind: 'fixed', itemLabel: (i) => ['Dapur mitra', 'Petani', 'Driver'][i],
    fields: [
      { k: 'tab', label: 'Nama tab', max: 30 },
      { k: 'who', label: 'Siapa saja', max: 100 },
      { k: 'lead', label: 'Kalimat utama', type: 'textarea', max: 200 },
      { k: 'points', label: 'Poin manfaat (satu per baris)', type: 'lines', max: 600 },
      { k: 'ctaLabel', label: 'Tulisan tombol', max: 40 },
    ],
    toForm: (arr) => arr.map((r) => ({ tab: r.tab, who: r.who, lead: r.lead, points: r.points, ctaLabel: r.cta?.label ?? r.ctaLabel })),
  },
  sort_items: {
    title: 'Permainan pilah', desc: 'Benda yang ditebak pengunjung: masuk ember atau dipisah. Minimal 3.', kind: 'list', min: 3, max: 20,
    blank: { name: '', ember: true, why: '' },
    fields: [
      { k: 'name', label: 'Benda', max: 60 },
      { k: 'ember', label: 'Masuk ember untuk maggot', type: 'bool' },
      { k: 'why', label: 'Alasannya', type: 'textarea', max: 240 },
    ],
  },
  accepted: { title: 'Boleh masuk ember', desc: 'Daftar ringkas di bawah permainan pilah.', kind: 'strings', max: 20 },
  rejected: { title: 'Pisahkan dulu', desc: 'Daftar ringkas yang tidak boleh masuk ember.', kind: 'strings', max: 20 },
  grades: {
    title: 'Nilai kualitas A/B/C', desc: 'Penjelasan tiga nilai saat ditimbang. Teks koin untuk nilai B mengikuti pengaturan GreenCoin.', kind: 'fixed', itemLabel: (i) => `Nilai ${'ABC'[i]}`,
    fields: [{ k: 'label', label: 'Nama', max: 40 }, { k: 'body', label: 'Penjelasan', type: 'textarea', max: 200 }],
  },
  presets: {
    title: 'Contoh dapur di kalkulator', desc: 'Pilihan cepat di kalkulator GreenCoin. Kg dibulatkan ke kelipatan 5 (5–200).', kind: 'list', min: 1, max: 8,
    blank: { label: '', kg: 20, perWeek: 6 },
    fields: [
      { k: 'label', label: 'Nama', max: 30 },
      { k: 'kg', label: 'Kg per jemput', type: 'number', min: 5, max: 200, step: 5 },
      { k: 'perWeek', label: 'Jemput per minggu', type: 'number', min: 1, max: 7, step: 1 },
    ],
  },
  faq: {
    title: 'Tanya jawab', desc: 'Pertanyaan di bagian "Sebelum Anda mendaftar".', kind: 'list', min: 1, max: 30,
    blank: { q: '', a: '' },
    fields: [{ k: 'q', label: 'Pertanyaan', max: 140 }, { k: 'a', label: 'Jawaban', type: 'textarea', max: 900 }],
  },
  kontak: {
    title: 'Kontak & wilayah', desc: 'Dipakai di formulir daftar lewat WhatsApp, kaki halaman, dan aplikasi.', kind: 'object',
    fields: [
      { k: 'wa', label: 'Nomor WhatsApp tim (62…)', max: 16, optional: true, pattern: '^(62\\d{8,13})?$', hint: 'Contoh: 6281234567890. Kosongkan untuk memakai nilai dari .env.' },
      { k: 'email', label: 'Email tim', max: 120, optional: true, type: 'email' },
      { k: 'area', label: 'Wilayah layanan', max: 160, optional: true, hint: 'mis. Kota Bandung dan Cimahi' },
    ],
  },
};

const blankOf = (fields) => Object.fromEntries(fields.map((f) => [f.k, f.type === 'bool' ? false : f.type === 'number' ? 0 : f.type === 'lines' ? [] : '']));
const formFor = (key, saved) => {
  const s = SECTIONS[key];
  const src = saved ?? DEFAULT_CONTENT[key];
  return s.toForm ? s.toForm(src) : structuredClone(src);
};

export function KontenList() {
  const q = useLoad(() => supabase.from('site_content').select('key,updated_at'), []);
  const saved = Object.fromEntries((q.data || []).map((r) => [r.key, r.updated_at]));
  return (
    <>
      <PageHeader title="Konten situs" lead="Ubah teks halaman depan tanpa menyentuh kode. Bagian yang tidak diubah memakai isi bawaan." />
      {q.error && <Notice tone="error">{q.error}</Notice>}
      {q.loading ? <Spinner /> : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {Object.entries(SECTIONS).map(([k, s]) => (
            <li key={k}>
              <Link to={`/app/admin/konten/${k}`} className="flex h-full flex-col rounded-2xl border border-line bg-white/80 p-5 transition hover:border-forest">
                <span className="flex items-start justify-between gap-3"><span className="font-display text-lg font-bold text-ink">{s.title}</span>{saved[k] ? <Badge tone="diubah">Diubah</Badge> : <Badge tone="bawaan">Bawaan</Badge>}</span>
                <span className="mt-1 text-sm text-muted">{s.desc}</span>
                {saved[k] && <span className="mt-3 text-xs text-muted">Terakhir {tanggal(saved[k])}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function FieldInput({ f, value, onChange, id }) {
  if (f.type === 'bool') {
    return (
      <label className="mt-1.5 flex items-center gap-2 text-sm text-ink">
        <input id={id} type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-forest" />Ya
      </label>
    );
  }
  if (f.type === 'textarea') return <textarea id={id} rows={3} maxLength={f.max} required={!f.optional} value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={inputCls} />;
  if (f.type === 'lines') return <textarea id={id} rows={4} maxLength={f.max} required value={(value || []).join('\n')} onChange={(e) => onChange(e.target.value.split('\n'))} className={inputCls} />;
  if (f.type === 'number') return <input id={id} type="number" min={f.min} max={f.max} step={f.step} required value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} className={inputCls} />;
  return <input id={id} type={f.type || 'text'} maxLength={f.max} required={!f.optional} pattern={f.pattern} value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={inputCls} />;
}

function Fields({ fields, value, onChange, prefix }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((f) => {
        const id = `${prefix}-${f.k}`;
        const wide = f.type === 'textarea' || f.type === 'lines' || fields.length <= 2;
        return (
          <div key={f.k} className={wide ? 'sm:col-span-2' : ''}>
            <label htmlFor={id} className="block text-sm font-medium text-ink">{f.label} {f.optional && <span className="font-normal text-muted">(opsional)</span>}</label>
            <FieldInput f={f} id={id} value={value[f.k]} onChange={(v) => onChange({ ...value, [f.k]: v })} />
            {f.hint && <p className="mt-1 text-xs text-muted">{f.hint}</p>}
          </div>
        );
      })}
    </div>
  );
}

const move = (arr, i, d) => { const a = [...arr]; [a[i], a[i + d]] = [a[i + d], a[i]]; return a; };

function SmallBtn({ children, ...p }) {
  return <button type="button" {...p} className="rounded-lg px-2 py-1 text-xs font-semibold text-muted hover:bg-sand hover:text-ink disabled:opacity-30">{children}</button>;
}

/** Bersihkan sebelum dikirim: buang baris kosong, rapikan spasi. */
function clean(key, data) {
  const s = SECTIONS[key];
  const trim = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : Array.isArray(v) ? v.map((x) => x.trim()).filter(Boolean) : v]));
  if (s.kind === 'object') return trim(data);
  if (s.kind === 'strings') return data.map((x) => x.trim()).filter(Boolean);
  return data.map(trim);
}

export function KontenEdit() {
  const { key } = useParams();
  const s = SECTIONS[key];
  const { reload } = useSettings();
  const row = useLoad(() => supabase.from('site_content').select('*').eq('key', key).maybeSingle(), [key]);
  // Pesan disimpan di sini: editor dimuat ulang setelah simpan (isi baru dari server), pesannya tetap tampil.
  const [note, setNote] = useState(null);
  const msg = note?.key === key ? note.msg : null;
  const setMsg = (m) => setNote(m && { key, msg: m });
  if (!s) return <Notice tone="error">Bagian tidak dikenal.</Notice>;
  if (row.loading) return <Spinner />;
  return <Editor key={`${key}-${row.data?.updated_at || 'bawaan'}`} k={key} s={s} saved={row.data} msg={msg} setMsg={setMsg} onSaved={() => { row.reload(); reload(); }} />;
}

function Editor({ k, s, saved, onSaved, msg, setMsg }) {
  const [data, setData] = useState(() => formFor(k, saved?.data));
  const [busy, setBusy] = useState('');

  const save = async (e) => {
    e.preventDefault();
    const body = clean(k, data);
    if (s.kind === 'list' && body.length < (s.min || 1)) return setMsg({ tone: 'error', text: `Minimal ${s.min || 1} isian.` });
    if (s.kind === 'strings' && !body.length) return setMsg({ tone: 'error', text: 'Isi minimal satu baris.' });
    setBusy('save'); setMsg(null);
    const { error } = await supabase.rpc('set_site_content', { p_key: k, p_data: body });
    setBusy('');
    if (error) return setMsg({ tone: 'error', text: pesanGalat(error) });
    setMsg({ tone: 'ok', text: 'Tersimpan. Halaman depan sudah memakai isi baru.' });
    onSaved();
  };
  const reset = async () => {
    setBusy('reset');
    const { error } = await supabase.rpc('reset_site_content', { p_key: k });
    setBusy('');
    if (error) return setMsg({ tone: 'error', text: pesanGalat(error) });
    setData(formFor(k, null));
    setMsg({ tone: 'ok', text: 'Dikembalikan ke isi bawaan.' });
    onSaved();
  };

  return (
    <>
      <Link to="/app/admin/konten" className="text-sm font-semibold text-forest underline underline-offset-4">← Semua bagian</Link>
      <div className="mt-4"><PageHeader title={s.title} lead={s.desc} actions={<>{saved ? <Badge tone="diubah">Diubah {tanggal(saved.updated_at)}</Badge> : <Badge tone="bawaan">Isi bawaan</Badge>}</>} /></div>
      <form onSubmit={save} className="space-y-4">
        {s.kind === 'object' && <Card><Fields fields={s.fields} value={data} onChange={setData} prefix={k} /></Card>}

        {s.kind === 'fixed' && data.map((item, i) => (
          <Card key={i}>
            <p className="mb-4 font-semibold text-ink">{s.itemLabel(i)}</p>
            <Fields fields={s.fields} value={item} prefix={`${k}${i}`} onChange={(v) => setData(data.map((x, j) => (j === i ? v : x)))} />
          </Card>
        ))}

        {s.kind === 'list' && (
          <>
            {data.map((item, i) => (
              <Card key={i}>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-muted">#{i + 1}</p>
                  <div className="flex gap-1">
                    <SmallBtn aria-label={`Naikkan isian ${i + 1}`} disabled={i === 0} onClick={() => setData(move(data, i, -1))}>Naik</SmallBtn>
                    <SmallBtn aria-label={`Turunkan isian ${i + 1}`} disabled={i === data.length - 1} onClick={() => setData(move(data, i, 1))}>Turun</SmallBtn>
                    <SmallBtn aria-label={`Hapus isian ${i + 1}`} disabled={data.length <= (s.min || 1)} onClick={() => setData(data.filter((_, j) => j !== i))}>Hapus</SmallBtn>
                  </div>
                </div>
                <Fields fields={s.fields} value={item} prefix={`${k}${i}`} onChange={(v) => setData(data.map((x, j) => (j === i ? v : x)))} />
              </Card>
            ))}
            {data.length < s.max && <Button variant="secondary" onClick={() => setData([...data, { ...(s.blank || blankOf(s.fields)) }])}>Tambah isian</Button>}
          </>
        )}

        {s.kind === 'strings' && (
          <Card>
            <ul className="space-y-2">
              {data.map((line, i) => (
                <li key={i} className="flex items-center gap-2">
                  <input aria-label={`Baris ${i + 1}`} value={line} maxLength={160} onChange={(e) => setData(data.map((x, j) => (j === i ? e.target.value : x)))} className={`${inputCls} mt-0`} />
                  <SmallBtn aria-label={`Hapus baris ${i + 1}`} disabled={data.length <= 1} onClick={() => setData(data.filter((_, j) => j !== i))}>Hapus</SmallBtn>
                </li>
              ))}
            </ul>
            {data.length < s.max && <Button variant="secondary" size="sm" className="mt-4" onClick={() => setData([...data, ''])}>Tambah baris</Button>}
          </Card>
        )}

        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button type="submit" busy={busy === 'save'}>Simpan</Button>
          {saved && <Button variant="danger" busy={busy === 'reset'} onClick={reset}>Kembalikan ke bawaan</Button>}
          <Link to="/" target="_blank" className="text-sm font-semibold text-forest underline underline-offset-4">Lihat halaman depan</Link>
        </div>
      </form>
    </>
  );
}
