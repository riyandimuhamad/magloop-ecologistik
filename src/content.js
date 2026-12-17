// Semua teks halaman depan ada di sini, supaya mudah diubah tanpa menyentuh tata letak.

export const NAV = [
  { href: '#cara-kerja', label: 'Cara kerja' },
  { href: '#peran', label: 'Untuk siapa' },
  { href: '#greencoin', label: 'GreenCoin' },
  { href: '#standar', label: 'Standar sampah' },
  { href: '#tanya', label: 'Tanya jawab' },
];

// Lima titik siklus, dipakai diagram di hero.
export const LOOP = [
  { key: 'dapur', label: 'Dapur', note: 'Sisa makanan dipilah' },
  { key: 'jemput', label: 'Jemput', note: 'Ditimbang di tempat' },
  { key: 'maggot', label: 'Rumah maggot', note: 'Diurai ±2 minggu' },
  { key: 'kasgot', label: 'Kasgot', note: 'Dikemas, siap kirim' },
  { key: 'lahan', label: 'Lahan petani', note: 'Kembali ke tanah' },
];

export const STEPS = [
  {
    n: '01',
    title: 'Pilah di dapur',
    body: 'Sisa nasi, sayur, buah, dan lauk masuk wadah tertutup dari Magloop. Plastik, tulang besar, dan minyak jelantah dipisah. Stiker di tutup wadah mengingatkan apa yang boleh dan tidak.',
  },
  {
    n: '02',
    title: 'Dijemput sesuai jadwal',
    body: 'Atur jadwal rutin, misalnya Senin sampai Jumat pukul 15.00, atau minta jemput sekali saja. Driver memindai QR yang tertempel di lokasi Anda sebagai bukti hadir.',
  },
  {
    n: '03',
    title: 'Ditimbang di depan Anda',
    body: 'Berat, foto timbangan, dan nilai kualitas masuk ke aplikasi saat itu juga. Anda mengonfirmasi dari HP. Baru setelah itu GreenCoin tercatat, tidak sebelumnya.',
  },
  {
    n: '04',
    title: 'Diolah jadi kasgot',
    body: 'Di rumah maggot, larva BSF mengurai sisa makanan dalam kira-kira dua minggu. Sisa olahannya, kasgot, dikeringkan, dikemas, lalu dikirim ke petani yang memesan.',
  },
];

export const ROLES = [
  {
    id: 'dapur',
    tab: 'Dapur mitra',
    who: 'Restoran, hotel, katering, kantin, dan dapur MBG',
    lead: 'Sisa dapur keluar rutin, tidak menumpuk dan tidak bau di belakang.',
    points: [
      'Jadwal jemput rutin atau sekali minta',
      'Konfirmasi berat dari HP, lengkap dengan foto timbangan',
      'Riwayat setoran per bulan untuk laporan lingkungan usaha Anda',
      'GreenCoin dari setiap kilogram yang memenuhi standar',
    ],
    cta: { label: 'Daftar sebagai dapur mitra', to: '/daftar?peran=dapur' },
  },
  {
    id: 'petani',
    tab: 'Petani',
    who: 'Petani, kelompok tani, kebun kota, dan pembibitan',
    lead: 'Pupuk organik dari sumber yang jelas, dengan stok yang bisa Anda lihat sebelum memesan.',
    points: [
      'Pesan kasgot dalam kemasan karung',
      'Lihat stok siap kirim dan perkiraan tanggal tiba',
      'Asal batch tercatat: kapan diolah, dari setoran mana',
      'Umpan balik hasil di lahan untuk perbaikan produk',
    ],
    cta: { label: 'Saya butuh kasgot', to: '/daftar?peran=petani' },
  },
  {
    id: 'driver',
    tab: 'Driver',
    who: 'Kurir lepas dan mitra logistik lokal',
    lead: 'Rute harian yang jelas dan upah yang dihitung dari berat yang benar-benar diangkut.',
    points: [
      'Daftar tugas hari ini, berurutan, satu ketuk ke Google Maps',
      'Pindai QR, timbang, foto, selesai, tanpa kertas',
      'Upah GreenCoin per kilogram terkonfirmasi',
      'Riwayat dan saldo yang bisa dicek kapan saja',
    ],
    cta: { label: 'Gabung sebagai driver', to: '/daftar?peran=driver' },
  },
];

