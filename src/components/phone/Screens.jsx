import { useState } from 'react';

// Layar-layar contoh aplikasi Magloop. Semua nama dan angka fiktif.

function Bar({ title, sub, back = false }) {
  return (
    <div className="flex items-center gap-3 px-5 pb-3 pt-2">
      {back && <span className="grid h-8 w-8 place-items-center rounded-full bg-sand text-ink"><svg viewBox="0 0 16 16" className="h-4 w-4"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></span>}
      <div className="min-w-0">
        {sub && <p className="text-[11px] text-muted">{sub}</p>}
        <p className="truncate font-display text-[19px] font-bold leading-tight text-ink">{title}</p>
      </div>
    </div>
  );
}

const Pill = ({ children, tone = 'moss' }) => (
  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${tone === 'moss' ? 'bg-[#E1ECDB] text-moss' : tone === 'ochre' ? 'bg-[#F6E6C2] text-soil' : 'bg-sand text-muted'}`}>{children}</span>
);

/** Beranda dapur mitra. */
export function ScreenHome() {
  const weeks = [86, 112, 104, 131];
  const max = Math.max(...weeks);
  return (
    <div className="flex h-full flex-col gap-3 px-4">
      <div className="flex items-center justify-between px-1 pt-1">
        <div>
          <p className="text-[11px] text-muted">Selamat sore</p>
          <p className="font-display text-[19px] font-bold text-ink">Dapur Contoh</p>
        </div>
        <span className="grid h-9 w-9 place-items-center rounded-full bg-forest font-display text-sm font-bold text-paper">DC</span>
      </div>

      <div className="rounded-2xl bg-forest p-4 text-paper">
        <p className="text-[11px] text-paper/70">Saldo GreenCoin</p>
        <p className="font-display text-[30px] font-bold leading-none">4.330 <span className="text-sm font-medium text-paper/70">GC</span></p>
        <p className="mt-1 text-[11px] text-paper/70">≈ Rp433.000 · bisa ditukar</p>
      </div>

      <div className="rounded-2xl border border-line bg-white p-3.5">
        <div className="flex items-center justify-between">
          <p className="text-[12px] font-semibold text-ink">Jemput berikutnya</p>
          <Pill>Hari ini</Pill>
        </div>
        <p className="mt-1 font-display text-[22px] font-bold text-ink">15.00 <span className="text-[13px] font-medium text-muted">· Andi</span></p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sand"><div className="h-full w-3/4 rounded-full bg-leaf" /></div>
        <p className="mt-1.5 text-[10.5px] text-muted">Driver 1,2 km dari lokasi</p>
      </div>

      <div className="rounded-2xl border border-line bg-white p-3.5">
        <div className="flex items-baseline justify-between">
          <p className="text-[12px] font-semibold text-ink">Desember</p>
          <p className="font-display text-[15px] font-bold text-ink">433 kg</p>
        </div>
        <div className="mt-3 flex h-16 items-end gap-2">
          {weeks.map((w, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-1">
              <div className={`w-full rounded-md ${i === 3 ? 'bg-ochre' : 'bg-leaf/30'}`} style={{ height: `${Math.round((w / max) * 46)}px` }} />
              <span className="text-[9.5px] text-muted">M{i + 1}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Jadwal jemput dapur. */
export function ScreenJadwal() {
  const days = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  return (
    <div className="flex h-full flex-col">
      <Bar title="Jadwal jemput" sub="Dapur Contoh" back />
      <div className="mx-4 rounded-2xl border border-line bg-white p-3.5">
        <p className="text-[11px] text-muted">Rutin</p>
        <p className="font-display text-[17px] font-bold text-ink">Senin–Jumat, 15.00</p>
        <div className="mt-3 grid grid-cols-7 gap-1">
          {days.map((d, i) => (
            <div key={d} className={`rounded-lg py-1.5 text-center text-[10.5px] font-semibold ${i < 5 ? 'bg-forest text-paper' : 'bg-sand text-muted'}`}>{d}</div>
          ))}
        </div>
      </div>
      <p className="mx-5 mt-4 text-[11px] font-semibold text-muted">Minggu ini</p>
      <ul className="mx-4 mt-2 space-y-2">
        {[['Sen 15 Des', '21,4 kg', 'done'], ['Sel 16 Des', 'Hari ini', 'now'], ['Rab 17 Des', 'Terjadwal', ''], ['Kam 18 Des', 'Terjadwal', '']].map(([d, v, s]) => (
          <li key={d} className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[12px] ${s === 'now' ? 'bg-[#F6E6C2]' : 'bg-white border border-line'}`}>
            <span className="font-semibold text-ink">{d}</span>
            <span className={s === 'done' ? 'text-moss' : 'text-muted'}>{s === 'done' && '✓ '}{v}</span>
          </li>
        ))}
      </ul>
      <div className="mt-auto p-4 pb-7">
        <div className="rounded-full bg-forest py-3 text-center text-[13px] font-semibold text-paper">Minta jemput tambahan</div>
      </div>
    </div>
  );
}

