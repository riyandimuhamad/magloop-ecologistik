import { useState } from 'react';
import { Link } from 'react-router-dom';
import HeroVisual from '../components/HeroVisual';
import Journey from '../components/Journey';
import SortGame from '../components/SortGame';
import CoinCalculator from '../components/CoinCalculator';
import Reveal from '../components/Reveal';
import Phone from '../components/phone/Phone';
import { ScreenHome, ScreenKasgot, ScreenScan } from '../components/phone/Screens';
import { coinRuleRows, gradeBCoinText, rupiah } from '../lib/coinRules';
import { useSettings } from '../lib/settings';

const ROLE_SCREENS = { dapur: ScreenHome, petani: ScreenKasgot, driver: ScreenScan };

const Arrow = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 16 16" className={className} aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

function H2({ id, children, className = '' }) {
  return <h2 id={id} className={`font-display text-4xl font-bold leading-[1.05] tracking-tight text-ink sm:text-5xl ${className}`}>{children}</h2>;
}

function Roles({ roles }) {
  const [active, setActive] = useState(roles[0].id);
  const role = roles.find((r) => r.id === active);
  const Screen = ROLE_SCREENS[active];
  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_auto] lg:items-center lg:gap-20">
      <div>
        <div role="tablist" aria-label="Pilih peran" className="flex flex-col">
          {roles.map((r) => {
            const on = active === r.id;
            return (
              <button key={r.id} type="button" role="tab" id={`tab-${r.id}`} aria-selected={on} aria-controls="panel-peran" onClick={() => setActive(r.id)}
                className={`group flex flex-col gap-1 border-b border-line py-5 text-left transition-colors sm:flex-row sm:items-baseline sm:justify-between sm:gap-6 ${on ? 'text-ink' : 'text-muted/70 hover:text-ink'}`}>
                <span className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{r.tab}</span>
                <span className={`text-sm transition-opacity ${on ? 'opacity-100' : 'max-sm:hidden opacity-0 group-hover:opacity-60'}`}>{r.who}</span>
              </button>
            );
          })}
        </div>
        <div id="panel-peran" role="tabpanel" aria-labelledby={`tab-${role.id}`} key={role.id} className="mt-8 motion-safe:animate-[pop_.4s_ease-out]">
          <p className="max-w-lg text-xl leading-relaxed text-ink">{role.lead}</p>
          <ul className="mt-6 grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {role.points.map((p) => (
              <li key={p} className="flex gap-3 text-muted"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ochre" aria-hidden="true" />{p}</li>
            ))}
          </ul>
          <Link to={role.cta.to} className="group mt-8 inline-flex items-center gap-2 rounded-full bg-forest px-5 py-3 font-semibold text-paper hover:bg-moss">
            {role.cta.label} <Arrow className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
      <div className="relative mx-auto">
        <div className="absolute -inset-8 -z-10 rounded-[3rem] bg-sand" aria-hidden="true" />
        <div key={active} className="motion-safe:animate-[pop_.45s_ease-out]">
          <Phone label={`Contoh layar untuk ${role.tab.toLowerCase()}`} className="rotate-[2deg]"><Screen /></Phone>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  const { coin, content, products } = useSettings();
  const { hero } = content;
  return (
    <>
      {/* Pembuka */}
      <section className="overflow-hidden">
        <div className="container-page grid items-center gap-6 pb-16 pt-10 sm:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pb-24">
          <div>
            {hero.status && (
              <p className="flex items-center gap-3 text-sm text-muted">
                <span className="h-px w-8 bg-ink/40" aria-hidden="true" />
                {hero.status}
              </p>
            )}
            <h1 className="mt-6 text-balance font-display text-[2.75rem] font-bold leading-[0.98] tracking-[-0.03em] text-ink sm:text-6xl xl:text-[4.6rem]">
              {hero.title}{hero.accent && <>{' '}<span className="relative whitespace-nowrap">
                {hero.accent}
                <svg viewBox="0 0 300 14" preserveAspectRatio="none" className="absolute -bottom-2 left-0 h-3 w-full text-ochre" aria-hidden="true"><path d="M2 9 C 70 2, 140 13, 298 4" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg>
              </span></>}
            </h1>
            <p className="mt-8 max-w-xl text-lg leading-relaxed text-muted sm:text-xl">
              {hero.body}
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link to="/daftar?peran=dapur" className="group inline-flex items-center justify-center gap-2 rounded-full bg-forest px-6 py-4 font-semibold text-paper shadow-[0_12px_24px_-12px_rgb(31_61_43/0.8)] transition hover:-translate-y-0.5 hover:bg-moss">
                Daftarkan dapur Anda <Arrow className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <a href="#ember" className="inline-flex items-center justify-center gap-2 rounded-full px-5 py-4 font-semibold text-forest hover:bg-sand">
                Lihat cara kerjanya
                <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden="true"><path d="M8 3v10M4 9l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </a>
            </div>
          </div>
          <HeroVisual />
        </div>
      </section>

      {/* Satu ember */}
      <section id="ember" aria-labelledby="ember-judul" className="scroll-mt-16 border-t border-line pt-20 sm:pt-28">
        <div className="container-page">
          <Reveal className="grid gap-6 lg:grid-cols-[1fr_1fr] lg:items-end">
            <H2 id="ember-judul">Ikuti satu ember.</H2>
            <p className="max-w-lg text-lg leading-relaxed text-muted">
              Dari dapur Anda sampai karung kasgot di gudang petani, setiap perhentian meninggalkan jejak di aplikasi. Gulir pelan-pelan.
            </p>
          </Reveal>
          <div id="cara-kerja" className="scroll-mt-20 pb-10 lg:pb-0">
            <Journey />
          </div>
        </div>
      </section>

      {/* Peran */}
      <section id="peran" aria-labelledby="peran-judul" className="scroll-mt-16 bg-paper py-20 sm:py-28">
        <div className="container-page">
          <Reveal><H2 id="peran-judul" className="max-w-2xl">Satu aplikasi, dibuka dari tiga sisi.</H2></Reveal>
          <div className="mt-12"><Roles roles={content.roles} /></div>
        </div>
      </section>

      {/* Pilah */}
      <section id="standar" aria-labelledby="pilah-judul" className="scroll-mt-16 border-t border-line py-20 sm:py-28">
        <div className="container-page">
          <Reveal className="grid gap-6 lg:grid-cols-[1fr_1fr] lg:items-end">
            <H2 id="pilah-judul">Masuk ember, atau dipisah?</H2>
            <p className="max-w-lg text-lg leading-relaxed text-muted">
              Coba pilah {content.sort_items.length} benda yang biasa ada di dapur. Ini juga yang kami latihkan ke tim dapur saat survei lokasi.
            </p>
          </Reveal>
          <div className="mt-12"><SortGame items={content.sort_items} /></div>
          <Reveal className="mt-14 grid gap-10 border-t border-line pt-10 md:grid-cols-2">
            {[['Boleh masuk ember', content.accepted, 'bg-leaf'], ['Pisahkan dulu', content.rejected, 'bg-soil']].map(([t, list, dot]) => (
              <div key={t}>
                <p className="font-display text-xl font-bold text-ink">{t}</p>
                <ul className="mt-4 space-y-2.5">
                  {list.map((x) => <li key={x} className="flex gap-3 text-muted"><span className={`mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} aria-hidden="true" />{x}</li>)}
                </ul>
              </div>
            ))}
          </Reveal>
          <Reveal className="mt-14">
            <p className="text-sm font-semibold text-ink">Tiga nilai kualitas saat ditimbang</p>
            <div className="mt-4 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3">
              {content.grades.map((g) => (
                <div key={g.g} className="flex gap-4 bg-paper p-5">
                  <span className={`font-display text-4xl font-bold leading-none ${g.g === 'C' ? 'text-soil' : 'text-forest'}`}>{g.g}</span>
                  <div><p className="font-semibold text-ink">{g.label}</p><p className="mt-1 text-sm text-muted">{g.body}{g.coinB && ` ${gradeBCoinText(coin)}`}</p></div>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* GreenCoin */}
      <section id="greencoin" aria-labelledby="gc-judul" className="scroll-mt-16 bg-sand/60 py-20 sm:py-28">
        <div className="container-page grid gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <Reveal>
            <H2 id="gc-judul">Berapa yang terkumpul dari dapur Anda?</H2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-muted">
              Setiap kilogram yang Anda konfirmasi menjadi GreenCoin, dan GreenCoin bisa ditukar ke rekening atau e-wallet.
            </p>
            <dl className="mt-10 space-y-5">
              {coinRuleRows(coin).map((r) => (
                <div key={r.k} className="flex items-baseline gap-4">
                  <dt className="w-32 shrink-0 text-sm text-muted">{r.k}</dt>
                  <dd><span className="font-display text-xl font-bold text-ink">{r.v}</span><span className="block text-sm text-muted">{r.note}</span></dd>
                </div>
              ))}
            </dl>
          </Reveal>
          <Reveal delay={120}><CoinCalculator rules={coin} presets={content.presets} /></Reveal>
        </div>
      </section>

      {/* Kasgot */}
      <section aria-labelledby="kasgot-judul" className="relative overflow-hidden bg-soil py-20 text-paper sm:py-28">
        <svg viewBox="0 0 400 400" className="pointer-events-none absolute -right-24 top-1/2 hidden h-[34rem] w-[34rem] -translate-y-1/2 lg:block" aria-hidden="true">
          <path d="M70 70 Q200 20 330 70 L360 350 Q200 395 40 350 Z" fill="#7a5532" />
          <path d="M80 72 Q200 115 320 72" fill="none" stroke="#3b2814" strokeWidth="5" />
          <path d="M70 70 Q200 20 330 70" fill="none" stroke="#3b2814" strokeWidth="5" />
          <rect x="135" y="180" width="130" height="92" rx="8" fill="var(--color-paper)" />
          <text x="200" y="215" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="700" fontSize="22" fill="#3b2814">KASGOT</text>
          <text x="200" y="243" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="13" fill="#5c3f24">B-1129 · 25 kg</text>
          <path d="M150 256h100" stroke="#5c3f24" strokeWidth="2" strokeDasharray="4 4" />
        </svg>
        <div className="container-page relative">
          <Reveal className="max-w-xl">
            <H2 id="kasgot-judul" className="text-paper">Untuk petani: pupuk yang bisa ditelusuri.</H2>
            <p className="mt-6 text-lg leading-relaxed text-paper/80">
              Kasgot adalah sisa olahan maggot yang dipakai sebagai pupuk organik dan pembenah tanah. Setiap karung membawa kode batch, jadi Anda tahu kapan diolah dan dari dapur mana bahannya. Takaran pemakaian sebaiknya mengikuti saran penyuluh untuk tanaman dan lahan Anda.
            </p>
            <dl className="mt-10 grid grid-cols-2 gap-x-8 gap-y-6 border-t border-paper/15 pt-8 text-sm">
              {[['Kemasan', 'Karung, ditimbang saat dikemas'], ['Stok', 'Terlihat sebelum memesan'], ['Ongkir', 'Dikonfirmasi lebih dulu'], ['Asal-usul', 'Kode batch di tiap karung']].map(([k, v]) => (
                <div key={k}><dt className="text-paper/60">{k}</dt><dd className="mt-1 font-medium">{v}</dd></div>
              ))}
            </dl>
            {products.length > 0 && (
              <div className="mt-10">
                <p className="text-sm text-paper/60">Harga saat ini</p>
                <ul className="mt-3 divide-y divide-paper/15 border-y border-paper/15">
                  {products.map((p) => (
                    <li key={p.id} className="flex items-baseline justify-between gap-6 py-3.5">
                      <span><span className="font-semibold">{p.name}</span> <span className="text-paper/60">· {String(p.packKg).replace('.', ',')} kg</span>
                        {p.description && <span className="block text-sm text-paper/60">{p.description}</span>}</span>
                      <span className="font-display text-xl font-bold whitespace-nowrap">{rupiah(p.priceRp)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <Link to="/daftar?peran=petani" className="group mt-10 inline-flex items-center gap-2 rounded-full bg-paper px-6 py-3.5 font-semibold text-soil hover:bg-sand">
              Pesan kasgot <Arrow className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* Tanya jawab */}
      <section id="tanya" aria-labelledby="tanya-judul" className="scroll-mt-16 py-20 sm:py-28">
        <div className="container-page grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <H2 id="tanya-judul">Sebelum Anda mendaftar.</H2>
            <p className="mt-5 text-muted">Pertanyaan lain? Tulis di kolom catatan formulir daftar, kami jawab lewat WhatsApp.</p>
          </div>
          <div className="divide-y divide-line border-y border-line">
            {content.faq.map((f) => (
              <details key={f.q} className="group py-6">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-6 font-display text-xl font-bold text-ink [&::-webkit-details-marker]:hidden">
                  <span className="transition-colors group-hover:text-moss">{f.q}</span>
                  <svg viewBox="0 0 16 16" className="mt-1.5 h-4 w-4 shrink-0 text-muted transition-transform duration-300 group-open:rotate-180" aria-hidden="true"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </summary>
                <p className="mt-3 max-w-2xl text-lg leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Penutup */}
      <section aria-labelledby="mulai-judul" className="pb-24">
        <div className="container-page">
          <Reveal>
            <H2 id="mulai-judul" className="max-w-3xl text-5xl sm:text-7xl">Satu ember untuk mulai.</H2>
          </Reveal>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {[
              { to: '/daftar?peran=dapur', t: 'Saya punya dapur', d: 'Survei lokasi, pasang wadah, jemput pertama.', dark: true },
              { to: '/daftar?peran=petani', t: 'Saya petani', d: 'Daftar untuk stok kasgot dan jadwal kirim.' },
              { to: '/daftar?peran=driver', t: 'Saya ingin jadi driver', d: 'Rute dekat rumah, upah per kilogram.' },
            ].map((c, n) => (
              <Reveal key={c.t} delay={n * 90}>
                <Link to={c.to} className={`group flex h-full flex-col justify-between gap-10 rounded-[1.75rem] p-7 transition duration-300 hover:-translate-y-1 ${c.dark ? 'bg-forest text-paper shadow-[0_30px_60px_-30px_rgb(23_38_29/0.8)]' : 'border border-line bg-white/60 text-ink hover:border-forest hover:shadow-[0_24px_50px_-30px_rgb(23_38_29/0.5)]'}`}>
                  <div>
                    <p className="font-display text-2xl font-bold">{c.t}</p>
                    <p className={`mt-2 ${c.dark ? 'text-paper/75' : 'text-muted'}`}>{c.d}</p>
                  </div>
                  <span className={`grid h-11 w-11 place-items-center rounded-full transition-transform group-hover:translate-x-1 ${c.dark ? 'bg-paper text-forest' : 'bg-forest text-paper'}`}><Arrow /></span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
