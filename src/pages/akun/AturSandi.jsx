import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, pesanGalat } from '../../lib/supabase';
import { Button, Field, Input, Notice } from '../../components/ui';
import AuthShell from './AuthShell';

// Dibuka dari tautan email "atur ulang kata sandi". Supabase membuat sesi sementara dari tautan itu.
export default function AturSandi() {
  const nav = useNavigate();
  const [ready, setReady] = useState(null);
  const [pw, setPw] = useState({ a: '', b: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Kata sandi baru · Magloop';
    if (!supabase) return;
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => { if (s) setReady(true); });
    supabase.auth.getSession().then(({ data }) => setReady(Boolean(data.session)));
    return () => sub.subscription.unsubscribe();
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (pw.a.length < 8) return setError('Kata sandi minimal 8 karakter.');
    if (pw.a !== pw.b) return setError('Kedua kata sandi belum sama.');
    setBusy(true); setError('');
    const { error: err } = await supabase.auth.updateUser({ password: pw.a });
    setBusy(false);
    if (err) return setError(pesanGalat(err));
    nav('/app', { replace: true });
  };

  return (
    <AuthShell title="Kata sandi baru">
      {ready === false ? (
        <Notice tone="warn">Tautan tidak valid atau sudah kedaluwarsa. <Link to="/lupa-sandi" className="font-semibold underline">Minta tautan baru</Link>.</Notice>
      ) : (
        <form onSubmit={submit} className="space-y-5">
          <Field label="Kata sandi baru" hint="Minimal 8 karakter.">{(a) => <Input {...a} type="password" autoComplete="new-password" required value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} />}</Field>
          <Field label="Ulangi kata sandi">{(a) => <Input {...a} type="password" autoComplete="new-password" required value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} />}</Field>
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" busy={busy} disabled={!ready} className="w-full py-3">Simpan dan masuk</Button>
        </form>
      )}
    </AuthShell>
  );
}
