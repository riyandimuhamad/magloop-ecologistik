-- Fase 7: driver bisa menimbang saat sinyal hilang (antrean di perangkat, dikirim begitu online),
-- dan saran AI untuk nilai kualitas dari foto. Saran hanya saran: keputusan tetap di driver,
-- dapur tetap mengonfirmasi, admin tetap meninjau.

-- ───────────────────────────── Timbang luring ─────────────────────────────
-- weighed_at = saat ditimbang di lokasi (bisa lebih awal bila tersimpan di perangkat),
-- submitted_at = saat setoran sampai di server. Batas 24 jam konfirmasi dapur dihitung dari submitted_at,
-- supaya setoran yang telat terkirim tidak langsung dikonfirmasi otomatis.
alter table public.pickups add column submitted_at timestamptz;
update public.pickups set submitted_at = weighed_at where weighed_at is not null;

-- View dibuat ulang agar p.* memuat kolom baru (salinan definisi fase 5).
drop view public.pickup_cards;
create view public.pickup_cards with (security_barrier = true) as
select
  p.*,
  s.name as site_name, s.kind as site_kind, s.address as site_address, s.city as site_city,
  s.lat as site_lat, s.lng as site_lng, s.notes as site_notes,
  s.contact_name as site_contact_name, s.contact_phone as site_contact_phone,
  d.full_name as dapur_name, d.org_name as dapur_org, d.phone as dapur_phone,
  r.full_name as driver_name, r.phone as driver_phone
from public.pickups p
join public.sites s on s.id = p.site_id
join public.profiles d on d.id = p.dapur_id
left join public.profiles r on r.id = p.driver_id
where public.can_see_pickup(p.dapur_id, p.driver_id, p.status);
revoke all on public.pickup_cards from anon, authenticated;
grant select on public.pickup_cards to authenticated;

create or replace function public.auto_confirm_pickups(p_hours integer default 24)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer := 0; r record;
begin
  if auth.uid() is not null and not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  for r in select id from public.pickups
           where status = 'ditimbang' and coalesce(submitted_at, weighed_at) < now() - make_interval(hours => p_hours)
           for update loop
    update public.pickups set status = 'dikonfirmasi', confirmed_at = now(), auto_confirmed = true where id = r.id;
    perform public.pickup_snapshot_coins(r.id);
    perform public.pickup_log(r.id, 'dikonfirmasi', format('Otomatis: tidak ditanggapi %s jam', p_hours));
    n := n + 1;
  end loop;
  return n;
end $$;

-- Sidik QR untuk tugas aktif driver: sha256 dari token, bukan token itu sendiri. Dengan ini aplikasi bisa
-- memberi tahu "QR salah lokasi" tanpa sinyal. Token 32 heksa acak, jadi sidiknya tidak bisa dibalik.
create or replace function public.my_task_qr_hashes()
returns table (pickup_id uuid, qr_hash text) language sql stable security definer set search_path = public as $$
  select p.id, encode(sha256(convert_to(s.qr_token, 'UTF8')), 'hex')
  from public.pickups p join public.sites s on s.id = p.site_id
  where p.driver_id = auth.uid() and public.has_role('driver') and p.status in ('dijadwalkan', 'dalam_perjalanan')
$$;

