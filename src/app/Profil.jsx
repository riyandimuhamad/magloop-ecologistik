import { useState } from 'react';
import { useAuth, ROLE_LABEL, STATUS_LABEL } from '../lib/auth';
import { supabase, pesanGalat } from '../lib/supabase';
import { formatPhone, normalizePhone, validPhone } from '../lib/phone';
import { Badge, Button, Card, Field, Input, Notice, PageHeader } from '../components/ui';
import { isIos, isStandalone, promptInstall, useCanInstall } from '../lib/pwa';

export default function Profil() {
  const { profile, user, refreshProfile } = useAuth();
  const [form, setForm] = useState({
    full_name: profile.full_name || '', phone: formatPhone(profile.phone), org_name: profile.org_name || '', city: profile.city || '',
    wa_notify: profile.wa_notify !== false,
  });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState('');
  const [pwMsg, setPwMsg] = useState(null);
  const [pwBusy, setPwBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    const phone = form.phone ? normalizePhone(form.phone) : null;
    if (phone && !validPhone(phone)) return setMsg({ tone: 'error', text: 'Nomor WhatsApp belum benar. Contoh: 0812 3456 7890.' });
    setBusy(true);
    const { error } = await supabase.from('profiles').update({
      full_name: form.full_name.trim(), phone, org_name: form.org_name.trim() || null, city: form.city.trim() || null, wa_notify: form.wa_notify,
    }).eq('id', profile.id);
    setBusy(false);
    if (error) return setMsg({ tone: 'error', text: pesanGalat(error) });
    setMsg({ tone: 'ok', text: 'Profil tersimpan.' });
    refreshProfile();
  };

  const changePw = async (e) => {
    e.preventDefault();
    if (pw.length < 8) return setPwMsg({ tone: 'error', text: 'Kata sandi minimal 8 karakter.' });
    setPwBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setPwBusy(false);
    setPwMsg(error ? { tone: 'error', text: pesanGalat(error) } : { tone: 'ok', text: 'Kata sandi diganti.' });
    if (!error) setPw('');
  };

  return (
    <>
      <PageHeader title="Profil" lead="Data ini dipakai tim Magloop untuk menghubungi Anda dan mengatur jadwal." />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card as="form" onSubmit={save}>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Nama lengkap" className="sm:col-span-2">{(a) => <Input {...a} required value={form.full_name} onChange={set('full_name')} maxLength={120} />}</Field>
            <Field label="Nomor WhatsApp">{(a) => <Input {...a} type="tel" inputMode="tel" placeholder="0812 3456 7890" value={form.phone} onChange={set('phone')} />}</Field>
            <Field label="Kota / kabupaten">{(a) => <Input {...a} value={form.city} onChange={set('city')} maxLength={80} />}</Field>
            <Field label={profile.role === 'driver' ? 'Jenis kendaraan' : 'Nama usaha / kelompok'} className="sm:col-span-2">{(a) => <Input {...a} value={form.org_name} onChange={set('org_name')} maxLength={160} />}</Field>
            <label className="flex items-start gap-3 rounded-xl bg-sand/60 p-4 text-sm sm:col-span-2">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#1f3d2b]" checked={form.wa_notify} onChange={(e) => setForm((f) => ({ ...f, wa_notify: e.target.checked }))} />
              <span><span className="font-semibold text-ink">Kabari saya lewat WhatsApp</span><br />
                <span className="text-muted">Jadwal jemput, hasil timbang, penukaran koin, dan status pesanan dikirim ke nomor di atas.</span></span>
            </label>
          </div>
          {msg && <Notice tone={msg.tone} className="mt-5">{msg.text}</Notice>}
          <Button type="submit" busy={busy} className="mt-6">Simpan profil</Button>
        </Card>
        <div className="space-y-6">
          <Card>
            <dl className="space-y-4 text-sm">
              <div><dt className="text-muted">Email</dt><dd className="mt-0.5 font-semibold text-ink break-all">{user?.email}</dd></div>
              <div><dt className="text-muted">Peran</dt><dd className="mt-0.5 font-semibold text-ink">{ROLE_LABEL[profile.role]}</dd></div>
              <div><dt className="text-muted">Status</dt><dd className="mt-1"><Badge tone={profile.status}>{STATUS_LABEL[profile.status]}</Badge></dd></div>
            </dl>
            <p className="mt-4 text-xs text-muted">Peran dan status diatur oleh tim Magloop.</p>
          </Card>
          <Card as="form" onSubmit={changePw}>
            <Field label="Kata sandi baru" hint="Minimal 8 karakter.">{(a) => <Input {...a} type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />}</Field>
            {pwMsg && <Notice tone={pwMsg.tone} className="mt-4">{pwMsg.text}</Notice>}
            <Button type="submit" variant="secondary" busy={pwBusy} className="mt-4">Ganti kata sandi</Button>
          </Card>
          <InstallCard />
        </div>
      </div>
    </>
  );
}

/** Pasang Magloop di layar utama ponsel: terbuka seperti aplikasi dan tetap jalan saat sinyal lemah. */
function InstallCard() {
  const can = useCanInstall();
  if (isStandalone()) return null;
  if (!can && !isIos()) return null;
  return (
    <Card>
      <p className="font-semibold text-ink">Pasang di ponsel</p>
      <p className="mt-1 text-sm text-muted">Magloop terbuka dari layar utama seperti aplikasi, dan daftar tugas tetap bisa dibuka tanpa sinyal.</p>
      {can
        ? <Button variant="secondary" size="sm" className="mt-4" onClick={promptInstall}>Pasang aplikasi</Button>
        : <p className="mt-3 text-sm text-ink">Di Safari: tekan tombol <b>Bagikan</b>, lalu <b>Tambahkan ke Layar Utama</b>.</p>}
    </Card>
  );
}
