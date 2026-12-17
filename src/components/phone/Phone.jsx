/** Bingkai ponsel dengan bayangan berlapis. Isi layar dikirim sebagai children. */
export default function Phone({ children, className = '', label }) {
  return (
    <div
      className={`relative w-[288px] shrink-0 rounded-[46px] bg-[#101a14] p-[10px] shadow-[0_2px_0_1px_#2a3a30_inset,0_50px_80px_-30px_rgb(23_38_29/0.55),0_30px_40px_-30px_rgb(23_38_29/0.45)] ${className}`}
      role="img"
      aria-label={label}
    >
      <div className="relative h-[584px] overflow-hidden rounded-[37px] bg-paper">
        {/* status bar */}
        <div className="flex h-9 items-center justify-between px-6 pt-1 font-mono text-[11px] font-semibold text-ink" aria-hidden="true">
          <span>15.04</span>
          <span className="absolute left-1/2 top-2 h-[22px] w-[84px] -translate-x-1/2 rounded-full bg-[#101a14]" />
          <span className="flex items-center gap-1">
            <svg viewBox="0 0 18 12" className="h-2.5 w-4"><path d="M1 11h2V8H1zm4 0h2V6H5zm4 0h2V4H9zm4 0h2V1h-2z" fill="currentColor" /></svg>
            <svg viewBox="0 0 24 12" className="h-2.5 w-5"><rect x=".5" y=".5" width="20" height="11" rx="3" fill="none" stroke="currentColor" /><rect x="2.5" y="2.5" width="13" height="7" rx="1.5" fill="currentColor" /><rect x="21.5" y="4" width="2" height="4" rx="1" fill="currentColor" /></svg>
          </span>
        </div>
        <div aria-hidden="true" className="h-[calc(100%-2.25rem)]">{children}</div>
        <span className="absolute bottom-2 left-1/2 h-1 w-28 -translate-x-1/2 rounded-full bg-ink/80" aria-hidden="true" />
      </div>
    </div>
  );
}
