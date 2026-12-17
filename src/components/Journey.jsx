import { useEffect, useRef, useState } from 'react';
import Phone from './phone/Phone';
import { ScreenJadwal, ScreenKasgot, ScreenMaggot, ScreenScan, ScreenTimbang } from './phone/Screens';
import { JOURNEY } from '../content';

const SCREENS = { jadwal: ScreenJadwal, scan: ScreenScan, timbang: ScreenTimbang, maggot: ScreenMaggot, kasgot: ScreenKasgot };

/**
 * Perjalanan satu ember. Di layar lebar ponsel menempel di kanan dan layarnya berganti
 * mengikuti langkah yang sedang dibaca. Di ponsel, tiap langkah membawa layarnya sendiri.
 */
export default function Journey() {
  const [active, setActive] = useState(0);
  const refs = useRef([]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number(e.target.dataset.i));
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div className="relative grid gap-10 lg:grid-cols-[1fr_auto] lg:gap-20">
      <ol className="relative">
        {/* rel kemajuan */}
        <span className="absolute bottom-6 left-[19px] top-6 hidden w-px bg-line lg:block" aria-hidden="true" />
        <span className="absolute left-[19px] top-6 hidden w-px bg-forest transition-[height] duration-500 lg:block" style={{ height: `calc(${(active / (JOURNEY.length - 1)) * 100}% - 3rem)` }} aria-hidden="true" />

        {JOURNEY.map((s, i) => {
          const Screen = SCREENS[s.screen];
          const on = active === i;
          return (
            <li key={s.screen} ref={(el) => { refs.current[i] = el; }} data-i={i} className="relative flex gap-6 py-10 lg:min-h-[78vh] lg:items-center lg:py-0">
              <span className={`relative z-10 hidden h-10 w-10 shrink-0 place-items-center rounded-full border-2 font-display text-sm font-bold transition-colors duration-300 lg:grid ${on ? 'border-forest bg-forest text-paper' : 'border-line bg-paper text-muted'}`}>{i + 1}</span>
              <div className={`max-w-md transition-opacity duration-500 lg:opacity-40 ${on ? 'lg:opacity-100' : ''}`}>
                <p className="font-mono text-xs text-leaf">{s.where}</p>
                <h3 className="mt-2 font-display text-3xl font-bold leading-tight tracking-tight text-ink sm:text-4xl">{s.title}</h3>
                <p className="mt-4 text-lg leading-relaxed text-muted">{s.body}</p>
                {s.detail && (
                  <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-5 text-sm">
                    {s.detail.map(([k, v]) => (
                      <div key={k}><dt className="text-muted">{k}</dt><dd className="mt-0.5 font-semibold text-ink">{v}</dd></div>
                    ))}
                  </dl>
                )}
                {/* ponsel kecil untuk layar sempit */}
                <div className="mt-8 flex justify-center lg:hidden">
                  <div className="origin-top scale-[0.82] -mb-[110px]">
                    <Phone label={`Contoh layar: ${s.title}`}><Screen /></Phone>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="hidden lg:block">
        <div className="sticky top-[calc(50vh-302px)]">
          <Phone label={`Contoh layar: ${JOURNEY[active].title}`}>
            <div className="relative h-full">
              {JOURNEY.map((s, i) => {
                const Screen = SCREENS[s.screen];
                return (
                  <div key={s.screen} className={`absolute inset-0 transition-all duration-500 ${active === i ? 'translate-y-0 opacity-100' : i < active ? '-translate-y-6 opacity-0' : 'translate-y-6 opacity-0'}`}>
                    <Screen interactive={s.screen === 'timbang'} />
                  </div>
                );
              })}
            </div>
          </Phone>
          <p className="mt-5 text-center text-xs text-muted">Contoh tampilan aplikasi · data fiktif</p>
        </div>
      </div>
    </div>
  );
}
