import { useEffect, useId, useRef, useState } from 'react';
import { PRESETS } from '../content';
import { DEFAULT_COIN_RULES } from '../lib/coinRules';

const WEEKS_PER_MONTH = 4.33;
const nf = new Intl.NumberFormat('id-ID');

/** Angka yang bergulir halus ke nilai baru. */
function useCountUp(value, ms = 450) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      from.current = value;
      const id = requestAnimationFrame(() => setShown(value));
      return () => cancelAnimationFrame(id);
    }
    const start = performance.now();
    const a = from.current;
    let raf;
    const tick = (t) => {
      const p = Math.min(1, (t - start) / ms);
      const v = Math.round(a + (value - a) * (1 - (1 - p) ** 3));
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      from.current = value;
    };
  }, [value, ms]);
  return shown;
}

function Slider({ label, suffix, value, onChange, min, max, step }) {
  const id = useId();
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <label htmlFor={id} className="flex items-baseline justify-between text-sm text-paper/75">
        <span>{label}</span>
        <span className="font-display text-xl font-bold text-paper">{value} <span className="text-sm font-normal text-paper/65">{suffix}</span></span>
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))}
        className="range mt-3 w-full" style={{ '--fill': `${fill}%` }} />
    </div>
  );
}

/** Perkiraan GreenCoin per bulan, dengan contoh profil dapur. */
export default function CoinCalculator({ rules = DEFAULT_COIN_RULES }) {
  const [kg, setKg] = useState(30);
  const [perWeek, setPerWeek] = useState(6);
  const monthKg = Math.round(kg * perWeek * WEEKS_PER_MONTH);
  const gc = monthKg * rules.dapurGcPerKg;
  const shownKg = useCountUp(monthKg);
  const shownRp = useCountUp(gc * rules.rpPerGc);
  const activePreset = PRESETS.find((p) => p.kg === kg && p.perWeek === perWeek)?.label;

  return (
    <div className="relative overflow-hidden rounded-[2rem] bg-forest p-6 text-paper shadow-[0_40px_80px_-40px_rgb(23_38_29/0.7)] sm:p-9">
      <svg viewBox="0 0 200 200" className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 text-paper/[0.06]" aria-hidden="true">
        <circle cx="100" cy="100" r="80" fill="none" stroke="currentColor" strokeWidth="26" />
      </svg>

      <div className="relative flex flex-wrap gap-2" role="group" aria-label="Contoh profil dapur">
        {PRESETS.map((p) => (
          <button key={p.label} type="button" onClick={() => { setKg(p.kg); setPerWeek(p.perWeek); }} aria-pressed={activePreset === p.label}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${activePreset === p.label ? 'bg-ochre text-ink' : 'bg-paper/10 text-paper hover:bg-paper/20'}`}>
            {p.label}
          </button>
        ))}
      </div>

      <div className="relative mt-8 space-y-7">
        <Slider label="Sisa makanan per jemput" suffix="kg" value={kg} onChange={setKg} min={5} max={200} step={5} />
        <Slider label="Jemput per minggu" suffix="kali" value={perWeek} onChange={setPerWeek} min={1} max={7} step={1} />
      </div>

      <div className="relative mt-9 border-t border-paper/15 pt-7" aria-live="polite">
        <p className="text-sm text-paper/70">Setiap bulan, kira-kira</p>
        <p className="mt-1 font-display text-5xl font-bold tracking-tight sm:text-6xl">Rp{nf.format(shownRp)}</p>
        <p className="mt-2 text-paper/80">
          dari <span className="font-semibold text-paper">{nf.format(shownKg)} kg</span> sisa makanan, atau <span className="font-semibold text-paper">{nf.format(gc)} GC</span>.
        </p>
      </div>
      <p className="relative mt-6 text-xs leading-relaxed text-paper/60">Perkiraan. Hanya setoran bernilai A atau B yang sudah Anda konfirmasi yang dihitung.</p>
    </div>
  );
}
