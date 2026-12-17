import { useEffect, useState } from 'react';
import { LOOP } from '../content';

const C = 220;
const R = 138;
const NODE = 30;

const point = (deg, r = R) => {
  const a = (deg * Math.PI) / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
};

// Sudut tiap titik, mulai dari atas, searah jarum jam.
const angles = LOOP.map((_, i) => -90 + (360 / LOOP.length) * i);

function useReducedMotion() {
  const [reduce, setReduce] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduce(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return reduce;
}

/** Diagram siklus lima titik: dapur → jemput → rumah maggot → kasgot → lahan → kembali. */
export default function LoopDiagram() {
  const reduce = useReducedMotion();
  const gap = 15; // derajat kosong di sekitar tiap titik

  const arcs = angles.map((a, i) => {
    const b = angles[(i + 1) % angles.length] + (i === angles.length - 1 ? 360 : 0);
    const [x1, y1] = point(a + gap);
    const [x2, y2] = point(b - gap);
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${R} ${R} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  });

  return (
    <figure className="relative mx-auto w-full max-w-[36rem]">
      <svg viewBox="-95 -6 630 446" className="h-auto w-full max-sm:-mx-[4%] max-sm:w-[108%]" role="img" aria-labelledby="loop-title loop-desc">
        <title id="loop-title">Siklus Magloop</title>
        <desc id="loop-desc">{LOOP.map((s) => `${s.label}: ${s.note}`).join('. ')}. Lalu kembali ke dapur.</desc>
        <defs>
          <marker id="panah" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M1 1 L8 5 L1 9" fill="none" stroke="var(--color-moss)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </marker>
          <path id="lintasan" d={`M ${C} ${C - R} A ${R} ${R} 0 1 1 ${C - 0.01} ${C - R}`} />
        </defs>

        {/* lingkar tipis sebagai alas */}
        <circle cx={C} cy={C} r={R} fill="none" stroke="var(--color-line)" strokeWidth="1" strokeDasharray="2 6" />
        {arcs.map((d, i) => (
          <path key={i} d={d} fill="none" stroke="var(--color-moss)" strokeWidth="2" markerEnd="url(#panah)" />
        ))}

        {!reduce && (
          <circle r="5" fill="var(--color-ochre)">
            <animateMotion dur="14s" repeatCount="indefinite" rotate="auto">
              <mpath href="#lintasan" />
            </animateMotion>
          </circle>
        )}

        {/* pusat */}
        <circle cx={C} cy={C} r="70" fill="var(--color-sand)" />
        <text x={C} y={C - 8} textAnchor="middle" className="fill-forest font-display" fontSize="30" fontWeight="700">1 kg</text>
        <text x={C} y={C + 16} textAnchor="middle" className="fill-muted" fontSize="13">ditimbang, dicatat,</text>
        <text x={C} y={C + 33} textAnchor="middle" className="fill-muted" fontSize="13">dilacak sampai lahan</text>

        {LOOP.map((s, i) => {
          const a = angles[i];
          const [x, y] = point(a);
          const [lx, ly] = point(a, R + NODE + 14);
          const cos = Math.cos((a * Math.PI) / 180);
          const anchor = Math.abs(cos) < 0.2 ? 'middle' : cos > 0 ? 'start' : 'end';
          const top = a === -90;
          const accent = s.key === 'maggot';
          return (
            <g key={s.key}>
              <circle cx={x} cy={y} r={NODE} fill={accent ? 'var(--color-ochre)' : 'var(--color-paper)'} stroke="var(--color-forest)" strokeWidth="2" />
              <text x={x} y={y + 6} textAnchor="middle" className="fill-forest font-display" fontSize="18" fontWeight="700">{i + 1}</text>
              <text x={lx} y={top ? ly - 12 : ly - 2} textAnchor={anchor} className="fill-ink font-display max-sm:hidden" fontSize="16" fontWeight="700">{s.label}</text>
              <text x={lx} y={top ? ly + 5 : ly + 15} textAnchor={anchor} className="fill-muted max-sm:hidden" fontSize="12.5">{s.note}</text>
            </g>
          );
        })}
      </svg>
      {/* Di layar kecil label di dalam gambar terlalu kecil; tampilkan sebagai daftar. */}
      <ol className="mt-2 grid grid-cols-1 gap-2 text-sm sm:hidden" aria-hidden="true">
        {LOOP.map((s, i) => (
          <li key={s.key} className="flex items-baseline gap-3 border-b border-line pb-2">
            <span className="font-display font-bold text-leaf">{i + 1}</span>
            <span className="font-semibold text-ink">{s.label}</span>
            <span className="ml-auto text-muted">{s.note}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}
