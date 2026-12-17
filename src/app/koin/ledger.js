export const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
export const gcText = (n) => `${nf.format(Number(n || 0))} GC`;
export const signed = (n) => `${Number(n) > 0 ? '+' : '−'}${nf.format(Math.abs(Number(n)))}`;

export const KIND = {
  setoran: 'Setoran dikonfirmasi',
  upah: 'Upah jemput',
  tukar: 'Penukaran',
  tukar_batal: 'Penukaran dikembalikan',
  koreksi: 'Koreksi admin',
};
export const RED_STATUS = {
  diajukan: { label: 'Diproses', tone: 'menunggu' },
  dibayar: { label: 'Sudah ditransfer', tone: 'aktif' },
  ditolak: { label: 'Ditolak', tone: 'ditolak' },
  dibatalkan: { label: 'Dibatalkan', tone: 'nonaktif' },
};
export const METHOD = { bank: 'Transfer bank', ewallet: 'Dompet digital' };

