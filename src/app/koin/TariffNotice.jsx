import { useState } from 'react';
import { rupiah } from '../../lib/coinRules';
import { tanggal } from '../../lib/format';
import { Notice } from '../../components/ui';

/** Pemberitahuan bila tarif baru mulai berlaku dalam 14 hari terakhir. */
export default function TariffNotice({ coin, role }) {
  const [now] = useState(() => Date.now());
  if (!coin.effectiveFrom) return null;
  const at = new Date(coin.effectiveFrom).getTime();
  if (now - at > 14 * 864e5 || at > now) return null;
  const rate = role === 'driver' ? coin.driverGcPerKg : coin.dapurGcPerKg;
  return (
    <Notice tone="info" className="mb-6">
      Tarif baru berlaku sejak {tanggal(coin.effectiveFrom, false)}: {rate} GC per kg{role !== 'driver' && coin.gradeBPercent < 100 ? ` (nilai B ${coin.gradeBPercent}%)` : ''}, 1 GC = {rupiah(coin.rpPerGc)}.
      Setoran sebelumnya tetap memakai tarif saat dikonfirmasi.
    </Notice>
  );
}
