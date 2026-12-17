export const ORDER_STATUS = {
  baru: { label: 'Menunggu konfirmasi', tone: 'menunggu', step: 0 },
  dikonfirmasi: { label: 'Menunggu pembayaran', tone: 'terjadwal', step: 1 },
  bukti_dikirim: { label: 'Bukti sedang dicek', tone: 'menunggu', step: 2 },
  dibayar: { label: 'Dibayar, disiapkan', tone: 'terjadwal', step: 3 },
  dikirim: { label: 'Dalam pengiriman', tone: 'terjadwal', step: 4 },
  diterima: { label: 'Diterima', tone: 'aktif', step: 5 },
  dibatalkan: { label: 'Dibatalkan', tone: 'nonaktif', step: -1 },
};
export const ORDER_STEPS = ['Dipesan', 'Dikonfirmasi', 'Bukti bayar', 'Dibayar', 'Dikirim', 'Diterima'];
export const orderNo = (n) => `MG-${String(n).padStart(5, '0')}`;
const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
export const kgText = (n) => `${nf.format(Number(n || 0))} kg`;
export const PROOF_BUCKET = 'order-proofs';
export const ORDER_EVENT = {
  baru: 'Pesanan dibuat', dikonfirmasi: 'Dikonfirmasi tim', bukti_dikirim: 'Bukti transfer dikirim', dibayar: 'Pembayaran diterima',
  dikirim: 'Dikirim', diterima: 'Diterima pemesan', dibatalkan: 'Dibatalkan',
};
