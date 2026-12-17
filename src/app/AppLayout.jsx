import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import AuthProvider from '../lib/AuthProvider';
import { ROLE_LABEL, STATUS_LABEL, useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import Logo from '../components/Logo';
import { Notice, Spinner } from '../components/ui';
import { formatPhone } from '../lib/phone';
import { contactOf, useSettings } from '../lib/settings';
import { QueueBar } from './jemput/Antrean';

const I = {
  home: 'M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11zm0-8a3 3 0 100-6 3 3 0 000 6z',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-8 9a8 8 0 0116 0',
  check: 'M4 12l5 5L20 6',
  users: 'M9 11a4 4 0 100-8 4 4 0 000 8zm-7 10a7 7 0 0114 0M17 11a3 3 0 000-6m4 16a6 6 0 00-4-5.6',
  coin: 'M12 21a9 9 0 100-18 9 9 0 000 18zm0-13v8m-3-5.5c0-1 1.3-1.5 3-1.5s3 .7 3 1.7-1.3 1.3-3 1.6-3 .6-3 1.6S10.3 17 12 17s3-.5 3-1.5',
  text: 'M4 6h16M4 12h16M4 18h10',
  box: 'M3 7l9-4 9 4-9 4-9-4zm0 0v10l9 4 9-4V7',
  log: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  truck: 'M3 6h11v10H3zM14 9h4l3 3v4h-7M7 19a2 2 0 100-4 2 2 0 000 4zm10 0a2 2 0 100-4 2 2 0 000 4z',
  wallet: 'M3 7a2 2 0 012-2h13v4M3 7v11a2 2 0 002 2h15V9H5a2 2 0 01-2-2zm14 7h.01',
  bag: 'M5 8h14l-1 12H6L5 8zm4 0V6a3 3 0 016 0v2',
  layers: 'M12 3l9 5-9 5-9-5 9-5zm-9 9l9 5 9-5M3 16l9 5 9-5',
  chart: 'M4 20V10m6 10V4m6 16v-7m4 7H2',
  bell: 'M6 8a6 6 0 0112 0c0 7 3 8 3 8H3s3-1 3-8m4.5 12a1.5 1.5 0 003 0',
  scale: 'M12 3v18M5 21h14M6 7h12M6 7l-3 7a3 3 0 006 0L6 7zm12 0l-3 7a3 3 0 006 0l-3-7z',
};
const Icon = ({ d }) => <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

function navFor(role) {
  const base = [{ to: '/app', label: 'Beranda', icon: I.home, end: true }];
  if (role === 'dapur') base.push({ to: '/app/jemput', label: 'Jemput', icon: I.truck }, { to: '/app/koin', label: 'GreenCoin', icon: I.coin }, { to: '/app/dampak', label: 'Dampak', icon: I.chart }, { to: '/app/lokasi', label: 'Lokasi & QR', icon: I.pin });
  if (role === 'driver') base.push({ to: '/app/tugas', label: 'Tugas jemput', icon: I.truck }, { to: '/app/koin', label: 'Upah & koin', icon: I.coin });
  if (role === 'petani') base.push({ to: '/app/katalog', label: 'Pesan kasgot', icon: I.bag }, { to: '/app/pesanan', label: 'Pesanan saya', icon: I.box });
  if (role === 'operator') base.push({ to: '/app/terima', label: 'Terima setoran', icon: I.scale }, { to: '/app/batch', label: 'Batch & panen', icon: I.layers }, { to: '/app/stok', label: 'Stok', icon: I.box }, { to: '/app/pesanan-masuk', label: 'Kirim pesanan', icon: I.truck });
  if (role === 'admin') {
    base.push(
      { group: 'Kelola' },
      { to: '/app/admin/jemput', label: 'Penjemputan', icon: I.truck },
      { to: '/app/terima', label: 'Terima setoran', icon: I.scale },
      { to: '/app/pesanan-masuk', label: 'Pesanan kasgot', icon: I.bag },
      { to: '/app/batch', label: 'Batch & panen', icon: I.layers },
      { to: '/app/stok', label: 'Stok', icon: I.box },
      { to: '/app/admin/penukaran', label: 'Penukaran koin', icon: I.wallet },
      { to: '/app/admin/laporan', label: 'Laporan & ekspor', icon: I.chart },
      { to: '/app/admin/saldo', label: 'Saldo pengguna', icon: I.coin },
      { to: '/app/admin/verifikasi', label: 'Verifikasi', icon: I.check },
      { to: '/app/admin/pengguna', label: 'Pengguna', icon: I.users },
      { to: '/app/admin/lokasi', label: 'Lokasi dapur', icon: I.pin },
      { group: 'Pengaturan' },
      { to: '/app/admin/greencoin', label: 'GreenCoin', icon: I.coin },
      { to: '/app/admin/konten', label: 'Konten situs', icon: I.text },
      { to: '/app/admin/produk', label: 'Produk kasgot', icon: I.box },
      { to: '/app/admin/toko', label: 'Pembayaran toko', icon: I.wallet },
      { to: '/app/admin/notifikasi', label: 'Notifikasi WA', icon: I.bell },
      { to: '/app/admin/log', label: 'Log aktivitas', icon: I.log },
    );
  }
  base.push({ group: 'Akun' }, { to: '/app/profil', label: 'Profil', icon: I.user });
  return base;
}

// Halaman yang tetap bisa dibuka saat akun belum aktif.
const OPEN_WHILE_PENDING = ['/app/profil', '/app/lokasi'];

function Shell() {
  const { session, profile, profileError, loading, signOut } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const { content } = useSettings();
  const { wa } = contactOf(content);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- tutup menu ponsel saat pindah halaman
  useEffect(() => { setOpen(false); }, [pathname]);

  if (!supabase) return <Navigate to="/masuk" replace />;
  if (session === null) return <Navigate to="/masuk" replace state={{ from: pathname }} />;
  if (loading) return <div className="container-page"><Spinner /></div>;
  if (!profile) {
    return (
      <div className="container-page py-16">
        <Notice tone="error">Profil akun tidak ditemukan{profileError ? ` (${profileError})` : ''}. Pastikan migrasi database sudah dijalankan, lalu coba masuk lagi.</Notice>
        <button type="button" onClick={signOut} className="mt-6 font-semibold text-forest underline">Keluar</button>
      </div>
    );
  }

  const isAdmin = profile.role === 'admin' && profile.status === 'aktif';
  const active = profile.status === 'aktif';
  const allowed = active || pathname === '/app/profil' || (profile.status === 'menunggu' && OPEN_WHILE_PENDING.some((p) => pathname.startsWith(p)));
  if (pathname.startsWith('/app/admin') && !isAdmin) return <Navigate to="/app" replace />;
  const items = navFor(isAdmin ? 'admin' : profile.role);

  const nav = (
    <nav aria-label="Aplikasi" className="flex flex-col gap-0.5">
      {items.map((n, i) => n.group
        ? <p key={`g${i}`} className="mt-5 px-3 pb-1 text-xs font-semibold text-muted/80">{n.group}</p>
        : (
          <NavLink key={n.to} to={n.to} end={n.end}
            className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition-colors ${isActive ? 'bg-forest font-semibold text-paper' : 'text-ink hover:bg-sand'}`}>
            <Icon d={n.icon} />{n.label}
          </NavLink>
        ))}
    </nav>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[264px_1fr] print:block">
      <aside className="hidden print:!hidden border-r border-line bg-paper lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:p-5">
        <Link to="/" aria-label="Magloop, ke halaman depan" className="px-2"><Logo /></Link>
        <div className="mt-8 flex-1 overflow-y-auto">{nav}</div>
        <div className="border-t border-line pt-4">
          <p className="truncate px-2 text-sm font-semibold text-ink">{profile.full_name || profile.email}</p>
          <p className="px-2 text-xs text-muted">{ROLE_LABEL[profile.role]}{!active && ` · ${STATUS_LABEL[profile.status]}`}</p>
          <button type="button" onClick={signOut} className="mt-3 w-full rounded-xl px-2 py-2 text-left text-sm text-muted hover:bg-sand hover:text-ink">Keluar</button>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex print:hidden h-14 items-center justify-between border-b border-line bg-paper/95 px-4 backdrop-blur lg:hidden">
        <Link to="/app" aria-label="Beranda aplikasi"><Logo /></Link>
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="menu-aplikasi" className="rounded-lg p-2 text-ink" aria-label={open ? 'Tutup menu' : 'Buka menu'}>
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">{open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h10" />}</svg>
        </button>
      </header>
      {open && (
        <div id="menu-aplikasi" className="border-b border-line bg-paper px-4 pb-4 lg:hidden">
          {nav}
          <button type="button" onClick={signOut} className="mt-3 w-full rounded-xl px-3 py-2.5 text-left text-[15px] text-muted hover:bg-sand">Keluar</button>
        </div>
      )}

      <div className="min-w-0">
      <QueueBar userId={profile.id} isDriver={profile.role === 'driver' && active} />
      <main id="isi" className="min-w-0 px-4 py-8 sm:px-8 lg:px-12 lg:py-12 print:p-0">
        <div className="mx-auto max-w-5xl">
          {allowed ? <Outlet /> : <StatusPanel profile={profile} wa={wa} />}
        </div>
      </main>
      </div>
    </div>
  );
}

function StatusPanel({ profile, wa }) {
  const first = (profile.full_name || '').split(' ')[0];
  const msg = {
    menunggu: {
      title: `Terima kasih${first ? `, ${first}` : ''}. Akun Anda sedang diperiksa.`,
      body: 'Tim Magloop akan menghubungi lewat WhatsApp untuk survei lokasi atau tanya jawab singkat, biasanya dalam 1–2 hari kerja. Sambil menunggu, lengkapi profil Anda.',
    },
    ditolak: { title: 'Pendaftaran belum bisa kami terima.', body: profile.status_reason || 'Hubungi tim Magloop untuk informasi lebih lanjut.' },
    nonaktif: { title: 'Akun ini sedang dinonaktifkan.', body: profile.status_reason || 'Hubungi tim Magloop bila menurut Anda ini keliru.' },
  }[profile.status];
  return (
    <div className="max-w-2xl">
      <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">{msg.title}</h1>
      <p className="mt-4 text-lg leading-relaxed text-muted">{msg.body}</p>
      <dl className="mt-8 grid gap-4 rounded-2xl border border-line bg-white/80 p-6 text-sm sm:grid-cols-2">
        <div><dt className="text-muted">Mendaftar sebagai</dt><dd className="mt-0.5 font-semibold text-ink">{ROLE_LABEL[profile.role]}</dd></div>
        <div><dt className="text-muted">WhatsApp</dt><dd className="mt-0.5 font-semibold text-ink">{formatPhone(profile.phone) || '–'}</dd></div>
        <div><dt className="text-muted">{profile.role === 'driver' ? 'Kendaraan' : 'Nama usaha / kelompok'}</dt><dd className="mt-0.5 font-semibold text-ink">{profile.org_name || '–'}</dd></div>
        <div><dt className="text-muted">Kota</dt><dd className="mt-0.5 font-semibold text-ink">{profile.city || '–'}</dd></div>
      </dl>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/app/profil" className="rounded-full bg-forest px-5 py-2.5 font-semibold text-paper hover:bg-moss">Lengkapi profil</Link>
        {profile.role === 'dapur' && profile.status === 'menunggu' && <Link to="/app/lokasi" className="rounded-full border border-line bg-white px-5 py-2.5 font-semibold text-ink hover:border-forest">Tambah lokasi dapur</Link>}
        {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="rounded-full px-5 py-2.5 font-semibold text-forest hover:bg-sand">Hubungi tim</a>}
      </div>
    </div>
  );
}

export default function AppLayout() {
  useEffect(() => { document.title = 'Aplikasi · Magloop'; }, []);
  return <AuthProvider><Shell /></AuthProvider>;
}
