import { Link } from 'react-router-dom';
import { useAuth, ROLE_LABEL, STATUS_LABEL } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { useLoad } from '../lib/useLoad';
import { useSettings } from '../lib/settings';
import { rupiah } from '../lib/coinRules';
import { Badge, Card, Empty, Spinner } from '../components/ui';
import { daysText, SITE_KINDS } from './sites';

const nf = new Intl.NumberFormat('id-ID');

function Greeting({ profile, children }) {
  const h = new Date().getHours();
  const salam = h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam';
  return (
    <div className="mb-10">
      <p className="text-muted">{salam}{profile.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}.</p>
      <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">{children}</h1>
    </div>
  );
}

/** Kartu "segera hadir" yang jujur: fitur fase berikutnya, tanpa angka palsu. */
function Soon({ title, children }) {
  return (
    <div className="rounded-2xl border border-dashed border-line p-5">
      <p className="font-semibold text-ink">{title}</p>
      <p className="mt-1 text-sm text-muted">{children}</p>
    </div>
  );
}

function CoinCard() {
  const { coin } = useSettings();
  return (
    <Card className="bg-forest text-paper">
      <p className="text-sm text-paper/70">Tarif GreenCoin yang berlaku</p>
      <p className="mt-2 font-display text-3xl font-bold">{nf.format(coin.dapurGcPerKg)} GC <span className="text-base font-medium text-paper/70">per kg</span></p>
      <p className="mt-1 text-sm text-paper/70">1 GC = {rupiah(coin.rpPerGc)} · minimal tukar {nf.format(coin.minRedeemGc)} GC</p>
    </Card>
  );
}

