import { useId, useState } from 'react';

const GC_PER_KG = 10;
const RP_PER_GC = 100;
const WEEKS_PER_MONTH = 4.33;

const nf = new Intl.NumberFormat('id-ID');

function Field({ label, suffix, value, onChange, min, max, step }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="flex items-baseline justify-between text-sm text-paper/80">
        <span>{label}</span>
        <span className="font-display text-lg font-bold text-paper">{value} <span className="text-sm font-normal text-paper/70">{suffix}</span></span>
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full accent-[var(--color-ochre)]" />
    </div>
  );
}

/** Perkiraan GreenCoin per bulan untuk dapur. */
export default function CoinCalculator() {
  const [kg, setKg] = useState(20);
  const [perWeek, setPerWeek] = useState(5);
  const monthKg = Math.round(kg * perWeek * WEEKS_PER_MONTH);
  const gc = monthKg * GC_PER_KG;

  return (
    <div className="rounded-3xl bg-forest p-6 text-paper sm:p-8">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-ochre">Hitung kasar</p>
      <div className="mt-5 space-y-6">
        <Field label="Sisa makanan per jemput" suffix="kg" value={kg} onChange={setKg} min={5} max={150} step={5} />
        <Field label="Jemput per minggu" suffix="kali" value={perWeek} onChange={setPerWeek} min={1} max={7} step={1} />
      </div>
      <dl className="mt-8 grid grid-cols-3 gap-3 border-t border-paper/20 pt-6" aria-live="polite">
        <div>
          <dt className="text-xs text-paper/70">Per bulan</dt>
          <dd className="font-display text-2xl font-bold">{nf.format(monthKg)} kg</dd>
        </div>
        <div>
          <dt className="text-xs text-paper/70">GreenCoin</dt>
          <dd className="font-display text-2xl font-bold">{nf.format(gc)}</dd>
        </div>
        <div>
          <dt className="text-xs text-paper/70">Setara</dt>
          <dd className="font-display text-2xl font-bold">Rp{nf.format(gc * RP_PER_GC)}</dd>
        </div>
      </dl>
      <p className="mt-5 text-xs leading-relaxed text-paper/70">
        Perkiraan. Hanya setoran bernilai A atau B yang sudah Anda konfirmasi yang dihitung.
      </p>
    </div>
  );
}
