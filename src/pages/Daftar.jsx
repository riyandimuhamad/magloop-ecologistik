import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

const ADMIN_WA = (import.meta.env.VITE_ADMIN_WA || '').replace(/[^\d]/g, '');
const EMAIL = import.meta.env.VITE_CONTACT_EMAIL || '';

const PERAN = {
  dapur: {
    label: 'Dapur mitra',
    hint: 'Restoran, hotel, katering, kantin, dapur MBG',
    org: 'Nama usaha atau dapur',
    extra: { key: 'volume', label: 'Perkiraan sisa makanan per hari', placeholder: 'mis. 20 kg', required: true },
  },
  petani: {
    label: 'Petani',
    hint: 'Petani, kelompok tani, kebun kota, pembibitan',
    org: 'Nama kebun atau kelompok tani',
    extra: { key: 'volume', label: 'Perkiraan kebutuhan kasgot', placeholder: 'mis. 200 kg per bulan', required: true },
  },
  driver: {
    label: 'Driver',
    hint: 'Kurir lepas dan mitra logistik lokal',
    org: 'Jenis kendaraan',
    extra: { key: 'volume', label: 'Hari dan jam yang tersedia', placeholder: 'mis. Senin–Jumat, 13.00–18.00', required: true },
  },
};

const input = 'mt-1.5 w-full rounded-xl border border-line bg-white px-4 py-3 text-ink placeholder:text-muted/70 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15';

function normalizePhone(raw) {
  const d = String(raw).replace(/[^\d]/g, '');
  return d.startsWith('0') ? `62${d.slice(1)}` : d;
}

export default function Daftar() {
  const [params, setParams] = useSearchParams();
  const peran = PERAN[params.get('peran')] ? params.get('peran') : 'dapur';
  const cfg = PERAN[peran];
  const [form, setForm] = useState({ nama: '', org: '', kota: '', alamat: '', wa: '', volume: '', catatan: '' });
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);

  useEffect(() => {
    document.title = 'Daftar mitra · Magloop';
  }, []);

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
    <section className="py-14 sm:py-20">
      <div className="container-page grid gap-12 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-leaf">Daftar minat</p>
          <h1 className="mt-3 font-display text-4xl font-bold leading-tight tracking-tight text-ink sm:text-5xl">Ceritakan sedikit tentang Anda.</h1>
          <p className="mt-4 text-lg leading-relaxed text-muted">
            Kami membaca setiap pendaftaran dan menghubungi lewat WhatsApp untuk survei lokasi atau tanya jawab. Tidak ada biaya untuk mendaftar.
          </p>
          <ol className="mt-10 space-y-5 border-l border-line pl-6 text-sm text-muted">
            <li><span className="font-semibold text-ink">1. Isi formulir.</span> Pesan WhatsApp disusun otomatis dari isian Anda.</li>
            <li><span className="font-semibold text-ink">2. Kami hubungi.</span> Biasanya dalam 1–2 hari kerja.</li>
            <li><span className="font-semibold text-ink">3. Survei & uji coba.</span> Untuk dapur: cek lokasi, pasang wadah, jemput pertama.</li>
          </ol>
        </div>

        <div className="rounded-3xl border border-line bg-white/70 p-6 sm:p-8">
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
              <fieldset>
                <legend className="text-sm font-semibold text-ink">Saya mendaftar sebagai</legend>
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  {Object.entries(PERAN).map(([id, p]) => (
                    <label key={id} className={`cursor-pointer rounded-2xl border p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-moss has-[:focus-visible]:ring-offset-2 ${peran === id ? 'border-forest bg-forest text-paper' : 'border-line bg-paper text-ink hover:border-forest'}`}>
                      <input type="radio" name="peran" value={id} checked={peran === id} onChange={() => setParams({ peran: id }, { replace: true })} className="sr-only" />
                      <span className="block font-semibold">{p.label}</span>
                      <span className={`mt-1 block text-xs ${peran === id ? 'text-paper/75' : 'text-muted'}`}>{p.hint}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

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
        </div>
      </div>
    </section>
  );
}
