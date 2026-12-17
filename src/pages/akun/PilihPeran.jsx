import { PERAN } from './peran';

export default function PilihPeran({ peran, onChange }) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-ink">Saya mendaftar sebagai</legend>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {Object.entries(PERAN).map(([id, p]) => (
          <label key={id} className={`cursor-pointer rounded-2xl border p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-moss has-[:focus-visible]:ring-offset-2 ${peran === id ? 'border-forest bg-forest text-paper' : 'border-line bg-paper text-ink hover:border-forest'}`}>
            <input type="radio" name="peran" value={id} checked={peran === id} onChange={() => onChange(id)} className="sr-only" />
            <span className="block font-semibold">{p.label}</span>
            <span className={`mt-1 block text-xs ${peran === id ? 'text-paper/75' : 'text-muted'}`}>{p.hint}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
