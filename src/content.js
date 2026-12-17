// Semua teks halaman depan ada di sini, supaya mudah diubah tanpa menyentuh tata letak.

export const NAV = [
  { href: '#cara-kerja', label: 'Cara kerja' },
  { href: '#peran', label: 'Untuk siapa' },
  { href: '#greencoin', label: 'GreenCoin' },
  { href: '#standar', label: 'Standar sampah' },
  { href: '#tanya', label: 'Tanya jawab' },
];

// Pembuka halaman depan. accent = bagian judul yang diberi garis bawah.
export const HERO = {
  status: 'Program perintis, membuka mitra pertama',
  title: 'Sisa dapur hari ini, pupuk kebun',
  accent: 'dua minggu lagi.',
  body: 'Magloop menjemput sisa makanan dari restoran, hotel, katering, dan dapur MBG. Larva maggot BSF mengubahnya jadi kasgot, lalu kami antar ke petani. Setiap kilogram ditimbang di depan Anda.',
};

// Kontak tim. Nomor WhatsApp format 62xxxx. Kosong = pakai nilai dari .env.
export const KONTAK = { wa: '', email: '', area: '' };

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
  { g: 'B', label: 'Perlu sortir ringan', body: 'Ada sedikit kontaminan yang dipisah driver.', coinB: true },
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

// Perjalanan satu ember (bagian "Ikuti satu ember"). screen = layar ponsel yang tampil.
export const JOURNEY = [
  {
    screen: 'jadwal',
    where: 'Dapur · pagi sampai sore',
    title: 'Sisa makanan masuk ember, jadwal sudah diatur.',
    body: 'Tim dapur memilah sambil bekerja: sisa nasi, sayur, dan lauk ke ember tertutup dari Magloop. Jadwal jemput rutin tersimpan di aplikasi; minta jemput tambahan bila ada acara besar.',
    detail: [['Wadah', 'Ember 20 L bertutup'], ['Jadwal', 'Rutin atau sekali minta']],
  },
  {
    screen: 'scan',
    where: 'Lokasi dapur · 15.04',
    title: 'Driver memindai QR yang tertempel di dapur Anda.',
    body: 'QR dicetak dari aplikasi dan ditempel dekat titik ambil. Tanpa pindai di lokasi, setoran tidak bisa dibuat, jadi tidak ada penjemputan yang tercatat dari jauh.',
    detail: [['Bukti hadir', 'QR unik per lokasi'], ['Rute', 'Urut otomatis']],
  },
  {
    screen: 'timbang',
    where: 'Lokasi dapur · 15.07',
    title: 'Ditimbang di depan Anda, lalu Anda yang menyetujui.',
    body: 'Driver mengisi berat, nilai kualitas, dan dua foto. Notifikasi masuk ke HP dapur; GreenCoin baru tercatat setelah Anda menekan konfirmasi. Coba tekan tombolnya di layar.',
    detail: [['Bukti', 'Foto timbangan & isi'], ['Koin', 'Setelah konfirmasi']],
  },
  {
    screen: 'maggot',
    where: 'Rumah maggot · ±2 minggu',
    title: 'Larva BSF mengurai, operator mencatat setiap batch.',
    body: 'Setoran ditimbang ulang saat diterima dan masuk ke batch. Operator memantau umur batch dan kondisi media sampai panen: larva untuk pakan, kasgot untuk lahan.',
    detail: [['Timbang ulang', 'Selisih besar ditandai'], ['Batch', 'Kode & umur tercatat']],
  },
  {
    screen: 'kasgot',
    where: 'Gudang petani',
    title: 'Kasgot sampai di kebun, lengkap dengan asal-usulnya.',
    body: 'Petani memesan dari stok yang benar-benar siap kirim dan bisa melihat dari batch mana karungnya berasal. Satu siklus selesai, ember di dapur sudah terisi lagi.',
    detail: [['Kemasan', 'Karung bertanda batch'], ['Lacak', 'Dikemas → diterima']],
  },
];

// Permainan pilah. ember: true = masuk ember untuk maggot.
export const SORT_ITEMS = [
  { name: 'Nasi sisa semalam', ember: true, why: 'Karbohidrat adalah makanan utama larva. Nasi basi pun tetap bisa diolah.' },
  { name: 'Kertas bungkus nasi', ember: false, why: 'Kertas nasi biasanya berlapis plastik tipis yang tidak terurai dan ikut terbawa ke kasgot.' },
  { name: 'Kulit dan bonggol nanas', ember: true, why: 'Sisa buah dan sayur masuk ember. Potongan besar sebaiknya dicacah agar cepat habis.' },
  { name: 'Minyak bekas menggoreng', ember: false, why: 'Minyak membuat media terlalu basah dan berbau. Kumpulkan terpisah untuk pengepul jelantah.' },
  { name: 'Ampas kopi dari bar', ember: true, why: 'Ampas kopi dan teh termasuk bahan organik yang bisa diurai.' },
  { name: 'Tusuk sate bambu', ember: false, why: 'Tajam, tidak dimakan larva, dan berbahaya saat kasgot diayak.' },
  { name: 'Tulang paha sapi', ember: false, why: 'Terlalu keras untuk diurai larva. Sisa daging dan tulang kecil ikan tidak masalah.' },
  { name: 'Roti berjamur', ember: true, why: 'Masih bahan organik. Larva BSF tetap bisa mengurainya.' },
];

// Contoh profil dapur untuk kalkulator.
export const PRESETS = [
  { label: 'Warung makan', kg: 10, perWeek: 6 },
  { label: 'Restoran', kg: 30, perWeek: 6 },
  { label: 'Hotel', kg: 80, perWeek: 7 },
  { label: 'Dapur MBG', kg: 150, perWeek: 5 },
];
