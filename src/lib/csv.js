// Ekspor CSV yang aman dibuka di Excel/Sheets.
const RISKY = /^[=+\-@\t\r]/; // cegah sel dibaca sebagai rumus (CSV injection)

function cell(v) {
  if (v == null) return '';
  let s = Array.isArray(v) ? v.join(' | ') : typeof v === 'object' ? JSON.stringify(v) : String(v);
  if (typeof v === 'string' && RISKY.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** columns: [[judul, fungsi(row) atau nama kolom], ...] */
export function toCsv(rows, columns) {
  const head = columns.map(([h]) => cell(h)).join(',');
  const body = rows.map((r) => columns.map(([, f]) => cell(typeof f === 'function' ? f(r) : r[f])).join(','));
  return [head, ...body].join('\r\n');
}

export function downloadCsv(name, text) {
  const blob = new Blob(['\ufeff', text], { type: 'text/csv;charset=utf-8' }); // BOM agar Excel membaca UTF-8
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Ambil semua baris (per 1000) dari kueri Supabase yang sudah difilter. */
export async function fetchAll(build, max = 20000) {
  const out = [];
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await build().range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}
