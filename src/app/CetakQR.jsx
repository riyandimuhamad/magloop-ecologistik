import { useEffect } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import AuthProvider from '../lib/AuthProvider';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { useLoad } from '../lib/useLoad';
import { LogoMark } from '../components/Logo';
import { Notice, Spinner } from '../components/ui';
import QrCode from './QrCode';
import { qrUrl } from './sites';

function Sticker() {
  const { id } = useParams();
  const { session, loading } = useAuth();
  const site = useLoad(() => (session ? supabase.from('sites').select('id,name,address,qr_token,qr_rotated_at').eq('id', id).maybeSingle() : { data: null }), [id, session]);
  useEffect(() => { if (site.data) document.title = `QR ${site.data.name} · Magloop`; }, [site.data]);

  if (session === null) return <Navigate to="/masuk" replace state={{ from: `/cetak/qr/${id}` }} />;
  if (loading || site.loading) return <div className="p-10"><Spinner /></div>;
  if (!site.data) return <div className="p-10"><Notice tone="error">Lokasi tidak ditemukan.</Notice></div>;
  const s = site.data;

  return (
    <div className="min-h-screen bg-sand/50 py-10 print:bg-white print:py-0">
      <div className="mx-auto mb-6 flex max-w-[148mm] items-center justify-between gap-4 px-4 print:hidden">
        <Link to={`/app/lokasi/${s.id}`} className="text-sm font-semibold text-forest underline underline-offset-4">← Kembali</Link>
        <button type="button" onClick={() => window.print()} className="rounded-full bg-forest px-5 py-2.5 font-semibold text-paper hover:bg-moss">Cetak</button>
      </div>
      {/* Ukuran A6 berdiri: cukup untuk ditempel di dinding atau tutup tong. */}
      <article className="mx-auto flex w-[105mm] flex-col items-center rounded-[6mm] border-[1.5mm] border-forest bg-white px-[8mm] py-[8mm] text-center shadow-xl print:shadow-none">
        <div className="flex items-center gap-2 text-forest"><LogoMark className="h-7 w-7" /><span className="font-display text-lg font-bold">magloop</span></div>
        <p className="mt-3 font-display text-[15pt] font-bold leading-tight text-ink">{s.name}</p>
        <p className="mt-1 text-[8pt] leading-snug text-muted">{s.address}</p>
        <div className="mt-4 w-[62mm]"><QrCode value={qrUrl(s.qr_token)} label={`QR lokasi ${s.name}`} /></div>
        <p className="mt-2 font-mono text-[8pt] text-muted">…{s.qr_token.slice(-6).toUpperCase()}</p>
        <p className="mt-4 font-display text-[12pt] font-bold text-forest">Driver: pindai sebelum menimbang</p>
        <p className="mt-1 text-[8pt] leading-snug text-muted">Tempel di dekat titik ambil sisa makanan. Jangan dibagikan lewat foto: setoran hanya sah bila QR dipindai di lokasi.</p>
      </article>
    </div>
  );
}

export default function CetakQR() {
  return <AuthProvider><Sticker /></AuthProvider>;
}
