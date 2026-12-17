/** Contoh bukti setoran seperti yang dilihat dapur di aplikasi. Data fiktif. */
const ROWS = [
  ['Lokasi', 'Dapur Contoh, Jl. Melati 12'],
  ['Driver', 'Andi (contoh)'],
  ['Dipindai', 'Sel, 16 Des · 15.07'],
  ['Kualitas', 'A · bersih'],
];

export default function Receipt() {
  return (
    <figure className="relative mx-auto w-full max-w-sm">
      <div className="rounded-2xl border border-line bg-white p-5 shadow-[0_1px_0_var(--color-line),0_24px_48px_-24px_rgb(23_38_29/0.35)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Bukti setoran</p>
            <p className="mt-1 font-mono text-sm text-ink">MG-1216-0042</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E4EEDF] px-2.5 py-1 text-xs font-semibold text-moss">
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true"><path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            Dikonfirmasi
          </span>
        </div>

        <div className="mt-5 flex items-end justify-between border-y border-dashed border-line py-5">
          <div>
            <p className="text-xs text-muted">Berat bersih</p>
            <p className="font-display text-5xl font-bold tracking-tight text-forest">18,6<span className="ml-1 text-2xl font-semibold text-muted">kg</span></p>
          </div>
          {/* foto timbangan (ilustrasi) */}
          <div className="grid h-16 w-20 place-items-center rounded-lg bg-sand" aria-label="Foto timbangan">
            <svg viewBox="0 0 48 36" className="h-9 w-12" aria-hidden="true">
              <rect x="4" y="8" width="40" height="24" rx="4" fill="none" stroke="var(--color-soil)" strokeWidth="2" />
              <rect x="12" y="13" width="24" height="9" rx="2" fill="var(--color-forest)" />
              <text x="24" y="20.5" textAnchor="middle" fontSize="7" fill="var(--color-ochre)" fontFamily="monospace">18.6</text>
              <path d="M10 8V5h28v3" fill="none" stroke="var(--color-soil)" strokeWidth="2" />
            </svg>
          </div>
        </div>

        <dl className="mt-4 space-y-2 text-sm">
          {ROWS.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <dt className="text-muted">{k}</dt>
              <dd className="text-right text-ink">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-5 flex items-center justify-between rounded-xl bg-forest px-4 py-3 text-paper">
          <span className="text-sm">GreenCoin masuk</span>
          <span className="font-display text-xl font-bold">+186 GC</span>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-xs text-muted">Contoh tampilan aplikasi. Nama dan angka fiktif.</figcaption>
    </figure>
  );
}
