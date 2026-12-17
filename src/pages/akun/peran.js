// Peran yang bisa didaftarkan sendiri, beserta label formulir.
export const PERAN = {
  dapur: {
    label: 'Dapur mitra',
    hint: 'Restoran, hotel, katering, kantin, dapur MBG',
    org: 'Nama usaha atau dapur',
    extra: { key: 'volume', label: 'Perkiraan sisa makanan per hari', placeholder: 'mis. 20 kg', required: true },
  },
  petani: {
    label: 'Petani',
    hint: 'Petani, kelompok tani, kebun kota, pembibitan',
    org: 'Nama kebun atau kelompok tani',
    extra: { key: 'volume', label: 'Perkiraan kebutuhan kasgot', placeholder: 'mis. 200 kg per bulan', required: true },
  },
  driver: {
    label: 'Driver',
    hint: 'Kurir lepas dan mitra logistik lokal',
    org: 'Jenis kendaraan',
    extra: { key: 'volume', label: 'Hari dan jam yang tersedia', placeholder: 'mis. Senin–Jumat, 13.00–18.00', required: true },
  },
};

export const input = 'mt-1.5 w-full rounded-xl border border-line bg-white px-4 py-3 text-ink placeholder:text-muted/70 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15';
