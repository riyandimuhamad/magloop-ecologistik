import { Link } from 'react-router-dom';
import Logo from './Logo';
import { contactOf, useSettings } from '../lib/settings';

export default function Footer() {
  const { content } = useSettings();
  const { email, wa, area } = contactOf(content);
  return (
    <footer className="border-t border-line bg-sand/60">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
            Logistik sisa makanan untuk ekonomi sirkular: dari dapur, lewat maggot BSF, kembali ke lahan petani.
          </p>
        </div>
        <div>
          <h2 className="text-sm font-semibold text-ink">Program</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><Link to="/daftar?peran=dapur" className="hover:text-ink">Dapur mitra</Link></li>
            <li><Link to="/daftar?peran=petani" className="hover:text-ink">Pesan kasgot</Link></li>
            <li><Link to="/daftar?peran=driver" className="hover:text-ink">Gabung driver</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="text-sm font-semibold text-ink">Kontak</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><Link to="/daftar" className="hover:text-ink">Formulir daftar minat</Link></li>
            {wa && <li><a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="hover:text-ink">WhatsApp tim</a></li>}
            {email && <li><a href={`mailto:${email}`} className="hover:text-ink">{email}</a></li>}
            {area && <li>Melayani: {area}</li>}
          </ul>
        </div>
      </div>
      <div className="container-page flex flex-wrap justify-between gap-2 border-t border-line py-5 text-xs text-muted">
        <p>© {new Date().getFullYear()} Magloop Ecologistik</p>
        <p>Program perintis. Contoh tampilan di situs ini memakai data fiktif.</p>
      </div>
    </footer>
  );
}
