import { supabase } from '../../lib/supabase';
import { fetchAll, toCsv } from '../../lib/csv';
import { endWib, startWib } from './util';

const wib = (t) => (t ? new Date(t).toLocaleString('sv-SE', { timeZone: 'Asia/Jakarta' }) : '');

async function names(ids) {
  const u = [...new Set(ids.filter(Boolean))];
  if (!u.length) return {};
  const all = [];
  for (let i = 0; i < u.length; i += 200) {
    const { data, error } = await supabase.from('profiles').select('id,full_name,org_name,role').in('id', u.slice(i, i + 200));
    if (error) throw error;
    all.push(...data);
  }
  return Object.fromEntries(all.map((p) => [p.id, p]));
}

/** Setiap ekspor: judul, keterangan, dan fungsi yang mengembalikan teks CSV. */
export const EXPORTS = [
  {
    key: 'setoran', title: 'Setoran (jemput)', note: 'Menurut tanggal jadwal, semua status.',
    run: async (from, to) => {
      const rows = await fetchAll(() => supabase.from('pickup_cards').select('*').gte('scheduled_date', from).lte('scheduled_date', to).order('scheduled_date'));
      return toCsv(rows, [
        ['tanggal_jadwal', 'scheduled_date'], ['lokasi', 'site_name'], ['kota', 'site_city'], ['dapur', (r) => r.dapur_org || r.dapur_name],
        ['driver', 'driver_name'], ['status', 'status'], ['berat_kg', 'weight_kg'], ['nilai', 'grade'], ['berat_awal_kg', 'original_weight_kg'],
        ['berat_terima_kg', 'received_weight_kg'], ['ditimbang', (r) => wib(r.weighed_at)], ['dikonfirmasi', (r) => wib(r.confirmed_at)],
        ['otomatis', (r) => (r.auto_confirmed ? 'ya' : '')], ['diterima', (r) => wib(r.received_at)], ['gc_dapur', 'gc_dapur'], ['gc_driver', 'gc_driver'],
        ['penanda', 'flags'], ['catatan_driver', 'driver_note'], ['keberatan', 'dispute_reason'], ['keputusan_admin', 'resolution_note'], ['id', 'id'],
      ]);
    },
  },
  {
    key: 'koin', title: 'Buku koin', note: 'Semua catatan GreenCoin pada rentang ini.',
    run: async (from, to) => {
      const rows = await fetchAll(() => supabase.from('ledger').select('*').gte('created_at', startWib(from)).lt('created_at', endWib(to)).order('id'));
      const who = await names(rows.map((r) => r.user_id));
      return toCsv(rows, [
        ['waktu', (r) => wib(r.created_at)], ['nama', (r) => who[r.user_id]?.full_name], ['peran', (r) => who[r.user_id]?.role], ['jenis', 'kind'],
        ['gc', 'amount'], ['berat_kg', 'weight_kg'], ['gc_per_kg', 'gc_per_kg'], ['alasan', 'reason'], ['jemput_id', 'pickup_id'], ['penukaran_id', 'redemption_id'], ['id', 'id'],
      ]);
    },
  },
  {
    key: 'penukaran', title: 'Penukaran koin', note: 'Menurut tanggal pengajuan.',
    run: async (from, to) => {
      const rows = await fetchAll(() => supabase.from('redemptions').select('*').gte('created_at', startWib(from)).lt('created_at', endWib(to)).order('created_at'));
      const who = await names(rows.map((r) => r.user_id));
      return toCsv(rows, [
        ['diajukan', (r) => wib(r.created_at)], ['nama', (r) => who[r.user_id]?.full_name], ['gc', 'gc'], ['rp_per_gc', 'rp_per_gc'], ['rupiah', 'rupiah'],
        ['metode', 'method'], ['penyedia', 'provider'], ['status', 'status'], ['referensi', 'transfer_ref'], ['alasan_tolak', 'reject_reason'],
        ['diproses', (r) => wib(r.processed_at)], ['id', 'id'],
      ]);
    },
  },
  {
    key: 'pesanan', title: 'Pesanan kasgot', note: 'Menurut tanggal pesan, semua status.',
    run: async (from, to) => {
      const rows = await fetchAll(() => supabase.from('order_cards').select('*').gte('created_at', startWib(from)).lt('created_at', endWib(to)).order('no'));
      return toCsv(rows, [
        ['no', (r) => `MG-${String(r.no).padStart(5, '0')}`], ['dipesan', (r) => wib(r.created_at)], ['pemesan', 'petani_name'], ['kelompok', 'petani_org'],
        ['kota', 'city'], ['isi', (r) => (r.items || []).map((i) => `${i.qty}x ${i.name}`).join('; ')], ['kg', 'kg_total'], ['subtotal_rp', 'subtotal_rp'],
        ['ongkir_rp', 'shipping_rp'], ['total_rp', 'total_rp'], ['status', 'status'], ['dibayar', (r) => wib(r.paid_at)], ['dikirim', (r) => wib(r.shipped_at)],
        ['diterima', (r) => wib(r.received_at)], ['pengiriman', 'ship_note'], ['nilai', 'rating'], ['ulasan', 'review'], ['alasan_batal', 'cancel_reason'], ['id', 'id'],
      ]);
    },
  },
  {
    key: 'batch', title: 'Batch & panen', note: 'Menurut tanggal mulai batch.',
    run: async (from, to) => {
      const rows = await fetchAll(() => supabase.from('batch_cards').select('*').gte('started_on', from).lte('started_on', to).order('no'));
      return toCsv(rows, [
        ['batch', 'no'], ['mulai', 'started_on'], ['status', 'status'], ['setoran', 'pickup_count'], ['masuk_kg', 'input_kg'], ['panen', 'harvested_on'],
        ['kasgot_kg', 'kasgot_kg'], ['larva_kg', 'larva_kg'], ['rasio_kasgot', (r) => (r.kasgot_kg != null && r.input_kg > 0 ? (r.kasgot_kg / r.input_kg).toFixed(3) : '')],
        ['catatan', 'notes'], ['catatan_panen', 'harvest_note'], ['id', 'id'],
      ]);
    },
  },
  {
    key: 'stok', title: 'Riwayat stok', note: 'Panen, pesanan, pembatalan, dan koreksi.',
    run: async (from, to) => {
      const rows = await fetchAll(() => supabase.from('stock_moves').select('*').gte('created_at', startWib(from)).lt('created_at', endWib(to)).order('id'));
      return toCsv(rows, [
        ['waktu', (r) => wib(r.created_at)], ['barang', 'item'], ['kg', 'kg'], ['jenis', 'kind'], ['alasan', 'reason'], ['batch_id', 'batch_id'], ['pesanan_id', 'order_id'], ['id', 'id'],
      ]);
    },
  },
];
