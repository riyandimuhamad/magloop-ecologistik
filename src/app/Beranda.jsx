import { Link } from 'react-router-dom';
import { useAuth, ROLE_LABEL, STATUS_LABEL } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { useLoad } from '../lib/useLoad';
import { useSettings } from '../lib/settings';
import { rupiah } from '../lib/coinRules';
import { Badge, Card, Empty, Spinner } from '../components/ui';
import { daysText, SITE_KINDS } from './sites';
import { OPEN, isoDate, kg, tanggalJemput } from './jemput/status';
import TariffNotice from './koin/TariffNotice';
import { ORDER_STATUS, orderNo } from './pesanan/status';

const pickCols = 'id,site_name,status,scheduled_date,scheduled_time,weight_kg,driver_id,driver_name';
const usePickups = (filter) => useLoad(() => filter(supabase.from('pickup_cards').select(pickCols)).order('scheduled_date').limit(300), []);

/** Kartu ringkas jemput: sorotan (angka besar) + baris berikutnya. */
function PickupCard({ to, label, big, unit, line, cta, tone = 'light' }) {
  const dark = tone === 'dark';
  return (
    <Link to={to} className={`group block rounded-2xl p-6 ${dark ? 'bg-forest text-paper' : 'border border-line bg-white/80'}`}>
      <p className={`text-sm ${dark ? 'text-paper/70' : 'text-muted'}`}>{label}</p>
      <p className={`mt-2 font-display text-5xl font-bold ${dark ? '' : 'text-ink'}`}>{big}<span className={`ml-2 text-lg font-medium ${dark ? 'text-paper/70' : 'text-muted'}`}>{unit}</span></p>
      {line && <p className={`mt-1 text-sm ${dark ? 'text-paper/70' : 'text-muted'}`}>{line}</p>}
      <p className={`mt-6 text-sm font-semibold group-hover:underline ${dark ? 'text-ochre' : 'text-forest'}`}>{cta}</p>
    </Link>
  );
}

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

/** Saldo koin (dari buku koin) + tarif yang berlaku. */
function CoinCard({ role }) {
  const { coin } = useSettings();
  const sum = useLoad(() => supabase.rpc('my_coin_summary'), []);
  const bal = Number(sum.data?.balance || 0);
  const rate = role === 'driver' ? coin.driverGcPerKg : coin.dapurGcPerKg;
  return (
    <Link to="/app/koin" className="group block rounded-2xl bg-forest p-6 text-paper">
      <p className="text-sm text-paper/70">{role === 'driver' ? 'Saldo upah' : 'Saldo GreenCoin'}</p>
      <p className="mt-2 font-display text-4xl font-bold">{sum.loading ? '…' : nf.format(bal)} <span className="text-lg font-medium text-paper/70">GC</span></p>
      <p className="mt-1 text-sm text-paper/70">≈ {rupiah(bal * coin.rpPerGc)} · tarif {nf.format(rate)} GC/kg · minimal tukar {nf.format(coin.minRedeemGc)} GC</p>
      <p className="mt-6 text-sm font-semibold text-ochre group-hover:underline">{bal >= coin.minRedeemGc ? 'Tukar koin' : 'Lihat buku koin'}</p>
    </Link>
  );
}

