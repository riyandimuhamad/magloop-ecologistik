import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <section className="container-page py-28 text-center">
      <p className="font-display text-7xl font-bold text-line">404</p>
      <h1 className="mt-4 font-display text-3xl font-bold text-ink">Halaman ini tidak ada.</h1>
      <p className="mt-3 text-muted">Mungkin tautannya keliru atau halamannya sudah dipindah.</p>
      <Link to="/" className="mt-8 inline-flex rounded-full bg-forest px-5 py-3 font-semibold text-paper hover:bg-moss">Ke beranda</Link>
    </section>
  );
}
