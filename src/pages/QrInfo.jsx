import { useEffect } from 'react';
import { Link } from 'react-router-dom';

// Dibuka bila QR lokasi dipindai dengan kamera biasa. Sengaja tidak menampilkan data lokasi.
export default function QrInfo() {
  useEffect(() => { document.title = 'QR lokasi Magloop'; }, []);
  return (
    <section className="py-20">
      <div className="container-page max-w-2xl">
        <h1 className="font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">Ini QR lokasi dapur mitra Magloop.</h1>
        <p className="mt-5 text-lg leading-relaxed text-muted">
          Driver Magloop memindainya dari aplikasi saat menjemput, sebagai bukti hadir di lokasi sebelum sisa makanan ditimbang.
          Tidak ada yang perlu Anda lakukan dengan QR ini.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/" className="rounded-full bg-forest px-5 py-3 font-semibold text-paper hover:bg-moss">Tentang Magloop</Link>
          <Link to="/masuk" className="rounded-full px-5 py-3 font-semibold text-forest hover:bg-sand">Masuk</Link>
        </div>
      </div>
    </section>
  );
}
