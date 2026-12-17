import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** QR sebagai SVG (tajam saat dicetak di ukuran berapa pun). */
export default function QrCode({ value, label, dark = '#17261d' }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let alive = true;
    QRCode.toString(value, { type: 'svg', errorCorrectionLevel: 'M', margin: 1, color: { dark, light: '#ffffff' } })
      .then((s) => alive && setSvg(s))
      .catch(() => alive && setSvg(''));
    return () => { alive = false; };
  }, [value, dark]);
  return (
    <div role="img" aria-label={label} className="aspect-square w-full overflow-hidden rounded-xl bg-white [&_svg]:h-full [&_svg]:w-full"
      // SVG dibuat pustaka qrcode dari string kita sendiri, bukan masukan pengguna mentah.
      dangerouslySetInnerHTML={{ __html: svg }} />
  );
}