-- ───────────────────────────── Saran AI dari foto ─────────────────────────────
create table public.photo_suggestions (
  id uuid primary key default gen_random_uuid(),
  pickup_id uuid not null references public.pickups (id) on delete cascade,
  driver_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'menunggu' check (status in ('menunggu', 'selesai', 'gagal')),
  model text,
  grade text check (grade in ('A', 'B', 'C')),
  confidence text check (confidence in ('rendah', 'sedang', 'tinggi')),
  result jsonb,
  error text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index photo_suggestions_pickup_idx on public.photo_suggestions (pickup_id, created_at desc);
create index photo_suggestions_driver_idx on public.photo_suggestions (driver_id, created_at desc);

alter table public.photo_suggestions enable row level security;
create policy "saran foto: driver & admin" on public.photo_suggestions for select to authenticated
  using (driver_id = auth.uid() or public.is_admin());
revoke all on public.photo_suggestions from anon, authenticated;
grant select on public.photo_suggestions to authenticated;

-- Dipanggil Edge Function dengan token pengguna sebelum memanggil AI: memastikan tugas milik driver ini,
-- masih berjalan, dan belum melewati batas (30 per hari per driver, 5 per tugas).
create or replace function public.begin_photo_suggestion(p_pickup uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare p public.pickups; v uuid;
begin
  select * into p from public.pickups where id = p_pickup;
  if not found or p.driver_id is distinct from auth.uid() or not public.has_role('driver') then
    raise exception 'Tugas ini bukan milik Anda' using errcode = '42501';
  end if;
  if p.status not in ('dijadwalkan', 'dalam_perjalanan') then raise exception 'Tugas ini sudah ditimbang atau ditutup'; end if;
  if (select count(*) from public.photo_suggestions where driver_id = auth.uid() and created_at > now() - interval '24 hours') >= 30 then
    raise exception 'Batas saran AI hari ini sudah tercapai. Nilai sendiri dari foto.';
  end if;
  if (select count(*) from public.photo_suggestions where pickup_id = p_pickup) >= 5 then
    raise exception 'Saran AI untuk tugas ini sudah 5 kali diminta.';
  end if;
  insert into public.photo_suggestions (pickup_id, driver_id) values (p_pickup, auth.uid()) returning id into v;
  return v;
end $$;

-- Hanya Edge Function (service role) yang mengisi hasil, supaya hasil tidak bisa dipalsukan dari aplikasi.
create or replace function public.finish_photo_suggestion(p_id uuid, p_model text, p_result jsonb, p_error text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.photo_suggestions set
    status = case when p_error is null and p_result is not null then 'selesai' else 'gagal' end,
    model = p_model, result = p_result, error = left(p_error, 500),
    grade = case when p_result->>'grade' in ('A', 'B', 'C') then p_result->>'grade' end,
    confidence = case when p_result->>'confidence' in ('rendah', 'sedang', 'tinggi') then p_result->>'confidence' end,
    finished_at = now()
  where id = p_id and status = 'menunggu';
end $$;

-- ───────────────────────────── weigh_pickup v2 ─────────────────────────────
-- Tambahan p_weighed_at: waktu timbang di perangkat untuk setoran yang tersimpan saat luring.
-- Diterima bila dalam 72 jam terakhir (toleransi jam perangkat 5 menit ke depan); selain itu pakai now().
-- Setoran yang telat > 10 menit diberi tanda 'luring' agar admin tahu asal waktunya.
-- Bila saran AI terakhir yakin ('tinggi') dan berbeda dari nilai driver, diberi tanda 'beda_saran_ai'.
drop function public.weigh_pickup(uuid, text, text, numeric, text[], text, double precision, double precision);
create function public.weigh_pickup(
  p_pickup uuid, p_token text, p_grade text, p_weight numeric default null, p_photos text[] default '{}',
  p_note text default null, p_lat double precision default null, p_lng double precision default null,
  p_weighed_at timestamptz default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  p public.pickups := public.pickup_lock(p_pickup);
  s public.sites;
  f text[] := '{}';
  ph text;
  t timestamptz := now();
  ai text;
begin
  if p.driver_id is distinct from auth.uid() or not public.has_role('driver') then raise exception 'Tugas ini bukan milik Anda' using errcode = '42501'; end if;
  if p.status not in ('dijadwalkan', 'dalam_perjalanan') then raise exception 'Tugas ini sudah ditimbang atau ditutup'; end if;
  select * into s from public.sites where id = p.site_id;
  if p_token is null or regexp_replace(p_token, '^.*/s/', '') <> s.qr_token then
    raise exception 'QR tidak cocok dengan lokasi ini. Pastikan Anda di lokasi yang benar.';
  end if;
  if p_grade not in ('A', 'B', 'C') then raise exception 'Pilih nilai kualitas'; end if;
  if coalesce(array_length(p_photos, 1), 0) not between 1 and 4 then raise exception 'Ambil 1 sampai 4 foto'; end if;
  foreach ph in array p_photos loop
    if ph not like p.id::text || '/%' then raise exception 'Foto tidak valid'; end if;
  end loop;

  if p_weighed_at is not null and p_weighed_at between now() - interval '72 hours' and now() + interval '5 minutes' then
    t := least(p_weighed_at, now());
    if t < now() - interval '10 minutes' then f := array_append(f, 'luring'); end if;
  end if;

  select grade into ai from public.photo_suggestions
  where pickup_id = p.id and status = 'selesai' and confidence = 'tinggi' order by created_at desc limit 1;
  if ai is not null and ai <> p_grade then f := array_append(f, 'beda_saran_ai'); end if;

  if p_grade = 'C' then
    if char_length(trim(coalesce(p_note, ''))) < 5 then raise exception 'Untuk nilai C, tulis alasan penolakan'; end if;
    update public.pickups set status = 'ditolak', grade = 'C', weight_kg = p_weight, photos = p_photos, driver_note = trim(p_note),
      scanned_at = t, weighed_at = t, submitted_at = now(), scan_lat = p_lat, scan_lng = p_lng,
      started_at = coalesce(started_at, t), flags = flags || f
    where id = p.id;
    perform public.pickup_log(p.id, 'ditolak', trim(p_note));
    return;
  end if;

  if p_weight is null or p_weight <= 0 or p_weight > 2000 then raise exception 'Isi berat antara 0,1 dan 2.000 kg'; end if;
  if p.est_kg is not null and p.est_kg > 0 and p_weight > p.est_kg * 3 then f := array_append(f, 'berat_tak_wajar'); end if;
  update public.pickups set status = 'ditimbang', grade = p_grade, weight_kg = p_weight, photos = p_photos,
    driver_note = nullif(trim(coalesce(p_note, '')), ''), scanned_at = t, weighed_at = t, submitted_at = now(),
    scan_lat = p_lat, scan_lng = p_lng, started_at = coalesce(started_at, t), flags = flags || f
  where id = p.id;
  perform public.pickup_log(p.id, 'ditimbang', format('%s kg, nilai %s', replace(p_weight::text, '.', ','), p_grade)
    || case when 'luring' = any(f) then format(' (ditimbang %s WIB, terkirim saat online)', to_char(t at time zone 'Asia/Jakarta', 'DD/MM HH24:MI')) else '' end);
end $$;

-- ───────────────────────────── Hak akses ─────────────────────────────
revoke execute on function
  public.weigh_pickup(uuid, text, text, numeric, text[], text, double precision, double precision, timestamptz),
  public.my_task_qr_hashes(), public.begin_photo_suggestion(uuid), public.finish_photo_suggestion(uuid, text, jsonb, text)
  from public, anon, authenticated;
grant execute on function
  public.weigh_pickup(uuid, text, text, numeric, text[], text, double precision, double precision, timestamptz),
  public.my_task_qr_hashes(), public.begin_photo_suggestion(uuid)
  to authenticated;
grant execute on function public.finish_photo_suggestion(uuid, text, jsonb, text) to service_role;
