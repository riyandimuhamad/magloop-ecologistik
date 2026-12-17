import { useRef } from 'react';
import Phone from './phone/Phone';
import { ScreenHome } from './phone/Screens';

/** Ponsel dengan kartu bukti dan notifikasi yang melayang; bergeser halus mengikuti kursor. */
export default function HeroVisual() {
  const ref = useRef(null);

  const onMove = (e) => {
    const el = ref.current;
    if (!el || e.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    el.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  };
  const onLeave = () => {
    ref.current?.style.setProperty('--mx', '0');
    ref.current?.style.setProperty('--my', '0');
  };

  const layer = (depth) => ({
    transform: `translate3d(calc(var(--mx, 0) * ${depth}px), calc(var(--my, 0) * ${depth}px), 0)`,
    transition: 'transform 0.4s cubic-bezier(0.2, 0.7, 0.2, 1)',
  });

  return (
    <div ref={ref} onPointerMove={onMove} onPointerLeave={onLeave} className="relative mx-auto flex h-[620px] w-full max-w-[34rem] items-center justify-center" aria-hidden="true">
      {/* lingkar siklus di belakang */}
      <div className="absolute inset-0 grid place-items-center" style={layer(-14)}>
        <svg viewBox="0 0 500 500" className="h-[520px] w-[520px] max-w-none">
          <circle cx="250" cy="250" r="236" fill="var(--color-sand)" />
          <circle cx="250" cy="250" r="200" fill="none" stroke="var(--color-line)" strokeWidth="1.5" strokeDasharray="3 9" />
          <g className="origin-center motion-safe:animate-[spin_40s_linear_infinite]" style={{ transformOrigin: '250px 250px' }}>
            <circle cx="250" cy="50" r="7" fill="var(--color-ochre)" />
            <circle cx="423" cy="350" r="5" fill="var(--color-leaf)" />
            <circle cx="77" cy="350" r="5" fill="var(--color-soil)" />
          </g>
        </svg>
      </div>

      <div className="relative" style={layer(10)}>
        <Phone className="-rotate-[4deg]" label="Contoh beranda aplikasi dapur mitra">
          <ScreenHome />
        </Phone>
      </div>

      {/* notifikasi */}
      <div className="absolute right-0 top-16 w-60 sm:-right-4" style={layer(26)}>
        <div className="flex gap-3 rounded-2xl border border-white/60 bg-white/90 p-3 shadow-[0_18px_40px_-18px_rgb(23_38_29/0.45)] backdrop-blur motion-safe:animate-[toast-in_7s_ease-in-out_infinite]">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-forest">
            <svg viewBox="0 0 20 20" className="h-5 w-5"><path d="M4 4h4v4H4zM12 4h4v4h-4zM4 12h4v4H4zM12 12h2v2h-2zM15 15h1v1h-1z" fill="var(--color-paper)" /></svg>
          </span>
          <div className="min-w-0 text-[12px] leading-snug">
            <p className="font-semibold text-ink">Driver sudah di lokasi</p>
            <p className="text-muted">QR dipindai 15.04 · siap ditimbang</p>
          </div>
        </div>
      </div>

      {/* potongan bukti setoran */}
      <div className="absolute bottom-14 left-0 w-56 sm:-left-6" style={layer(32)}>
        <div className="rotate-[3deg] rounded-2xl bg-white p-4 shadow-[0_24px_50px_-20px_rgb(23_38_29/0.5)] motion-safe:animate-[float_6s_ease-in-out_infinite]">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[10.5px] text-muted">MG-1216-0042</p>
            <span className="rounded-full bg-[#E1ECDB] px-2 py-0.5 text-[10px] font-semibold text-moss">Dikonfirmasi</span>
          </div>
          <p className="mt-2 font-display text-[34px] font-bold leading-none tracking-tight text-forest">18,6 <span className="text-base text-muted">kg</span></p>
          <div className="mt-3 flex items-center justify-between border-t border-dashed border-line pt-2.5 text-[11.5px]">
            <span className="text-muted">GreenCoin</span>
            <span className="font-display font-bold text-ink">+186</span>
          </div>
        </div>
      </div>
    </div>
  );
}