function Dapur({ profile }) {
  const { coin } = useSettings();
  const sites = useLoad(() => supabase.from('sites').select('*').order('created_at'), []);
  const pk = usePickups((q) => q);
  const list = sites.data || [];
  const picks = pk.data || [];
  const waiting = picks.filter((p) => p.status === 'ditimbang');
  const next = picks.find((p) => OPEN.includes(p.status) && p.status !== 'ditimbang' && p.scheduled_date >= isoDate());
  const done = picks.filter((p) => p.status === 'dikonfirmasi' || p.status === 'diterima');
  const totalKg = done.reduce((a, p) => a + Number(p.weight_kg || 0), 0);
  const steps = [
    { done: Boolean(profile.phone && profile.org_name), label: 'Lengkapi profil', to: '/app/profil' },
    { done: list.length > 0, label: 'Tambahkan lokasi dapur', to: '/app/lokasi/baru' },
    { done: list.some((s) => s.status === 'aktif'), label: 'Lokasi diverifikasi tim Magloop' },
    { done: picks.some((p) => p.weight_kg != null), label: 'Cetak QR dan tempel di dekat titik ambil', to: list[0] ? `/app/lokasi/${list[0].id}` : undefined },
  ];
  return (
    <>
      <Greeting profile={profile}>Dapur Anda di Magloop.</Greeting>
      <TariffNotice coin={coin} role="dapur" />
      {waiting.length > 0 && (
        <Link to={waiting.length === 1 ? `/app/jemput/${waiting[0].id}` : '/app/jemput'} className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-ochre px-5 py-4 text-ink hover:bg-[#e6b75a]">
          <span><b>{waiting.length} setoran menunggu konfirmasi Anda.</b> Periksa berat dan fotonya.</span>
          <span className="font-semibold underline underline-offset-4">Periksa</span>
        </Link>
      )}
      {list.some((s) => s.status === 'aktif') && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2">
          <PickupCard to={next ? `/app/jemput/${next.id}` : '/app/jemput/baru'} tone="dark" label="Jemput berikutnya"
            big={next ? tanggalJemput(next).split(',')[0] : '–'} unit={next?.scheduled_time ? next.scheduled_time.slice(0, 5) : ''}
            line={next ? `${next.site_name} · ${next.driver_name || 'driver belum ditugaskan'}` : 'Belum ada jadwal terbuka.'} cta={next ? 'Lihat detail' : 'Minta jemput'} />
          <PickupCard to="/app/jemput" label="Sudah disetor & dikonfirmasi" big={kg(totalKg).replace(' kg', '')} unit="kg" line={`${done.length} kali jemput`} cta="Riwayat jemput" />
        </div>
      )}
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
        <CoinCard role="dapur" />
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
        <Soon title="Laporan bulanan">Ringkasan kilogram yang dialihkan dari TPA per bulan akan tersedia pada tahap berikutnya.</Soon>
      </div>
    </>
  );
}

function Petani({ profile }) {
  const { products } = useSettings();
  const orders = useLoad(() => supabase.from('orders').select('id,no,status,total_rp').eq('petani_id', profile.id).not('status', 'in', '(diterima,dibatalkan)').order('created_at', { ascending: false }), [profile.id]);
  const open = orders.data || [];
  const first = open[0];
  return (
    <>
      <Greeting profile={profile}>Kasgot untuk lahan Anda.</Greeting>
      <div className="mb-8 grid gap-4 sm:grid-cols-2">
        <PickupCard to="/app/katalog" tone="dark" label="Pesan kasgot" big={products.length} unit="pilihan kemasan" line="Ongkir dihitung tim setelah pesanan masuk." cta="Buka katalog" />
        <PickupCard to={first ? `/app/pesanan/${first.id}` : '/app/pesanan'} label="Pesanan berjalan" big={orders.loading ? '…' : open.length} unit="pesanan"
          line={first ? `${orderNo(first.no)}: ${ORDER_STATUS[first.status].label}` : 'Tidak ada pesanan berjalan.'} cta="Lihat pesanan" />
      </div>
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
    </>
  );
}

function Driver({ profile }) {
  const { coin } = useSettings();
  const pk = usePickups((q) => q.in('status', ['dijadwalkan', 'dalam_perjalanan']));
  const today = (pk.data || []).filter((p) => p.scheduled_date <= isoDate());
  return (
    <>
      <Greeting profile={profile}>Siap menjemput.</Greeting>
      <TariffNotice coin={coin} role="driver" />
      <div className="grid gap-6 sm:grid-cols-2">
        <CoinCard role="driver" />
        <PickupCard to="/app/tugas" label="Tugas hari ini" big={pk.loading ? '…' : today.length} unit="lokasi"
          line={today[0] ? `Pertama: ${today[0].site_name}${today[0].scheduled_time ? `, ${today[0].scheduled_time.slice(0, 5)}` : ''}` : 'Belum ada tugas.'} cta="Buka tugas" />
      </div>
    </>
  );
}

function Operator({ profile }) {
  return (
    <>
      <Greeting profile={profile}>Rumah maggot.</Greeting>
      <div className="grid gap-4 sm:grid-cols-2">
        <OperatorCard />
        <ProductionCard />
        <ShipCard />
      </div>
    </>
  );
}

