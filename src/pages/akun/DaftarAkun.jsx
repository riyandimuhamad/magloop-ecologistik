import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, pesanGalat } from '../../lib/supabase';
import { normalizePhone, validPhone } from '../../lib/phone';
import { Button, Field, Input, Notice, Textarea } from '../../components/ui';
import { PERAN } from './peran';
import PilihPeran from './PilihPeran';

const EMPTY = { nama: '', org: '', kota: '', wa: '', volume: '', catatan: '', email: '', password: '' };

/** Pendaftaran akun sungguhan. Peran admin/operator tidak bisa dipilih di sini; diberikan admin. */
export default function DaftarAkun({ peran, setPeran }) {
  const cfg = PERAN[peran];
  const nav = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState('');
  const [done, setDone] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const phone = normalizePhone(form.wa);
    const errs = {};
    if (!validPhone(phone)) errs.wa = 'Nomor WhatsApp belum benar. Contoh: 0812 3456 7890.';
    if (form.password.length < 8) errs.password = 'Minimal 8 karakter.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true); setFail('');
    const note = [`${cfg.extra.label}: ${form.volume}`, form.catatan].filter(Boolean).join('\n');
    const { data, error } = await supabase.auth.signUp({
      email: form.email.trim(),
      password: form.password,
      options: {
        emailRedirectTo: `${window.location.origin}/app`,
        data: { role: peran, full_name: form.nama.trim(), org_name: form.org.trim(), city: form.kota.trim(), phone, signup_note: note },
      },
    });
    setBusy(false);
    if (error) return setFail(pesanGalat(error));
    // Bila konfirmasi email dimatikan, sesi langsung ada.
    if (data.session) return nav('/app', { replace: true });
    setDone(true);
  };

  if (done) {
    return (
      <div role="status">
        <h2 className="font-display text-2xl font-bold text-ink">Satu langkah lagi, {form.nama.split(' ')[0]}.</h2>
        <p className="mt-3 text-muted">Kami mengirim tautan konfirmasi ke <span className="font-semibold text-ink">{form.email}</span>. Buka tautannya, lalu Anda bisa masuk. Periksa juga folder spam.</p>
        <Link to="/masuk" className="mt-6 inline-flex rounded-full bg-forest px-5 py-3 font-semibold text-paper hover:bg-moss">Ke halaman masuk</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit}>
      <PilihPeran peran={peran} onChange={setPeran} />
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <Field label="Nama lengkap">{(a) => <Input {...a} required autoComplete="name" value={form.nama} onChange={set('nama')} maxLength={120} />}</Field>
        <Field label={cfg.org}>{(a) => <Input {...a} required value={form.org} onChange={set('org')} maxLength={160} />}</Field>
        <Field label="Kota / kabupaten">{(a) => <Input {...a} required autoComplete="address-level2" value={form.kota} onChange={set('kota')} maxLength={80} />}</Field>
        <Field label="Nomor WhatsApp" error={errors.wa}>{(a) => <Input {...a} required type="tel" inputMode="tel" autoComplete="tel" placeholder="0812 3456 7890" value={form.wa} onChange={set('wa')} />}</Field>
        <Field label={cfg.extra.label} className="sm:col-span-2">{(a) => <Input {...a} required placeholder={cfg.extra.placeholder} value={form.volume} onChange={set('volume')} maxLength={120} />}</Field>
        <Field label="Catatan" optional className="sm:col-span-2">{(a) => <Textarea {...a} value={form.catatan} onChange={set('catatan')} maxLength={700} />}</Field>
      </div>
      <div className="mt-8 grid gap-5 border-t border-line pt-6 sm:grid-cols-2">
        <Field label="Email untuk masuk">{(a) => <Input {...a} required type="email" autoComplete="email" value={form.email} onChange={set('email')} />}</Field>
        <Field label="Kata sandi" hint="Minimal 8 karakter." error={errors.password}>{(a) => <Input {...a} required type="password" autoComplete="new-password" value={form.password} onChange={set('password')} />}</Field>
      </div>
      {fail && <Notice tone="error" className="mt-5">{fail}</Notice>}
      <Button type="submit" busy={busy} className="mt-6 w-full py-3.5">Buat akun</Button>
      <p className="mt-3 text-xs leading-relaxed text-muted">
        Data hanya dipakai untuk menjalankan program Magloop dan menghubungi Anda, tidak dibagikan ke pihak lain.
      </p>
    </form>
  );
}
