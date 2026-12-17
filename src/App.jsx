import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import Landing from './pages/Landing';
import Daftar from './pages/Daftar';
import NotFound from './pages/NotFound';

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

export default function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#isi" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-forest focus:px-4 focus:py-2 focus:text-paper">Lompat ke isi</a>
      <ScrollToTop />
      <Header />
      <main id="isi" className="flex-1">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/daftar" element={<Daftar />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}
