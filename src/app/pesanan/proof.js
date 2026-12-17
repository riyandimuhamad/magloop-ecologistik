import { supabase } from '../../lib/supabase';
import { compress } from '../jemput/photos';
import { PROOF_BUCKET } from './status';

/** Unggah bukti transfer ke <id pesanan>/…, lalu catat lewat RPC. */
export async function sendProof(orderId, file) {
  const blob = await compress(file, 1600, 0.85);
  const path = `${orderId}/${Date.now()}.jpg`;
  const up = await supabase.storage.from(PROOF_BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: false });
  if (up.error) throw up.error;
  const { error } = await supabase.rpc('submit_payment_proof', { p_order: orderId, p_path: path });
  if (error) throw error;
}

export async function proofUrl(path) {
  if (!path) return null;
  const { data, error } = await supabase.storage.from(PROOF_BUCKET).createSignedUrl(path, 3600);
  if (error) throw error;
  return data?.signedUrl || null;
}
