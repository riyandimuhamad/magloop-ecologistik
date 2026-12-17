import { Link } from 'react-router-dom';

/** Kerangka halaman masuk / atur sandi: formulir di kiri, catatan kecil di kanan. */
export default function AuthShell({ title, lead, children, aside }) {
  return (
    <section className="py-14 sm:py-20">
      <div className="container-page grid gap-12 lg:grid-cols-[1fr_0.8fr] lg:items-start">
        <div className="max-w-md">
          <h1 className="font-display text-4xl font-bold leading-tight tracking-tight text-ink sm:text-5xl">{title}</h1>
          {lead && <p className="mt-3 text-lg text-muted">{lead}</p>}
          <div className="mt-8">{children}</div>
        </div>
        <aside className="hidden rounded-[1.75rem] bg-forest p-8 text-paper lg:block">
          {aside || (
            <>
              <p className="font-display text-2xl font-bold leading-snug">Satu akun untuk jadwal jemput, konfirmasi berat, dan GreenCoin.</p>
              <p className="mt-4 text-paper/75">Akun baru diperiksa tim Magloop lebih dulu. Biasanya selesai dalam 1–2 hari kerja, dan kami kabari lewat WhatsApp.</p>
              <Link to="/" className="mt-8 inline-block text-sm font-semibold text-ochre underline underline-offset-4">Kembali ke halaman depan</Link>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}