function OperatorCard() {
  const pk = usePickups((q) => q.eq('status', 'dikonfirmasi'));
  const list = pk.data || [];
  return <PickupCard to="/app/terima" tone="dark" label="Setoran menunggu diterima" big={pk.loading ? '…' : list.length} unit="setoran"
    line={list.length ? `± ${kg(list.reduce((a, p) => a + Number(p.weight_kg || 0), 0))} dalam perjalanan` : 'Tidak ada yang menunggu.'} cta="Terima setoran" />;
}

function ProductionCard() {
  const b = useLoad(() => supabase.from('batch_cards').select('id,input_kg').eq('status', 'berjalan'), []);
  const st = useLoad(() => supabase.rpc('stock_summary'), []);
  const list = b.data || [];
  return <PickupCard to="/app/batch" label="Batch berjalan" big={b.loading ? '…' : list.length} unit="batch"
    line={`Stok kasgot ${st.loading ? '…' : kg(st.data?.kasgot)}`} cta="Batch & stok" />;
}

function ShipCard() {
  const o = useLoad(() => supabase.from('orders').select('id').eq('status', 'dibayar'), []);
  return <PickupCard to="/app/pesanan-masuk" label="Pesanan siap dikirim" big={o.loading ? '…' : (o.data || []).length} unit="pesanan" line="Sudah dibayar, menunggu dikirim." cta="Buka pesanan" />;
}

function Admin({ profile }) {
  const stats = useLoad(async () => {
    const [p, s, j, r, o] = await Promise.all([
      supabase.from('profiles').select('id,role,status'),
      supabase.from('sites').select('id,status'),
      supabase.from('pickups').select('id,status,driver_id,flags').in('status', ['diminta', 'dijadwalkan', 'dipersoalkan', 'ditimbang']),
      supabase.from('redemptions').select('id,rupiah').eq('status', 'diajukan'),
      supabase.from('orders').select('id,status').in('status', ['baru', 'bukti_dikirim', 'dibayar']),
    ]);
    return { data: { profiles: p.data || [], sites: s.data || [], pickups: j.data || [], reds: r.data || [], orders: o.data || [] }, error: p.error || s.error || j.error || r.error || o.error };
  }, []);
  const { coin } = useSettings();
  if (stats.loading) return <Spinner />;
  const ps = stats.data?.profiles || [];
  const ss = stats.data?.sites || [];
  const pending = ps.filter((x) => x.status === 'menunggu').length;
  const sitesPending = ss.filter((x) => x.status === 'menunggu').length;
  const js = stats.data?.pickups || [];
  const pickAction = js.filter((x) => x.status === 'diminta' || (x.status === 'dijadwalkan' && !x.driver_id)).length;
  const disputes = js.filter((x) => x.status === 'dipersoalkan').length;
  const reds = stats.data?.reds || [];
  const os = stats.data?.orders || [];
  const byRole = ['dapur', 'petani', 'driver', 'operator'].map((r) => [r, ps.filter((x) => x.role === r && x.status === 'aktif').length]);
  return (
    <>
      <Greeting profile={profile}>Ringkasan hari ini.</Greeting>
      <div className="grid gap-4 sm:grid-cols-2">
        <PickupCard to="/app/admin/jemput" label="Jemput perlu tindakan" big={pickAction} unit="jemput" line={`${disputes} keberatan dapur menunggu keputusan`} cta="Buka penjemputan" />
        <PickupCard to="/app/admin/penukaran" label="Penukaran menunggu transfer" big={reds.length} unit="pengajuan" line={`Total ${rupiah(reds.reduce((a, x) => a + Number(x.rupiah), 0))}`} cta="Proses penukaran" />
        <PickupCard to="/app/pesanan-masuk" label="Pesanan perlu tindakan" big={os.length} unit="pesanan"
          line={`${os.filter((x) => x.status === 'baru').length} baru · ${os.filter((x) => x.status === 'bukti_dikirim').length} bukti transfer · ${os.filter((x) => x.status === 'dibayar').length} siap kirim`} cta="Buka pesanan" />
        <ProductionCard />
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