/** Driver memindai QR lokasi. */
export function ScreenScan() {
  return (
    <div className="relative flex h-full flex-col bg-[#0f1612] text-paper">
      <div className="px-5 pt-2">
        <p className="text-[11px] text-paper/60">Tugas 3 dari 7</p>
        <p className="font-display text-[19px] font-bold">Pindai QR lokasi</p>
      </div>
      <div className="relative mx-auto mt-8 h-[200px] w-[200px]">
        {/* kotak bidik */}
        {['left-0 top-0 border-l-4 border-t-4 rounded-tl-2xl', 'right-0 top-0 border-r-4 border-t-4 rounded-tr-2xl', 'left-0 bottom-0 border-l-4 border-b-4 rounded-bl-2xl', 'right-0 bottom-0 border-r-4 border-b-4 rounded-br-2xl'].map((c) => (
          <span key={c} className={`absolute h-10 w-10 border-ochre ${c}`} />
        ))}
        <div className="absolute inset-6 grid grid-cols-7 gap-[3px] opacity-80">
          {Array.from({ length: 49 }, (_, i) => (
            <span key={i} className={((i * 7 + (i % 5) * 3) % 4 === 0 || [0, 1, 7, 8, 5, 6, 12, 13, 35, 36, 42, 43].includes(i)) ? 'bg-paper' : 'bg-transparent'} />
          ))}
        </div>
        <span className="absolute inset-x-3 top-6 h-0.5 bg-ochre shadow-[0_0_12px_2px_var(--color-ochre)] motion-safe:animate-[scanline_2.6s_ease-in-out_infinite]" />
      </div>
      <div className="mx-4 mt-auto mb-7 rounded-2xl bg-paper p-3.5 text-ink">
        <p className="text-[11px] text-muted">Lokasi tujuan</p>
        <p className="font-display text-[16px] font-bold">Dapur Contoh</p>
        <p className="text-[11px] text-muted">Jl. Melati 12 · pintu belakang</p>
      </div>
    </div>
  );
}

/** Timbang, lalu dapur mengonfirmasi. Tombolnya bisa ditekan. */
export function ScreenTimbang({ interactive = false }) {
  const [ok, setOk] = useState(false);
  const Confirm = interactive ? 'button' : 'div';
  return (
    <div className="flex h-full flex-col">
      <Bar title="Konfirmasi berat" sub="MG-1216-0042" back />
      <div className="mx-4 rounded-2xl border border-line bg-white p-4 text-center">
        <p className="text-[11px] text-muted">Ditimbang driver · 15.07</p>
        <p className="font-display text-[52px] font-bold leading-none tracking-tight text-forest">18,6<span className="ml-1 text-xl text-muted">kg</span></p>
        <div className="mt-3 flex justify-center gap-1.5"><Pill>Kualitas A</Pill><Pill tone="sand">2 wadah</Pill></div>
      </div>
      <div className="mx-4 mt-3 grid grid-cols-2 gap-2">
        {['Timbangan', 'Isi wadah'].map((t, i) => (
          <div key={t} className="relative h-20 overflow-hidden rounded-xl bg-sand">
            <svg viewBox="0 0 100 60" className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
              {i === 0 ? (
                <><rect x="26" y="8" width="48" height="30" rx="5" fill="none" stroke="var(--color-soil)" strokeWidth="2.5" /><rect x="36" y="14" width="28" height="10" rx="2" fill="var(--color-forest)" /></>
              ) : (
                <><ellipse cx="50" cy="28" rx="32" ry="13" fill="#C9B98F" /><circle cx="38" cy="25" r="5" fill="#8BA35E" /><circle cx="56" cy="23" r="6" fill="#E3D3A4" /><circle cx="64" cy="30" r="4" fill="#B5652B" /></>
              )}
            </svg>
            <span className="absolute inset-x-0 bottom-0 bg-paper/85 px-2 py-0.5 text-[10px] font-semibold text-ink/75">{t}</span>
          </div>
        ))}
      </div>
      <div className="mt-auto p-4 pb-7">
        {ok ? (
          <div className="flex items-center justify-between rounded-2xl bg-forest px-4 py-3 text-paper motion-safe:animate-[pop_.45s_ease-out]">
            <span className="text-[12.5px]">Dikonfirmasi</span>
            <span className="font-display text-[18px] font-bold">+186 GC</span>
          </div>
        ) : (
          <Confirm {...(interactive ? { type: 'button', onClick: () => setOk(true), tabIndex: -1 } : {})}
            className="block w-full rounded-full bg-forest py-3 text-center text-[13px] font-semibold text-paper transition hover:bg-moss active:scale-[0.98]">
            Konfirmasi 18,6 kg
          </Confirm>
        )}
        {!ok && <p className="mt-2 text-center text-[10.5px] text-muted">Berat tidak sesuai? Tolak dan beri alasan</p>}
      </div>
    </div>
  );
}

