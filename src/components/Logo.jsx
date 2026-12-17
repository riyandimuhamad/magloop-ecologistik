/** Tanda Magloop: lingkaran yang hampir tertutup, panah kembali ke awal, titik kasgot di tengah. */
export function LogoMark({ className = 'h-8 w-8' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="var(--color-forest)" />
      <path d="M16 7a9 9 0 1 1-8.5 6" fill="none" stroke="var(--color-paper)" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M5.2 9.6l2.4 3.6 3.9-1.8" fill="none" stroke="var(--color-paper)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="16" cy="16" r="2.6" fill="var(--color-ochre)" />
    </svg>
  );
}

export default function Logo({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark />
      <span className="font-display text-xl font-bold tracking-tight text-forest">magloop</span>
    </span>
  );
}
