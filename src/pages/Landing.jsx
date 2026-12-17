import { useState } from 'react';
import { Link } from 'react-router-dom';
import LoopDiagram from '../components/LoopDiagram';
import Receipt from '../components/Receipt';
import CoinCalculator from '../components/CoinCalculator';
import { ACCEPTED, COIN_RULES, FAQ, GRADES, REJECTED, ROLES, STEPS } from '../content';

function Eyebrow({ children }) {
  return <p className="text-sm font-semibold uppercase tracking-[0.14em] text-leaf">{children}</p>;
}

function SectionTitle({ id, eyebrow, title, lead }) {
  return (
    <div className="max-w-2xl">
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2 id={id} className="mt-3 font-display text-3xl font-bold leading-tight tracking-tight text-ink sm:text-4xl">{title}</h2>
      {lead && <p className="mt-4 text-lg leading-relaxed text-muted">{lead}</p>}
    </div>
  );
}

const Check = ({ className = '' }) => (
  <svg viewBox="0 0 20 20" className={`h-5 w-5 shrink-0 ${className}`} aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
const Cross = ({ className = '' }) => (
  <svg viewBox="0 0 20 20" className={`h-5 w-5 shrink-0 ${className}`} aria-hidden="true"><path d="M6 6l8 8M14 6l-8 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
);

function Roles() {
  const [active, setActive] = useState(ROLES[0].id);
  const role = ROLES.find((r) => r.id === active);
  return (
    <section id="peran" aria-labelledby="peran-judul" className="scroll-mt-20 border-y border-line bg-sand/50 py-20 sm:py-28">
      <div className="container-page">
        <SectionTitle id="peran-judul" eyebrow="Untuk siapa" title="Tiga pihak, satu catatan yang sama." lead="Dapur, driver, dan petani melihat data yang sama dari sisi masing-masing. Tidak ada yang perlu percaya begitu saja." />

        <div className="mt-10 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Pilih peran">
          {ROLES.map((r) => (
            <button key={r.id} type="button" role="tab" id={`tab-${r.id}`} aria-selected={active === r.id} aria-controls={`panel-${r.id}`}
              onClick={() => setActive(r.id)}
              className={`shrink-0 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors ${active === r.id ? 'bg-forest text-paper' : 'border border-line bg-paper text-ink hover:border-forest'}`}>
              {r.tab}
            </button>
          ))}
        </div>

        <div role="tabpanel" id={`panel-${role.id}`} aria-labelledby={`tab-${role.id}`} className="mt-8 grid gap-10 rounded-3xl border border-line bg-paper p-6 sm:p-10 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <p className="text-sm text-muted">{role.who}</p>
            <p className="mt-3 font-display text-2xl font-bold leading-snug text-ink sm:text-3xl">{role.lead}</p>
            <Link to={role.cta.to} className="mt-8 inline-flex rounded-full bg-forest px-5 py-3 text-sm font-semibold text-paper hover:bg-moss">
              {role.cta.label}
            </Link>
          </div>
          <ul className="divide-y divide-line border-t border-line lg:border-t-0">
            {role.points.map((p) => (
              <li key={p} className="flex gap-3 py-4 text-ink"><Check className="mt-0.5 text-leaf" />{p}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export default function Landing() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="container-page grid items-center gap-12 pb-20 pt-14 sm:pt-20 lg:grid-cols-[1.05fr_1fr] lg:pb-28">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-white/60 px-3 py-1 text-sm text-muted">
              <span className="h-2 w-2 rounded-full bg-ochre" aria-hidden="true" />
              Program perintis: membuka dapur dan petani mitra pertama
            </p>
            <h1 className="mt-6 font-display text-[2.6rem] font-bold leading-[1.05] tracking-tight text-ink sm:text-6xl">
              Sisa dapur hari ini, pupuk kebun dua minggu lagi.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
              Magloop menjemput sisa makanan dari restoran, hotel, katering, dan dapur MBG, mengolahnya dengan larva maggot BSF menjadi kasgot, lalu mengantarnya ke petani. Setiap kilogram ditimbang di depan Anda dan tercatat.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/daftar?peran=dapur" className="rounded-full bg-forest px-6 py-3.5 text-center font-semibold text-paper hover:bg-moss">
                Daftar sebagai dapur mitra
              </Link>
              <Link to="/daftar?peran=petani" className="rounded-full border border-forest px-6 py-3.5 text-center font-semibold text-forest hover:bg-forest hover:text-paper">
                Saya petani, butuh kasgot
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
              {['Jadwal jemput rutin', 'Timbang di tempat', 'Foto bukti setiap setoran'].map((t) => (
                <li key={t} className="flex items-center gap-2"><Check className="h-4 w-4 text-leaf" />{t}</li>
              ))}
            </ul>
          </div>
          <LoopDiagram />
        </div>
      </section>

      {/* Cara kerja */}
      <section id="cara-kerja" aria-labelledby="cara-judul" className="scroll-mt-20 py-20 sm:py-28">
        <div className="container-page">
          <SectionTitle id="cara-judul" eyebrow="Cara kerja" title="Empat langkah, dari wadah dapur sampai karung pupuk." />
          <ol className="mt-12 grid gap-px overflow-hidden rounded-3xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <li key={s.n} className="flex flex-col bg-paper p-6 sm:p-7">
                <span className="font-display text-sm font-bold text-leaf">{s.n}</span>
                <h3 className="mt-6 font-display text-xl font-bold text-ink">{s.title}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Bukti */}
      <section aria-labelledby="bukti-judul" className="pb-20 sm:pb-28">
        <div className="container-page grid items-center gap-12 lg:grid-cols-2">
          <div>
            <SectionTitle id="bukti-judul" eyebrow="Tercatat" title="Tidak ada angka yang muncul tanpa bukti."
              lead="Setiap setoran punya kode, lokasi yang dipindai, foto timbangan, dan konfirmasi dari dapur. Di rumah maggot, setoran ditimbang ulang. Selisih yang besar ditandai untuk ditinjau." />
            <ul className="mt-8 space-y-4">
              {[
                ['Konfirmasi dua pihak', 'Koin baru masuk setelah dapur menyetujui berat yang dicatat driver.'],
                ['Catatan yang tidak bisa diedit', 'Koreksi selalu dibuat sebagai catatan baru, lengkap dengan alasan dan nama petugas.'],
                ['Laporan per bulan', 'Total kilogram yang Anda alihkan dari TPA, siap untuk laporan lingkungan usaha.'],
              ].map(([t, d]) => (
                <li key={t} className="flex gap-4">
                  <Check className="mt-1 text-leaf" />
                  <div><p className="font-semibold text-ink">{t}</p><p className="mt-1 text-muted">{d}</p></div>
                </li>
              ))}
            </ul>
          </div>
          <Receipt />
        </div>
      </section>

      <Roles />

      {/* GreenCoin */}
      <section id="greencoin" aria-labelledby="gc-judul" className="scroll-mt-20 py-20 sm:py-28">
        <div className="container-page grid gap-12 lg:grid-cols-[1fr_1.05fr] lg:items-start">
          <div>
            <SectionTitle id="gc-judul" eyebrow="GreenCoin" title="Insentif yang dihitung dari timbangan, bukan janji."
              lead="GreenCoin adalah poin yang Anda kumpulkan dari setiap kilogram terkonfirmasi, dan bisa ditukar ke rekening atau e-wallet." />
            <dl className="mt-10 divide-y divide-line border-y border-line">
              {COIN_RULES.map((r) => (
                <div key={r.k} className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr] sm:gap-6">
                  <dt className="text-sm text-muted">{r.k}</dt>
                  <dd>
                    <span className="font-display text-lg font-bold text-ink">{r.v}</span>
                    <span className="block text-sm text-muted">{r.note}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <CoinCalculator />
        </div>
      </section>

      {/* Standar */}
      <section id="standar" aria-labelledby="standar-judul" className="scroll-mt-20 border-t border-line py-20 sm:py-28">
        <div className="container-page">
          <SectionTitle id="standar-judul" eyebrow="Standar sampah" title="Maggot hanya makan makanan. Sisanya kita pisahkan di dapur."
            lead="Pemilahan di sumber membuat proses di rumah maggot bersih dan kasgot aman untuk lahan." />
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            <div className="rounded-3xl border border-line bg-white/70 p-6 sm:p-8">
              <h3 className="flex items-center gap-2 font-display text-xl font-bold text-moss"><Check />Masuk wadah</h3>
              <ul className="mt-5 space-y-3 text-ink">{ACCEPTED.map((a) => <li key={a} className="border-b border-line/70 pb-3">{a}</li>)}</ul>
            </div>
            <div className="rounded-3xl border border-line bg-white/70 p-6 sm:p-8">
              <h3 className="flex items-center gap-2 font-display text-xl font-bold text-soil"><Cross />Jangan dicampur</h3>
              <ul className="mt-5 space-y-3 text-ink">{REJECTED.map((a) => <li key={a} className="border-b border-line/70 pb-3">{a}</li>)}</ul>
            </div>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {GRADES.map((g) => (
              <div key={g.g} className="flex gap-4 rounded-2xl bg-sand/70 p-5">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full font-display text-lg font-bold ${g.g === 'C' ? 'bg-soil text-paper' : 'bg-forest text-paper'}`}>{g.g}</span>
                <div><p className="font-semibold text-ink">{g.label}</p><p className="mt-1 text-sm text-muted">{g.body}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Kasgot */}
      <section aria-labelledby="kasgot-judul" className="bg-soil py-20 text-paper sm:py-24">
        <div className="container-page grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-ochre">Untuk petani</p>
            <h2 id="kasgot-judul" className="mt-3 font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">Kasgot: sisa olahan maggot yang kembali ke tanah.</h2>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-paper/80">
              Kasgot dipakai sebagai pupuk organik dan pembenah tanah. Setiap karung membawa kode batch, jadi Anda tahu kapan diolah dan dari mana bahannya. Takaran pemakaian sebaiknya mengikuti saran penyuluh untuk tanaman dan lahan Anda.
            </p>
          </div>
          <div className="rounded-3xl border border-paper/20 p-6 sm:p-8">
            <dl className="space-y-4 text-sm">
              {[['Kemasan', 'Karung, ditimbang saat dikemas'], ['Ketersediaan', 'Stok siap kirim tampil sebelum memesan'], ['Pengiriman', 'Diantar dengan jadwal; ongkir dikonfirmasi lebih dulu'], ['Asal-usul', 'Kode batch di setiap karung']].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-6 border-b border-paper/15 pb-4 last:border-0 last:pb-0">
                  <dt className="text-paper/70">{k}</dt><dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            <Link to="/daftar?peran=petani" className="mt-6 block rounded-full bg-paper px-5 py-3 text-center font-semibold text-soil hover:bg-sand">Pesan kasgot</Link>
          </div>
        </div>
      </section>

      {/* Tanya jawab */}
      <section id="tanya" aria-labelledby="tanya-judul" className="scroll-mt-20 py-20 sm:py-28">
        <div className="container-page grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <SectionTitle id="tanya-judul" eyebrow="Tanya jawab" title="Yang biasanya ditanyakan dulu." />
          <div className="divide-y divide-line border-y border-line">
            {FAQ.map((f) => (
              <details key={f.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-6 font-display text-lg font-bold text-ink [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line text-muted transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="mt-3 max-w-2xl leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Ajakan */}
      <section aria-labelledby="ajak-judul" className="pb-24">
        <div className="container-page">
          <div className="grid gap-8 rounded-[2rem] bg-forest px-6 py-12 text-paper sm:px-12 sm:py-16 lg:grid-cols-[1.4fr_1fr] lg:items-end">
            <div>
              <h2 id="ajak-judul" className="font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">Mulai dari satu wadah di dapur Anda.</h2>
              <p className="mt-4 max-w-xl text-lg text-paper/80">Isi formulir singkat. Tim kami menghubungi lewat WhatsApp untuk survei lokasi dan jadwal jemput pertama.</p>
            </div>
            <div className="flex flex-col gap-3">
              <Link to="/daftar?peran=dapur" className="rounded-full bg-paper px-6 py-3.5 text-center font-semibold text-forest hover:bg-sand">Daftar dapur mitra</Link>
              <Link to="/daftar" className="rounded-full border border-paper/40 px-6 py-3.5 text-center font-semibold text-paper hover:border-paper">Petani atau driver</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