/** Rumah maggot: batch sedang berjalan. */
export function ScreenMaggot() {
  const day = 9;
  const total = 14;
  const C = 2 * Math.PI * 52;
  return (
    <div className="flex h-full flex-col">
      <Bar title="Batch B-1216" sub="Rumah maggot · operator" />
      <div className="relative mx-auto mt-2 h-40 w-40">
        <svg viewBox="0 0 130 130" className="absolute inset-0 h-full w-full -rotate-90">
          <circle cx="65" cy="65" r="52" fill="none" stroke="var(--color-sand)" strokeWidth="12" />
          <circle cx="65" cy="65" r="52" fill="none" stroke="var(--color-ochre)" strokeWidth="12" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - day / total)} />
        </svg>
        <div className="absolute inset-0 grid place-content-center text-center">
          <p className="font-display text-[34px] font-bold leading-none text-ink">{day}</p>
          <p className="text-[11px] text-muted">dari ±{total} hari</p>
        </div>
      </div>
      <dl className="mx-4 grid grid-cols-2 gap-2 text-[11px]">
        {[['Masuk', '412 kg'], ['Setoran', '23 kali'], ['Suhu media', '31°C'], ['Lembap', 'Normal']].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-line bg-white px-3 py-2.5"><dt className="text-muted">{k}</dt><dd className="font-display text-[15px] font-bold text-ink">{v}</dd></div>
        ))}
      </dl>
      <p className="mx-5 mt-3 text-[10.5px] text-muted">Panen diperkirakan Sen, 22 Des</p>
    </div>
  );
}

/** Pengiriman kasgot ke petani. */
export function ScreenKasgot() {
  const steps = [['Dikemas', 'Sab 27 Des · 08.10', true], ['Dikirim', 'Sab 27 Des · 10.40', true], ['Diterima', 'Perkiraan Sab sore', false]];
  return (
    <div className="flex h-full flex-col">
      <Bar title="Pesanan kasgot" sub="Kebun Contoh · petani" back />
      <div className="mx-4 flex gap-3 rounded-2xl bg-soil p-3.5 text-paper">
        <svg viewBox="0 0 48 60" className="h-16 w-12 shrink-0">
          <path d="M8 10 Q24 2 40 10 L44 54 Q24 60 4 54 Z" fill="#C9A26B" stroke="#3b2814" strokeWidth="1.5" />
          <path d="M10 10 Q24 16 38 10" fill="none" stroke="#3b2814" strokeWidth="1.5" />
          <rect x="14" y="28" width="20" height="14" rx="2" fill="var(--color-paper)" />
          <path d="M17 33h14M17 37h9" stroke="#3b2814" strokeWidth="1.2" />
        </svg>
        <div>
          <p className="font-display text-[16px] font-bold">4 karung · 100 kg</p>
          <p className="text-[11px] text-paper/75">Batch B-1129 · panen 15 Des</p>
          <p className="mt-1 font-mono text-[10.5px] text-ochre">#ORD-0310</p>
        </div>
      </div>
      <ol className="mx-5 mt-5 space-y-0">
        {steps.map(([t, w, done], i) => (
          <li key={t} className="relative flex gap-3 pb-5">
            {i < steps.length - 1 && <span className={`absolute left-[9px] top-5 h-full w-0.5 ${done ? 'bg-leaf' : 'bg-line'}`} />}
            <span className={`relative z-10 mt-0.5 grid h-5 w-5 place-items-center rounded-full ${done ? 'bg-leaf' : 'border-2 border-line bg-paper'}`}>
              {done && <svg viewBox="0 0 12 12" className="h-3 w-3"><path d="M2.5 6.5l2 2 5-5" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" /></svg>}
            </span>
            <div><p className={`text-[13px] font-semibold ${done ? 'text-ink' : 'text-muted'}`}>{t}</p><p className="text-[11px] text-muted">{w}</p></div>
          </li>
        ))}
      </ol>
      <div className="mx-4 mt-auto mb-7 rounded-2xl border border-line bg-white p-3.5 text-[11.5px] text-muted">
        Asal bahan: 23 setoran dari 6 dapur mitra, 1–14 Des.
      </div>
    </div>
  );
}
