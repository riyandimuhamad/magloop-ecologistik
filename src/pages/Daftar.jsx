import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { contactOf, useSettings } from '../lib/settings';
import { normalizePhone } from '../lib/phone';
import DaftarAkun from './akun/DaftarAkun';
import { input, PERAN } from './akun/peran';
import PilihPeran from './akun/PilihPeran';

export default function Daftar() {
  const [params, setParams] = useSearchParams();
  const peran = PERAN[params.get('peran')] ? params.get('peran') : 'dapur';
  const lewatWa = params.get('cara') === 'whatsapp' || !supabase;
  const setPeran = (id) => setParams((p) => { p.set('peran', id); return p; }, { replace: true });

  useEffect(() => {
    document.title = 'Daftar · Magloop';
  }, []);

  return (
    <section className="py-14 sm:py-20">
      <div className="container-page grid gap-12 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <h1 className="font-display text-4xl font-bold leading-tight tracking-tight text-ink sm:text-5xl">Ceritakan sedikit tentang Anda.</h1>
          <p className="mt-4 text-lg leading-relaxed text-muted">
            {lewatWa
              ? 'Kami membaca setiap pendaftaran dan menghubungi lewat WhatsApp untuk survei lokasi atau tanya jawab. Tidak ada biaya untuk mendaftar.'
              : 'Buat akun sekarang. Tim Magloop memeriksa pendaftaran Anda, lalu menghubungi lewat WhatsApp untuk survei lokasi. Tidak ada biaya untuk mendaftar.'}
          </p>
          <ol className="mt-10 space-y-5 border-l border-line pl-6 text-sm text-muted">
            <li><span className="font-semibold text-ink">1. {lewatWa ? 'Isi formulir.' : 'Buat akun.'}</span> {lewatWa ? 'Pesan WhatsApp disusun otomatis dari isian Anda.' : 'Anda langsung bisa masuk dan melengkapi data.'}</li>
            <li><span className="font-semibold text-ink">2. Kami periksa.</span> Biasanya dalam 1–2 hari kerja.</li>
            <li><span className="font-semibold text-ink">3. Survei & uji coba.</span> Untuk dapur: cek lokasi, pasang wadah, cetak QR, jemput pertama.</li>
          </ol>
          {supabase && (
            <p className="mt-10 text-sm text-muted">
              {lewatWa
                ? <>Lebih suka membuat akun? <Link to={`/daftar?peran=${peran}`} className="font-semibold text-forest underline underline-offset-4">Daftar dengan email</Link></>
                : <>Sudah punya akun? <Link to="/masuk" className="font-semibold text-forest underline underline-offset-4">Masuk</Link> · Lebih suka lewat WhatsApp? <Link to={`/daftar?peran=${peran}&cara=whatsapp`} className="font-semibold text-forest underline underline-offset-4">Kirim pesan saja</Link></>}
            </p>
          )}
        </div>
        <div className="rounded-3xl border border-line bg-white/70 p-6 sm:p-8">
          {lewatWa ? <DaftarWhatsApp peran={peran} setPeran={setPeran} /> : <DaftarAkun peran={peran} setPeran={setPeran} />}
        </div>
      </div>
    </section>
  );
}

