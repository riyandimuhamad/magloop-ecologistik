import { lazy, Suspense, useEffect } from 'react';
import { Outlet, Route, Routes, useLocation } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import Landing from './pages/Landing';
import NotFound from './pages/NotFound';
import SettingsProvider from './lib/SettingsProvider';
import { Spinner } from './components/ui';
import UpdatePrompt from './components/UpdatePrompt';

// Halaman di luar halaman depan dimuat terpisah, jadi pengunjung pertama tidak mengunduh pustaka Supabase.
const Daftar = lazy(() => import('./pages/Daftar'));
const Masuk = lazy(() => import('./pages/akun/Masuk'));
const LupaSandi = lazy(() => import('./pages/akun/LupaSandi'));
const AturSandi = lazy(() => import('./pages/akun/AturSandi'));
const QrInfo = lazy(() => import('./pages/QrInfo'));
const AppLayout = lazy(() => import('./app/AppLayout'));
const Beranda = lazy(() => import('./app/Beranda'));
const Profil = lazy(() => import('./app/Profil'));
const LokasiList = lazy(() => import('./app/Lokasi').then((m) => ({ default: m.LokasiList })));
const LokasiBaru = lazy(() => import('./app/Lokasi').then((m) => ({ default: m.LokasiBaru })));
const LokasiDetail = lazy(() => import('./app/Lokasi').then((m) => ({ default: m.LokasiDetail })));
const CetakQR = lazy(() => import('./app/CetakQR'));
const Verifikasi = lazy(() => import('./app/admin/Verifikasi'));
const Pengguna = lazy(() => import('./app/admin/Pengguna'));
const AdminLokasi = lazy(() => import('./app/admin/AdminLokasi'));
const GreenCoin = lazy(() => import('./app/admin/GreenCoin'));
const KontenList = lazy(() => import('./app/admin/Konten').then((m) => ({ default: m.KontenList })));
const KontenEdit = lazy(() => import('./app/admin/Konten').then((m) => ({ default: m.KontenEdit })));
const Produk = lazy(() => import('./app/admin/Produk'));
const Log = lazy(() => import('./app/admin/Log'));
const JemputList = lazy(() => import('./app/jemput/Jemput').then((m) => ({ default: m.JemputList })));
const JemputBaru = lazy(() => import('./app/jemput/Jemput').then((m) => ({ default: m.JemputBaru })));
const PickupDetail = lazy(() => import('./app/jemput/PickupDetail'));
const Tugas = lazy(() => import('./app/jemput/Tugas'));
const Terima = lazy(() => import('./app/jemput/Terima'));
const AdminJemput = lazy(() => import('./app/jemput/AdminJemput'));
const Koin = lazy(() => import('./app/koin/Koin'));
const AdminPenukaran = lazy(() => import('./app/koin/AdminPenukaran'));
const SaldoList = lazy(() => import('./app/koin/AdminSaldo').then((m) => ({ default: m.SaldoList })));
const Katalog = lazy(() => import('./app/pesanan/Katalog'));
const PesananList = lazy(() => import('./app/pesanan/Pesanan').then((m) => ({ default: m.PesananList })));
const PesananDetail = lazy(() => import('./app/pesanan/Pesanan').then((m) => ({ default: m.PesananDetail })));
const AdminPesanan = lazy(() => import('./app/pesanan/AdminPesanan'));
const Toko = lazy(() => import('./app/pesanan/Toko'));
const BatchList = lazy(() => import('./app/produksi/Batch').then((m) => ({ default: m.BatchList })));
const BatchDetail = lazy(() => import('./app/produksi/Batch').then((m) => ({ default: m.BatchDetail })));
const Laporan = lazy(() => import('./app/laporan/Laporan'));
const Dampak = lazy(() => import('./app/laporan/Dampak'));
const Notifikasi = lazy(() => import('./app/laporan/Notifikasi'));
const Stok = lazy(() => import('./app/produksi/Stok'));
const SaldoDetail = lazy(() => import('./app/koin/AdminSaldo').then((m) => ({ default: m.SaldoDetail })));

const TITLE = 'Magloop — Sisa dapur jadi pupuk, tercatat setiap kilonya';

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) document.querySelector(hash)?.scrollIntoView();
    else window.scrollTo(0, 0);
    if (pathname === '/') document.title = TITLE;
  }, [pathname, hash]);
  return null;
}

const wait = <div className="container-page"><Spinner /></div>;

function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#isi" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-forest focus:px-4 focus:py-2 focus:text-paper">Lompat ke isi</a>
      <Header />
      <main id="isi" className="flex-1"><Suspense fallback={wait}><Outlet /></Suspense></main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <SettingsProvider>
      <ScrollToTop />
      <Suspense fallback={wait}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Landing />} />
            <Route path="/daftar" element={<Daftar />} />
            <Route path="/masuk" element={<Masuk />} />
            <Route path="/lupa-sandi" element={<LupaSandi />} />
            <Route path="/atur-sandi" element={<AturSandi />} />
            <Route path="/s/:token" element={<QrInfo />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="/cetak/qr/:id" element={<CetakQR />} />
          <Route path="/app" element={<AppLayout />}>
            <Route index element={<Beranda />} />
            <Route path="profil" element={<Profil />} />
            <Route path="lokasi" element={<LokasiList />} />
            <Route path="lokasi/baru" element={<LokasiBaru />} />
            <Route path="lokasi/:id" element={<LokasiDetail />} />
            <Route path="jemput" element={<JemputList />} />
            <Route path="jemput/baru" element={<JemputBaru />} />
            <Route path="jemput/:id" element={<PickupDetail />} />
            <Route path="tugas" element={<Tugas />} />
            <Route path="terima" element={<Terima />} />
            <Route path="admin/jemput" element={<AdminJemput />} />
            <Route path="koin" element={<Koin />} />
            <Route path="admin/penukaran" element={<AdminPenukaran />} />
            <Route path="admin/saldo" element={<SaldoList />} />
            <Route path="admin/saldo/:id" element={<SaldoDetail />} />
            <Route path="katalog" element={<Katalog />} />
            <Route path="pesanan" element={<PesananList />} />
            <Route path="pesanan/:id" element={<PesananDetail />} />
            <Route path="pesanan-masuk" element={<AdminPesanan />} />
            <Route path="admin/toko" element={<Toko />} />
            <Route path="batch" element={<BatchList />} />
            <Route path="batch/:id" element={<BatchDetail />} />
            <Route path="stok" element={<Stok />} />
            <Route path="dampak" element={<Dampak />} />
            <Route path="admin/laporan" element={<Laporan />} />
            <Route path="admin/notifikasi" element={<Notifikasi />} />
            <Route path="admin/verifikasi" element={<Verifikasi />} />
            <Route path="admin/pengguna" element={<Pengguna />} />
            <Route path="admin/lokasi" element={<AdminLokasi />} />
            <Route path="admin/lokasi/:id" element={<LokasiDetail admin />} />
            <Route path="admin/greencoin" element={<GreenCoin />} />
            <Route path="admin/konten" element={<KontenList />} />
            <Route path="admin/konten/:key" element={<KontenEdit />} />
            <Route path="admin/produk" element={<Produk />} />
            <Route path="admin/log" element={<Log />} />
          </Route>
        </Routes>
      </Suspense>
      <UpdatePrompt />
    </SettingsProvider>
  );
}
