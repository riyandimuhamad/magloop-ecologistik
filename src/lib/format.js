/** Tanggal (dan jam) dalam format Indonesia. */
export const tanggal = (d, withTime = true) => d ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', ...(withTime ? { timeStyle: 'short' } : {}) }).format(new Date(d)) : '–';
