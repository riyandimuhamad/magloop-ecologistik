import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Logo from './Logo';
import { NAV } from '../content';

const HAS_APP = Boolean(import.meta.env.VITE_SUPABASE_URL);

export default function Header() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const home = pathname === '/';
  const href = (h) => (home ? h : `/${h}`);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/90 backdrop-blur supports-[backdrop-filter]:bg-paper/75">
      <div className="container-page flex h-16 items-center justify-between gap-6">
        <Link to="/" aria-label="Magloop, ke beranda" onClick={() => setOpen(false)}>
          <Logo />
        </Link>

        <nav className="hidden items-center gap-7 text-[15px] text-muted lg:flex" aria-label="Utama">
          {NAV.map((n) => (
            <a key={n.href} href={href(n.href)} className="hover:text-ink">{n.label}</a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {HAS_APP && <Link to="/masuk" className="hidden rounded-full px-4 py-2 text-sm font-semibold text-forest hover:bg-sand sm:inline-block">Masuk</Link>}
          <Link to="/daftar" className="hidden rounded-full bg-forest px-4 py-2 text-sm font-semibold text-paper hover:bg-moss sm:inline-block">
            Daftar mitra
          </Link>
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="menu-ponsel"
            className="-mr-2 rounded-lg p-2 text-ink lg:hidden" aria-label={open ? 'Tutup menu' : 'Buka menu'}>
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h10" />}
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <nav id="menu-ponsel" className="border-t border-line bg-paper lg:hidden" aria-label="Utama">
          <ul className="container-page py-3">
            {NAV.map((n) => (
              <li key={n.href}>
                <a href={href(n.href)} onClick={() => setOpen(false)} className="block border-b border-line/60 py-3 text-base text-ink">{n.label}</a>
              </li>
            ))}
            {HAS_APP && (
              <li><Link to="/masuk" onClick={() => setOpen(false)} className="block border-b border-line/60 py-3 text-base font-semibold text-forest">Masuk</Link></li>
            )}
            <li className="pt-4 pb-2">
              <Link to="/daftar" onClick={() => setOpen(false)} className="block rounded-full bg-forest px-4 py-3 text-center font-semibold text-paper">Daftar mitra</Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
