import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { supabase, pesanGalat } from '../../lib/supabase';
import { Button, Field, Input, Notice } from '../../components/ui';
import AuthShell from './AuthShell';

export default function Masuk() {
  const nav = useNavigate();
  const loc = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const next = loc.state?.from && loc.state.from.startsWith('/app') ? loc.state.from : '/app';

  useEffect(() => {
    document.title = 'Masuk · Magloop';
    supabase?.auth.getSession().then(({ data }) => data.session && nav(next, { replace: true }));
  }, [nav, next]);

  if (!supabase) {
    return (
      <AuthShell title="Masuk" lead="Aplikasi belum tersambung ke server.">
        <Notice>Isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> di file <code>.env</code>, lalu jalankan ulang. Panduannya ada di <code>docs/SUPABASE.md</code>.</Notice>
      </AuthShell>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    const { error: err } = await supabase.auth.signInWithPassword({ email: form.email.trim(), password: form.password });
    setBusy(false);
    if (err) return setError(pesanGalat(err));
    nav(next, { replace: true });
  };

  return (
    <AuthShell title="Masuk" lead="Untuk dapur mitra, petani, driver, dan tim Magloop.">
      {loc.state?.pesan && <Notice tone="ok" className="mb-6">{loc.state.pesan}</Notice>}
      <form onSubmit={submit} className="space-y-5">
        <Field label="Email">{(a) => <Input {...a} type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}</Field>
        <Field label="Kata sandi">{(a) => <Input {...a} type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />}</Field>
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" busy={busy} className="w-full py-3">Masuk</Button>
      </form>
      <div className="mt-6 flex flex-wrap justify-between gap-3 text-sm">
        <Link to="/lupa-sandi" className="font-semibold text-forest underline underline-offset-4">Lupa kata sandi?</Link>
        <span className="text-muted">Belum punya akun? <Link to="/daftar" className="font-semibold text-forest underline underline-offset-4">Daftar</Link></span>
      </div>
    </AuthShell>
  );
}
