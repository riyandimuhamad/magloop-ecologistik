export const SITE_KINDS = {
  restoran: 'Restoran', hotel: 'Hotel', katering: 'Katering', kantin: 'Kantin', dapur_mbg: 'Dapur MBG', warung: 'Warung makan', lainnya: 'Lainnya',
};
export const DAYS = [[1, 'Sen'], [2, 'Sel'], [3, 'Rab'], [4, 'Kam'], [5, 'Jum'], [6, 'Sab'], [7, 'Min']];
export const daysText = (arr = []) => (arr.length ? DAYS.filter(([d]) => arr.includes(d)).map(([, l]) => l).join(', ') : 'Belum diatur');
/** Isi QR: tautan ke halaman info, supaya kamera biasa pun membuka penjelasan, bukan teks acak. */
export const qrUrl = (token) => `${window.location.origin}/s/${token}`;