export const COIN_RULES = [
  { k: 'Dapur mitra', v: '10 GC per kg', note: 'untuk setoran bernilai A atau B yang sudah Anda konfirmasi' },
  { k: 'Driver', v: '10 GC per kg', note: 'untuk setiap kilogram yang terkonfirmasi dan diserahkan ke rumah maggot' },
  { k: 'Nilai tukar', v: '10 GC = Rp1.000', note: 'ditukar ke rekening bank atau e-wallet' },
  { k: 'Minimal tukar', v: '500 GC', note: 'setara Rp50.000; diproses tim dalam hari kerja' },
];

export const ACCEPTED = [
  'Sisa nasi, mi, roti, dan olahan tepung',
  'Sayur, kulit dan potongan buah',
  'Sisa lauk: daging, ikan, tahu, tempe',
  'Ampas kopi, ampas teh, ampas kelapa',
  'Makanan basi atau kedaluwarsa tanpa kemasan',
];

export const REJECTED = [
  'Plastik, kemasan, sedotan, styrofoam',
  'Tusuk sate, sendok, logam, kaca',
  'Minyak jelantah dan kuah berminyak dalam jumlah banyak',
  'Tulang besar, cangkang kerang, batok kelapa',
  'Tisu bekas, puntung rokok, sabun dan bahan kimia',
];

export const GRADES = [
  { g: 'A', label: 'Bersih', body: 'Hanya sisa makanan. Koin penuh.' },
  { g: 'B', label: 'Perlu sortir ringan', body: 'Ada sedikit kontaminan yang dipisah driver. Koin penuh, dengan catatan.' },
  { g: 'C', label: 'Ditolak', body: 'Kontaminan terlalu banyak. Tidak diangkut, foto dan alasannya dikirim ke Anda.' },
];

export const FAQ = [
  {
    q: 'Apa itu maggot BSF dan kasgot?',
    a: 'Maggot adalah larva lalat tentara hitam (black soldier fly). Larva ini memakan sisa makanan dan menguraikannya. Sisa olahannya disebut kasgot (bekas maggot), dipakai sebagai pupuk organik dan pembenah tanah. Lalat dewasa BSF tidak makan, hidupnya singkat, dan tidak dikenal sebagai pembawa penyakit seperti lalat rumah.',
  },
  {
    q: 'Apakah dapur saya harus membayar?',
    a: 'Skema biaya untuk dapur mitra ditentukan bersama saat survei lokasi, tergantung volume dan jarak. Untuk program perintis, kami mengutamakan dapur dengan volume rutin di area jangkauan rute kami.',
  },
  {
    q: 'Berapa minimal sisa makanan per hari?',
    a: 'Untuk jadwal rutin, kami menyarankan minimal sekitar 10 kg per jemput agar perjalanan driver efisien. Volume lebih kecil tetap bisa dijemput dengan jadwal yang lebih jarang.',
  },
  {
    q: 'Bagaimana kalau berat yang dicatat driver tidak sesuai?',
    a: 'Koin baru tercatat setelah Anda mengonfirmasi berat. Bila tidak setuju, tolak dari aplikasi dan tim kami meninjau foto timbangan. Di rumah maggot setoran ditimbang ulang; selisih besar ditandai otomatis.',
  },
  {
    q: 'Bisakah GreenCoin hilang atau diubah?',
    a: 'Saldo dihitung dari buku catatan transaksi yang hanya ditulis oleh server. Catatan tidak bisa diedit atau dihapus; koreksi selalu dibuat sebagai catatan baru beserta alasannya, sehingga riwayat Anda tetap utuh.',
  },
  {
    q: 'Wilayah mana yang sudah dilayani?',
    a: 'Kami sedang membuka mitra pertama. Isi formulir daftar dengan kota dan alamat Anda; kami akan menghubungi bila lokasi Anda masuk rute, atau mencatatnya untuk rute berikutnya.',
  },
];