function Dapur({ profile }) {
  const sites = useLoad(() => supabase.from('sites').select('*').order('created_at'), []);
  const list = sites.data || [];
  const steps = [
    { done: Boolean(profile.phone && profile.org_name), label: 'Lengkapi profil', to: '/app/profil' },
    { done: list.length > 0, label: 'Tambahkan lokasi dapur', to: '/app/lokasi/baru' },
    { done: list.some((s) => s.status === 'aktif'), label: 'Lokasi diverifikasi tim Magloop' },
    { done: false, label: 'Cetak QR dan tempel di dekat titik ambil', to: list[0] ? `/app/lokasi/${list[0].id}` : undefined },
  ];
  return (
    <>
      <Greeting profile={profile}>Dapur Anda di Magloop.</Greeting>
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-xl font-bold text-ink">Lokasi</h2>
            <Link to="/app/lokasi/baru" className="text-sm font-semibold text-forest underline underline-offset-4">Tambah</Link>
          </div>
          {sites.loading ? <Spinner /> : list.length === 0 ? (
            <p className="mt-4 text-muted">Belum ada lokasi. Tambahkan alamat dapur agar tim bisa menjadwalkan survei.</p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {list.map((s) => (
                <li key={s.id}>
                  <Link to={`/app/lokasi/${s.id}`} className="flex items-center justify-between gap-4 py-3.5 hover:text-moss">
                    <span><span className="font-semibold text-ink">{s.name}</span><span className="block text-sm text-muted">{SITE_KINDS[s.kind]} · jemput {daysText(s.pickup_days)}{s.pickup_time ? `, ${s.pickup_time.slice(0, 5)}` : ''}</span></span>
                    <Badge tone={s.status}>{STATUS_LABEL[s.status]}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <CoinCard />
      </div>
      <h2 className="mt-12 font-display text-xl font-bold text-ink">Langkah memulai</h2>
      <ol className="mt-4 grid gap-3 sm:grid-cols-2">
        {steps.map((s, i) => (
          <li key={s.label} className={`flex items-center gap-3 rounded-2xl border p-4 ${s.done ? 'border-transparent bg-[#E4EEDC]' : 'border-line bg-white/80'}`}>
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${s.done ? 'bg-leaf text-paper' : 'bg-sand text-ink'}`}>{s.done ? '✓' : i + 1}</span>
            {s.to && !s.done ? <Link to={s.to} className="font-medium text-ink underline-offset-4 hover:underline">{s.label}</Link> : <span className={s.done ? 'text-[#24461F]' : 'text-ink'}>{s.label}</span>}
          </li>
        ))}
      </ol>
      <div className="mt-12 grid gap-4 sm:grid-cols-2">
        <Soon title="Jadwal & riwayat jemput">Permintaan jemput, konfirmasi berat, dan riwayat setoran akan muncul di sini pada tahap berikutnya.</Soon>
        <Soon title="Saldo GreenCoin">Saldo dihitung dari setoran yang Anda konfirmasi, setelah penjemputan berjalan.</Soon>
      </div>
    </>
  );
}

function Petani({ profile }) {
  const { products } = useSettings();
  return (
    <>
      <Greeting profile={profile}>Kasgot untuk lahan Anda.</Greeting>
      {products.length ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {products.map((p) => (
            <Card key={p.id}>
              <p className="font-display text-xl font-bold text-ink">{p.name}</p>
              <p className="text-sm text-muted">Kemasan {String(p.packKg).replace('.', ',')} kg</p>
              {p.description && <p className="mt-3 text-sm text-muted">{p.description}</p>}
              <p className="mt-4 font-display text-2xl font-bold text-forest">{rupiah(p.priceRp)}</p>
            </Card>
          ))}
        </div>
      ) : <Empty title="Daftar produk belum dibuka">Tim Magloop akan mengabari Anda lewat WhatsApp saat stok pertama siap.</Empty>}
      <div className="mt-10"><Soon title="Pesan dan lacak kiriman">Pemesanan, pembayaran, dan pelacakan karung per batch akan tersedia di tahap berikutnya.</Soon></div>
    </>
  );
}

function Driver({ profile }) {
  const { coin } = useSettings();
  return (
    <>
      <Greeting profile={profile}>Siap menjemput.</Greeting>
      <div className="grid gap-6 sm:grid-cols-2">
        <Card className="bg-forest text-paper">
          <p className="text-sm text-paper/70">Upah driver yang berlaku</p>
          <p className="mt-2 font-display text-3xl font-bold">{nf.format(coin.driverGcPerKg)} GC <span className="text-base font-medium text-paper/70">per kg</span></p>
          <p className="mt-1 text-sm text-paper/70">≈ {rupiah(coin.driverGcPerKg * coin.rpPerGc)} per kg terkonfirmasi</p>
        </Card>
        <Soon title="Tugas hari ini">Daftar jemput berurutan, pindai QR lokasi, timbang, dan foto akan muncul di sini pada tahap berikutnya.</Soon>
      </div>
    </>
  );
}

function Operator({ profile }) {
  return (
    <>
      <Greeting profile={profile}>Rumah maggot.</Greeting>
      <Soon title="Batch & panen">Penerimaan setoran, timbang ulang, batch, dan panen kasgot akan tersedia pada tahap berikutnya.</Soon>
    </>
  );
}

function Admin({ profile }) {
  const stats = useLoad(async () => {
    const [p, s] = await Promise.all([
      supabase.from('profiles').select('id,role,status'),
      supabase.from('sites').select('id,status'),
    ]);
    return { data: { profiles: p.data || [], sites: s.data || [] }, error: p.error || s.error };
  }, []);
  const { coin } = useSettings();
  if (stats.loading) return <Spinner />;
  const ps = stats.data?.profiles || [];
  const ss = stats.data?.sites || [];
  const pending = ps.filter((x) => x.status === 'menunggu').length;
  const sitesPending = ss.filter((x) => x.status === 'menunggu').length;
  const byRole = ['dapur', 'petani', 'driver', 'operator'].map((r) => [r, ps.filter((x) => x.role === r && x.status === 'aktif').length]);
  return (
    <>
      <Greeting profile={profile}>Ringkasan hari ini.</Greeting>
      <div className="grid gap-4 sm:grid-cols-2">
        <Link to="/app/admin/verifikasi" className="group rounded-2xl bg-forest p-6 text-paper">
          <p className="text-sm text-paper/70">Menunggu verifikasi</p>
          <p className="mt-2 font-display text-5xl font-bold">{pending}<span className="ml-2 text-lg font-medium text-paper/70">akun</span></p>
          <p className="mt-1 text-sm text-paper/70">{sitesPending} lokasi dapur menunggu</p>
          <p className="mt-6 text-sm font-semibold text-ochre group-hover:underline">Buka antrean</p>
        </Link>
        <Link to="/app/admin/greencoin" className="group rounded-2xl border border-line bg-white/80 p-6">
          <p className="text-sm text-muted">Tarif GreenCoin berlaku</p>
          <p className="mt-2 font-display text-4xl font-bold text-ink">{nf.format(coin.dapurGcPerKg)} <span className="text-lg font-medium text-muted">GC/kg dapur</span></p>
          <p className="mt-1 text-sm text-muted">{nf.format(coin.driverGcPerKg)} GC/kg driver · 1 GC = {rupiah(coin.rpPerGc)}</p>
          <p className="mt-6 text-sm font-semibold text-forest group-hover:underline">Atur tarif</p>
        </Link>
      </div>
      <h2 className="mt-10 font-display text-xl font-bold text-ink">Pengguna aktif</h2>
      <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-4">
        {byRole.map(([r, n]) => (
          <div key={r} className="bg-paper p-5"><dt className="text-sm text-muted">{ROLE_LABEL[r]}</dt><dd className="mt-1 font-display text-3xl font-bold text-ink">{n}</dd></div>
        ))}
      </dl>
    </>
  );
}

export default function Beranda() {
  const { profile } = useAuth();
  const isAdmin = profile.role === 'admin' && profile.status === 'aktif';
  if (isAdmin) return <Admin profile={profile} />;
  const View = { dapur: Dapur, petani: Petani, driver: Driver, operator: Operator }[profile.role] || Dapur;
  return <View profile={profile} />;
}
