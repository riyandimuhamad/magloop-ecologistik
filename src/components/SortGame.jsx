import { useState } from 'react';
import { SORT_ITEMS } from '../content';

/** Permainan singkat: masuk ember atau dipisah? Mengajarkan standar sampah tanpa daftar panjang. */
export default function SortGame() {
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState([]); // { item, pick, right }
  const [last, setLast] = useState(null);

  const done = i >= SORT_ITEMS.length;
  const item = SORT_ITEMS[i];
  const score = answers.filter((a) => a.right).length;

  const pick = (ember) => {
    if (last) return;
    const right = item.ember === ember;
    setLast({ right, ember });
    setAnswers((a) => [...a, { item, right }]);
  };
  const next = () => {
    setLast(null);
    setI((n) => n + 1);
  };
  const reset = () => {
    setI(0);
    setAnswers([]);
    setLast(null);
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-start">
      <div className="relative min-h-[23rem] rounded-[2rem] bg-forest p-6 text-paper sm:p-10">
        {/* kemajuan */}
        <div className="flex gap-1.5" aria-hidden="true">
          {SORT_ITEMS.map((s, n) => (
            <span key={s.name} className={`h-1.5 flex-1 rounded-full ${n < answers.length ? (answers[n].right ? 'bg-ochre' : 'bg-[#C9694A]') : n === i ? 'bg-paper/60' : 'bg-paper/15'}`} />
          ))}
        </div>

        {done ? (
          <div className="mt-10" role="status">
            <p className="font-display text-6xl font-bold">{score}<span className="text-paper/50">/{SORT_ITEMS.length}</span></p>
            <p className="mt-3 max-w-sm text-lg text-paper/85">
              {score === SORT_ITEMS.length ? 'Sempurna. Dapur Anda siap memilah.' : score >= 6 ? 'Hampir semua benar. Stiker di tutup wadah akan mengingatkan sisanya.' : 'Tidak apa-apa, inilah gunanya pelatihan singkat saat survei lokasi.'}
            </p>
            <button type="button" onClick={reset} className="mt-8 rounded-full bg-paper px-5 py-3 font-semibold text-forest hover:bg-sand">Ulangi</button>
          </div>
        ) : (
          <div className="mt-8">
            <p className="text-sm text-paper/70">Benda {i + 1} dari {SORT_ITEMS.length}</p>
            <div key={item.name} className={`mt-3 motion-safe:animate-[pop_.35s_ease-out] ${last && !last.right ? 'motion-safe:animate-[shake_.35s]' : ''}`}>
              <p className="font-display text-4xl font-bold leading-tight sm:text-5xl">{item.name}</p>
            </div>

            {last ? (
              <div className="mt-6" role="status">
                <p className={`font-display text-xl font-bold ${last.right ? 'text-ochre' : 'text-[#F0A58A]'}`}>
                  {last.right ? 'Betul.' : 'Kurang tepat.'} {item.ember ? 'Masuk ember.' : 'Dipisah.'}
                </p>
                <p className="mt-2 max-w-md text-paper/85">{item.why}</p>
                <button type="button" onClick={next} autoFocus className="mt-6 rounded-full bg-paper px-5 py-3 font-semibold text-forest hover:bg-sand">
                  {i + 1 < SORT_ITEMS.length ? 'Berikutnya' : 'Lihat hasil'}
                </button>
              </div>
            ) : (
              <div className="mt-8 grid grid-cols-2 gap-3">
                <button type="button" onClick={() => pick(true)} className="group rounded-2xl border-2 border-paper/25 p-4 text-left transition hover:-translate-y-0.5 hover:border-ochre hover:bg-paper/5 active:translate-y-0">
                  <svg viewBox="0 0 40 40" className="h-9 w-9 text-ochre" aria-hidden="true"><path d="M8 14h24l-2.5 20a3 3 0 0 1-3 2.6H13.5a3 3 0 0 1-3-2.6z" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" /><path d="M5 14h30M15 9h10" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>
                  <span className="mt-3 block font-display text-lg font-bold">Masuk ember</span>
                  <span className="text-sm text-paper/65">Untuk maggot</span>
                </button>
                <button type="button" onClick={() => pick(false)} className="group rounded-2xl border-2 border-paper/25 p-4 text-left transition hover:-translate-y-0.5 hover:border-[#F0A58A] hover:bg-paper/5 active:translate-y-0">
                  <svg viewBox="0 0 40 40" className="h-9 w-9 text-[#F0A58A]" aria-hidden="true"><circle cx="20" cy="20" r="14" fill="none" stroke="currentColor" strokeWidth="2.5" /><path d="M10 30L30 10" stroke="currentColor" strokeWidth="2.5" /></svg>
                  <span className="mt-3 block font-display text-lg font-bold">Pisahkan</span>
                  <span className="text-sm text-paper/65">Bukan untuk maggot</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* catatan yang terkumpul */}
      <div>
        <p className="text-sm font-semibold text-ink">Catatan Anda</p>
        {answers.length === 0 ? (
          <p className="mt-3 text-muted">Jawaban dan alasannya akan terkumpul di sini, jadi daftar ini bisa langsung Anda pakai di dapur.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {answers.map((a) => (
              <li key={a.item.name} className="flex items-start justify-between gap-4 py-3">
                <span className="text-ink">{a.item.name}</span>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${a.item.ember ? 'bg-[#E1ECDB] text-moss' : 'bg-[#F3E0D6] text-[#7A2E17]'}`}>{a.item.ember ? 'Ember' : 'Pisah'}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