function DaftarWhatsApp({ peran, setPeran }) {
  const cfg = PERAN[peran];
  const { content } = useSettings();
  const { wa: ADMIN_WA, email: EMAIL } = contactOf(content);
  const [form, setForm] = useState({ nama: '', org: '', kota: '', alamat: '', wa: '', volume: '', catatan: '' });
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const message = useMemo(() => [
    `Halo Magloop, saya ingin mendaftar sebagai *${cfg.label}*.`,
    '',
    `Nama: ${form.nama}`,
    `${cfg.org}: ${form.org}`,
    `Kota: ${form.kota}`,
    form.alamat && `Alamat: ${form.alamat}`,
    `WhatsApp: ${form.wa}`,
    `${cfg.extra.label}: ${form.volume}`,
    form.catatan && `Catatan: ${form.catatan}`,
  ].filter((l) => l !== false && l !== '').join('\n'), [form, cfg]);

  const submit = (e) => {
    e.preventDefault();
    const phone = normalizePhone(form.wa);
    if (!/^62\d{8,13}$/.test(phone)) return setError('Nomor WhatsApp belum benar. Contoh: 0812 3456 7890.');
    setError('');
    const url = ADMIN_WA ? `https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(message)}` : null;
    setDone({ url });
    if (url) window.open(url, '_blank', 'noopener');
  };

  return (
    <>
          {done ? (
            <div role="status">
              <h2 className="font-display text-2xl font-bold text-ink">Terima kasih, {form.nama.split(' ')[0]}.</h2>
              {done.url ? (
                <>
                  <p className="mt-3 text-muted">WhatsApp terbuka di tab baru dengan pesan yang sudah tersusun. Tinggal tekan kirim.</p>
                  <a href={done.url} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex rounded-full bg-forest px-5 py-3 font-semibold text-paper hover:bg-moss">Buka WhatsApp lagi</a>
                </>
              ) : (
                <>
                  <p className="mt-3 text-muted">Nomor WhatsApp tim belum dipasang di situs ini. Salin pesan di bawah dan kirim {EMAIL ? <>ke <a className="font-semibold text-forest underline" href={`mailto:${EMAIL}?subject=${encodeURIComponent('Daftar ' + cfg.label)}&body=${encodeURIComponent(message)}`}>{EMAIL}</a></> : 'ke kontak Magloop'}.</p>
                  <textarea readOnly value={message} rows={9} className={`${input} mt-4 font-mono text-sm`} onFocus={(e) => e.target.select()} />
                </>
              )}
              <button type="button" onClick={() => setDone(null)} className="mt-6 block text-sm font-semibold text-forest underline underline-offset-4">Ubah isian</button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate={false}>
              <PilihPeran peran={peran} onChange={setPeran} />

              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <label className="block text-sm font-medium text-ink">Nama lengkap
                  <input required autoComplete="name" value={form.nama} onChange={set('nama')} className={input} />
                </label>
                <label className="block text-sm font-medium text-ink">{cfg.org}
                  <input required value={form.org} onChange={set('org')} className={input} />
                </label>
                <label className="block text-sm font-medium text-ink">Kota / kabupaten
                  <input required autoComplete="address-level2" value={form.kota} onChange={set('kota')} className={input} />
                </label>
                <label className="block text-sm font-medium text-ink">Nomor WhatsApp
                  <input required type="tel" inputMode="tel" autoComplete="tel" placeholder="0812 3456 7890" value={form.wa} onChange={set('wa')} className={input} aria-invalid={Boolean(error)} aria-describedby={error ? 'galat-wa' : undefined} />
                </label>
                {peran !== 'driver' && (
                  <label className="block text-sm font-medium text-ink sm:col-span-2">Alamat <span className="font-normal text-muted">(opsional)</span>
                    <input autoComplete="street-address" value={form.alamat} onChange={set('alamat')} className={input} />
                  </label>
                )}
                <label className="block text-sm font-medium text-ink sm:col-span-2">{cfg.extra.label}
                  <input required={cfg.extra.required} placeholder={cfg.extra.placeholder} value={form.volume} onChange={set('volume')} className={input} />
                </label>
                <label className="block text-sm font-medium text-ink sm:col-span-2">Catatan <span className="font-normal text-muted">(opsional)</span>
                  <textarea rows={3} value={form.catatan} onChange={set('catatan')} className={input} />
                </label>
              </div>

              {error && <p id="galat-wa" role="alert" className="mt-4 rounded-xl bg-[#F6E3DC] px-4 py-3 text-sm text-[#7A2E17]">{error}</p>}

              <button type="submit" className="mt-6 w-full rounded-full bg-forest px-6 py-3.5 font-semibold text-paper hover:bg-moss">Kirim lewat WhatsApp</button>
              <p className="mt-3 text-xs leading-relaxed text-muted">
                Data hanya dipakai untuk menghubungi Anda soal program Magloop dan tidak dibagikan ke pihak lain.
              </p>
            </form>
          )}
    </>
  );
}
