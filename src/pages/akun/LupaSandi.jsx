import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, pesanGalat } from '../../lib/supabase';
import { Button, Field, Input, Notice } from '../../components/ui';
import AuthShell from './AuthShell';

export default function LupaSandi() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState({ sent: false, error: '' });
  useEffect(() => { document.title = 'Atur ulang kata sandi · Magloop'; }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/atur-sandi` });
    setBusy(false);
    setState({ sent: !error, error: error ? pesanGalat(error) : '' });
  };

  return (
    <AuthShell title="Lupa kata sandi" lead="Kami kirim tautan ke email Anda untuk membuat kata sandi baru.">
      {state.sent ? (
        <Notice tone="ok">Jika email itu terdaftar, tautannya sudah kami kirim. Periksa juga folder spam. Tautan berlaku sekitar satu jam.</Notice>
      ) : (
        <form onSubmit={submit} className="space-y-5">
          <Field label="Email">{(a) => <Input {...a} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
          {state.error && <Notice tone="error">{state.error}</Notice>}
          <Button type="submit" busy={busy} className="w-full py-3">Kirim tautan</Button>
        </form>
      )}
      <Link to="/masuk" className="mt-6 inline-block text-sm font-semibold text-forest underline underline-offset-4">Kembali ke halaman masuk</Link>
    </AuthShell>
  );
}
