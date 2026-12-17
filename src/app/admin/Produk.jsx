import { useState } from 'react';
import { supabase, pesanGalat } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';
import { useSettings } from '../../lib/settings';
import { rupiah } from '../../lib/coinRules';
import { Badge, Button, Card, Empty, Field, Input, Notice, PageHeader, Spinner, Textarea } from '../../components/ui';

const blank = { name: '', description: '', pack_kg: 25, price_rp: '', active: true, sort: 0 };

function ProductForm({ item, onDone, onCancel }) {
  const [f, setF] = useState(() => ({ ...blank, ...item, description: item?.description || '' }));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const save = async (e) => {
    e.preventDefault();
    const row = { name: f.name.trim(), description: f.description.trim() || null, pack_kg: Number(f.pack_kg), price_rp: Math.round(Number(f.price_rp)), active: f.active, sort: Number(f.sort) || 0 };
    setBusy(true); setErr('');
    const { error } = item?.id ? await supabase.from('products').update(row).eq('id', item.id) : await supabase.from('products').insert(row);
    setBusy(false);
    if (error) return setErr(pesanGalat(error));
    onDone();
  };

  return (
    <Card as="form" onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr_0.7fr]">
        <Field label="Nama produk">{(a) => <Input {...a} required minLength={2} maxLength={80} value={f.name} onChange={set('name')} placeholder="Kasgot kering" />}</Field>
        <Field label="Kemasan (kg)">{(a) => <Input {...a} type="number" required min="0.1" max="1000" step="0.1" value={f.pack_kg} onChange={set('pack_kg')} />}</Field>
        <Field label="Harga (Rp)">{(a) => <Input {...a} type="number" required min="0" step="500" value={f.price_rp} onChange={set('price_rp')} />}</Field>
        <Field label="Urutan">{(a) => <Input {...a} type="number" min="0" max="99" value={f.sort} onChange={set('sort')} />}</Field>
        <Field label="Keterangan" optional className="sm:col-span-4">{(a) => <Textarea {...a} rows={2} maxLength={300} value={f.description} onChange={set('description')} />}</Field>
      </div>
      <label className="mt-4 flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={f.active} onChange={set('active')} className="h-4 w-4 accent-forest" />Tampilkan di halaman depan dan aplikasi petani</label>
      {err && <Notice tone="error" className="mt-4">{err}</Notice>}
      <div className="mt-5 flex gap-3"><Button type="submit" busy={busy}>{item?.id ? 'Simpan' : 'Tambah produk'}</Button><Button variant="ghost" onClick={onCancel}>Batal</Button></div>
    </Card>
  );
}

export default function Produk() {
  const { reload } = useSettings();
  const q = useLoad(() => supabase.from('products').select('*').order('sort').order('name'), []);
  const [editing, setEditing] = useState(null); // null | 'baru' | id
  const [busy, setBusy] = useState('');
  const done = () => { setEditing(null); q.reload(); reload(); };

  const remove = async (p) => {
    setBusy(p.id);
    const { error } = await supabase.from('products').delete().eq('id', p.id);
    setBusy('');
    if (!error) done();
  };

  return (
    <>
      <PageHeader title="Produk kasgot" lead="Harga dan kemasan yang tampil di halaman depan dan aplikasi petani."
        actions={editing !== 'baru' && <Button onClick={() => setEditing('baru')}>Tambah produk</Button>} />
      {q.error && <Notice tone="error">{q.error}</Notice>}
      {editing === 'baru' && <div className="mb-6"><ProductForm onDone={done} onCancel={() => setEditing(null)} /></div>}
      {q.loading ? <Spinner /> : !q.data?.length ? (editing !== 'baru' && <Empty title="Belum ada produk">Selama kosong, halaman depan tidak menampilkan daftar harga.</Empty>) : (
        <ul className="space-y-3">
          {q.data.map((p) => editing === p.id ? <li key={p.id}><ProductForm item={p} onDone={done} onCancel={() => setEditing(null)} /></li> : (
            <Card as="li" key={p.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div>
                <p className="font-semibold text-ink">{p.name} <span className="font-normal text-muted">· {String(p.pack_kg).replace('.', ',')} kg</span></p>
                {p.description && <p className="text-sm text-muted">{p.description}</p>}
              </div>
              <div className="flex items-center gap-3">
                <span className="font-display text-lg font-bold text-ink">{rupiah(p.price_rp)}</span>
                {!p.active && <Badge tone="nonaktif">Disembunyikan</Badge>}
                <Button size="sm" variant="secondary" onClick={() => setEditing(p.id)}>Ubah</Button>
                <Button size="sm" variant="danger" busy={busy === p.id} onClick={() => remove(p)}>Hapus</Button>
              </div>
            </Card>
          ))}
        </ul>
      )}
    </>
  );
}
