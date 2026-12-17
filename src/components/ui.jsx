// Komponen formulir & tampilan bersama untuk area aplikasi.
import { useId } from 'react';

export const inputCls = 'mt-1.5 block w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-ink placeholder:text-muted/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15 disabled:bg-sand/40 disabled:text-muted aria-[invalid=true]:border-[#B5452B]';

export function Field({ label, hint, error, optional, children, className = '' }) {
  const id = useId();
  const child = typeof children === 'function' ? children({ id, 'aria-describedby': hint || error ? `${id}-info` : undefined, 'aria-invalid': error ? true : undefined }) : children;
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        {label} {optional && <span className="font-normal text-muted">(opsional)</span>}
      </label>
      {child}
      {(hint || error) && <p id={`${id}-info`} className={`mt-1.5 text-xs ${error ? 'text-[#9A3412]' : 'text-muted'}`}>{error || hint}</p>}
    </div>
  );
}

export function Input(props) { return <input {...props} className={`${inputCls} ${props.className || ''}`} />; }
export function Textarea(props) { return <textarea rows={3} {...props} className={`${inputCls} ${props.className || ''}`} />; }
export function Select({ children, ...props }) { return <select {...props} className={`${inputCls} pr-8 ${props.className || ''}`}>{children}</select>; }

const BTN = {
  primary: 'bg-forest text-paper hover:bg-moss',
  secondary: 'border border-line bg-white text-ink hover:border-forest',
  ghost: 'text-forest hover:bg-sand',
  danger: 'border border-[#E8C4B8] bg-white text-[#9A3412] hover:bg-[#FBEEE9]',
};
export function Button({ variant = 'primary', size = 'md', busy, children, className = '', ...props }) {
  const sz = size === 'sm' ? 'px-3.5 py-1.5 text-sm' : 'px-5 py-2.5';
  return (
    <button type="button" {...props} disabled={busy || props.disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${sz} ${BTN[variant]} ${className}`}>
      {busy && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Notice({ tone = 'info', children, className = '' }) {
  const t = { info: 'bg-sand/70 text-ink', ok: 'bg-[#E4EEDC] text-[#24461F]', error: 'bg-[#FBEEE9] text-[#7A2E17]', warn: 'bg-[#FBF1D9] text-[#6B4A0E]' }[tone];
  return <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl px-4 py-3 text-sm leading-relaxed ${t} ${className}`}>{children}</div>;
}

const STATUS_TONE = {
  menunggu: 'bg-[#FBF1D9] text-[#6B4A0E]', aktif: 'bg-[#E4EEDC] text-[#24461F]', ditolak: 'bg-[#FBEEE9] text-[#7A2E17]', nonaktif: 'bg-sand text-muted',
  berlaku: 'bg-[#E4EEDC] text-[#24461F]', terjadwal: 'bg-[#E3ECF4] text-[#1F3C5A]', lampau: 'bg-sand text-muted', bawaan: 'bg-sand text-muted', diubah: 'bg-[#E3ECF4] text-[#1F3C5A]',
};
export function Badge({ tone, children }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_TONE[tone] || 'bg-sand text-ink'}`}>{children}</span>;
}

export function PageHeader({ title, lead, actions }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">{title}</h1>
        {lead && <p className="mt-2 max-w-2xl text-muted">{lead}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ children, className = '', as: Tag = 'div', ...props }) {
  // Latar bawaan hanya bila className tidak memberi latar sendiri (Tailwind tidak menjamin urutan kelas yang bentrok).
  const base = /(^|\s)bg-/.test(className) ? 'border-transparent' : 'border-line bg-white/80';
  return <Tag {...props} className={`rounded-2xl border p-5 sm:p-6 ${base} ${className}`}>{children}</Tag>;
}

export function Empty({ title, children }) {
  return (
    <div className="rounded-2xl border border-dashed border-line px-6 py-12 text-center">
      <p className="font-display text-lg font-bold text-ink">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Spinner({ label = 'Memuat…' }) {
  return (
    <div className="flex items-center gap-3 py-10 text-sm text-muted" role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-forest border-r-transparent" aria-hidden="true" />{label}
    </div>
  );
}

