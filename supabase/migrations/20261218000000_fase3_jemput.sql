-- Magloop fase 3: alur jemput & timbang.
-- Diminta/dijadwalkan → dalam perjalanan → (pindai QR) ditimbang → dikonfirmasi dapur → diterima rumah maggot.
-- Semua perpindahan status lewat fungsi server di bawah; aplikasi hanya bisa MEMBACA tabel pickups.
--
-- Jalankan setelah migrasi fase 2: SQL Editor → tempel seluruh file → Run.

create type public.pickup_status as enum (
  'diminta',          -- dapur minta jemput tambahan, menunggu dijadwalkan admin
  'dijadwalkan',      -- tanggal ditetapkan (driver bisa belum ditugaskan)
  'dalam_perjalanan', -- driver berangkat
  'ditimbang',        -- QR dipindai, berat & foto masuk, menunggu konfirmasi dapur
  'dipersoalkan',     -- dapur tidak setuju dengan berat/nilai; admin meninjau
  'dikonfirmasi',     -- berat disepakati; tarif koin dipotret saat ini
  'diterima',         -- rumah maggot menerima & menimbang ulang
  'ditolak',          -- nilai C: tidak diangkut
  'dibatalkan'
);

create or replace function public.has_role(r public.user_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = r and status = 'aktif')
$$;

create table public.pickups (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites (id) on delete restrict,
  dapur_id uuid not null references public.profiles (id) on delete restrict,
  driver_id uuid references public.profiles (id) on delete set null,
  status public.pickup_status not null,
  kind text not null check (kind in ('rutin', 'permintaan')),
  scheduled_date date not null,
  scheduled_time time,
  est_kg numeric(7, 1) check (est_kg is null or est_kg between 0 and 5000),
  request_note text check (request_note is null or char_length(request_note) <= 500),

  started_at timestamptz,
  scanned_at timestamptz,
  scan_lat double precision,
  scan_lng double precision,
  weighed_at timestamptz,
  weight_kg numeric(7, 2) check (weight_kg is null or weight_kg between 0 and 2000),
  grade text check (grade is null or grade in ('A', 'B', 'C')),
  photos text[] not null default '{}',
  driver_note text check (driver_note is null or char_length(driver_note) <= 500),

  confirmed_at timestamptz,
  confirmed_by uuid references public.profiles (id) on delete set null,
  auto_confirmed boolean not null default false,
  dispute_reason text check (dispute_reason is null or char_length(dispute_reason) <= 500),
  original_weight_kg numeric(7, 2),
  original_grade text,
  resolution_note text check (resolution_note is null or char_length(resolution_note) <= 500),

  -- Potret tarif saat dikonfirmasi: perubahan tarif sesudahnya tidak mengubah setoran ini.
  coin_settings_id bigint references public.coin_settings (id),
  gc_dapur numeric(10, 2),
  gc_driver numeric(10, 2),

  received_at timestamptz,
  received_by uuid references public.profiles (id) on delete set null,
  received_weight_kg numeric(7, 2) check (received_weight_kg is null or received_weight_kg between 0 and 2000),

  cancelled_at timestamptz,
  cancel_reason text check (cancel_reason is null or char_length(cancel_reason) <= 500),
  flags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index pickups_site_date_idx on public.pickups (site_id, scheduled_date);
create index pickups_dapur_idx on public.pickups (dapur_id, scheduled_date desc);
create index pickups_driver_idx on public.pickups (driver_id, scheduled_date desc);
create index pickups_status_idx on public.pickups (status, scheduled_date);
-- Satu jemput aktif per lokasi per tanggal.
create unique index pickups_one_per_day on public.pickups (site_id, scheduled_date)
  where status not in ('dibatalkan', 'ditolak');

create table public.pickup_events (
  id bigint generated always as identity primary key,
  pickup_id uuid not null references public.pickups (id) on delete cascade,
  status public.pickup_status not null,
  actor uuid references public.profiles (id) on delete set null,
  note text,
  at timestamptz not null default now()
);
create index pickup_events_pickup_idx on public.pickup_events (pickup_id, at);

-- Siapa boleh melihat satu penjemputan.
create or replace function public.can_see_pickup(p_dapur uuid, p_driver uuid, p_status public.pickup_status)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    p_dapur = auth.uid()
    or p_driver = auth.uid()
    or public.is_admin()
    or (public.has_role('operator') and p_status in ('dikonfirmasi', 'diterima'))
  )
$$;

alter table public.pickups enable row level security;
create policy "jemput: dilihat pihak terkait" on public.pickups
  for select to authenticated using (public.can_see_pickup(dapur_id, driver_id, status));

alter table public.pickup_events enable row level security;
create policy "riwayat jemput: mengikuti jemputnya" on public.pickup_events
  for select to authenticated using (exists (select 1 from public.pickups p where p.id = pickup_id));

-- Tampilan siap pakai: jemput + nama lokasi, alamat, pemilik, driver. Penyaringan ada di WHERE
-- (sama dengan aturan RLS di atas), karena view ini membaca tabel lain atas nama pemiliknya.
-- Sengaja TIDAK memuat qr_token: driver harus memindai QR di lokasi.
create or replace view public.pickup_cards with (security_barrier = true) as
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

-- ───────────────────────────── Fungsi bantu ─────────────────────────────
create or replace function public.pickup_log(p_pickup uuid, p_status public.pickup_status, p_note text default null)
returns void language sql security definer set search_path = public as $$
  insert into public.pickup_events (pickup_id, status, actor, note) values (p_pickup, p_status, auth.uid(), p_note)
$$;

create or replace function public.pickup_touch()
returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
create trigger pickups_touch before update on public.pickups for each row execute function public.pickup_touch();

-- Ambil & kunci satu jemput, atau galat yang jelas.
create or replace function public.pickup_lock(p_pickup uuid)
returns public.pickups language plpgsql security definer set search_path = public as $$
declare p public.pickups;
begin
  select * into p from public.pickups where id = p_pickup for update;
  if not found then raise exception 'Penjemputan tidak ditemukan' using errcode = 'P0002'; end if;
  return p;
end $$;

-- Potret tarif yang berlaku saat ini ke penjemputan (dipakai saat konfirmasi).
create or replace function public.pickup_snapshot_coins(p_pickup uuid)
returns void language plpgsql security definer set search_path = public as $$
declare cs public.coin_settings := public.current_coin_settings();
begin
  update public.pickups p set
    coin_settings_id = cs.id,
    gc_dapur = round(p.weight_kg * cs.dapur_gc_per_kg * case when p.grade = 'B' then cs.grade_b_percent / 100.0 else 1 end, 2),
    gc_driver = round(p.weight_kg * cs.driver_gc_per_kg, 2)
  where p.id = p_pickup;
end $$;

-- ───────────────────────────── Dapur ─────────────────────────────
create or replace function public.request_pickup(p_site uuid, p_date date, p_time time default null, p_est_kg numeric default null, p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare s public.sites; new_id uuid;
begin
  select * into s from public.sites where id = p_site;
  if not found or s.owner_id <> auth.uid() then raise exception 'Lokasi tidak ditemukan' using errcode = 'P0002'; end if;
  if not public.has_role('dapur') then raise exception 'Akun Anda belum aktif' using errcode = '42501'; end if;
  if s.status <> 'aktif' then raise exception 'Lokasi ini belum aktif'; end if;
  if p_date < current_date or p_date > current_date + 30 then raise exception 'Pilih tanggal antara hari ini dan 30 hari ke depan'; end if;
  if exists (select 1 from public.pickups where site_id = p_site and scheduled_date = p_date and status not in ('dibatalkan', 'ditolak')) then
    raise exception 'Sudah ada jemput untuk lokasi ini pada tanggal itu';
  end if;
  insert into public.pickups (site_id, dapur_id, status, kind, scheduled_date, scheduled_time, est_kg, request_note)
  values (p_site, s.owner_id, 'diminta', 'permintaan', p_date, p_time, p_est_kg, nullif(trim(p_note), ''))
  returning id into new_id;
  perform public.pickup_log(new_id, 'diminta', nullif(trim(p_note), ''));
  return new_id;
end $$;

create or replace function public.confirm_pickup(p_pickup uuid)
returns void language plpgsql security definer set search_path = public as $$
declare p public.pickups := public.pickup_lock(p_pickup);
begin
  if p.dapur_id <> auth.uid() then raise exception 'Hanya dapur pemilik yang bisa mengonfirmasi' using errcode = '42501'; end if;
  if p.status <> 'ditimbang' then raise exception 'Penjemputan ini tidak sedang menunggu konfirmasi'; end if;
  update public.pickups set status = 'dikonfirmasi', confirmed_at = now(), confirmed_by = auth.uid() where id = p.id;
  perform public.pickup_snapshot_coins(p.id);
  perform public.pickup_log(p.id, 'dikonfirmasi');
end $$;

create or replace function public.dispute_pickup(p_pickup uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare p public.pickups := public.pickup_lock(p_pickup);
begin
  if p.dapur_id <> auth.uid() then raise exception 'Hanya dapur pemilik yang bisa menolak berat' using errcode = '42501'; end if;
  if p.status <> 'ditimbang' then raise exception 'Penjemputan ini tidak sedang menunggu konfirmasi'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 5 then raise exception 'Tulis alasannya (minimal 5 huruf)'; end if;
  update public.pickups set status = 'dipersoalkan', dispute_reason = trim(p_reason), flags = array_append(flags, 'dipersoalkan') where id = p.id;
  perform public.pickup_log(p.id, 'dipersoalkan', trim(p_reason));
end $$;

create or replace function public.cancel_pickup(p_pickup uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare p public.pickups := public.pickup_lock(p_pickup);
begin
  if char_length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Tulis alasan pembatalan'; end if;
  if public.is_admin() then
    if p.status not in ('diminta', 'dijadwalkan', 'dalam_perjalanan') then raise exception 'Penjemputan ini tidak bisa dibatalkan lagi'; end if;
  elsif p.dapur_id = auth.uid() then
    if p.status not in ('diminta', 'dijadwalkan') then raise exception 'Driver sudah berangkat; hubungi tim untuk membatalkan'; end if;
  else
    raise exception 'Tidak diizinkan' using errcode = '42501';
  end if;
  update public.pickups set status = 'dibatalkan', cancelled_at = now(), cancel_reason = trim(p_reason) where id = p.id;
  perform public.pickup_log(p.id, 'dibatalkan', trim(p_reason));
end $$;

-- ───────────────────────────── Admin ─────────────────────────────
-- Buat jadwal rutin untuk satu tanggal dari hari jemput tiap lokasi aktif. Aman dijalankan berulang.
create or replace function public.generate_routine_pickups(p_date date)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer := 0; r record; new_id uuid;
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  if p_date < current_date then raise exception 'Tanggal sudah lewat'; end if;
  for r in
    select s.* from public.sites s join public.profiles o on o.id = s.owner_id
    where s.status = 'aktif' and o.status = 'aktif' and extract(isodow from p_date)::smallint = any (s.pickup_days)
      and not exists (select 1 from public.pickups x where x.site_id = s.id and x.scheduled_date = p_date and x.status not in ('dibatalkan', 'ditolak'))
  loop
    insert into public.pickups (site_id, dapur_id, status, kind, scheduled_date, scheduled_time, est_kg)
    values (r.id, r.owner_id, 'dijadwalkan', 'rutin', p_date, r.pickup_time, r.est_kg) returning id into new_id;
    perform public.pickup_log(new_id, 'dijadwalkan', 'Jadwal rutin');
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.assign_pickup(p_pickup uuid, p_driver uuid, p_date date default null, p_time time default null)
returns void language plpgsql security definer set search_path = public as $$
declare p public.pickups := public.pickup_lock(p_pickup);
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  if p.status not in ('diminta', 'dijadwalkan') then raise exception 'Penjemputan ini sudah berjalan'; end if;
  if p_driver is not null and not exists (select 1 from public.profiles where id = p_driver and role = 'driver' and status = 'aktif') then
    raise exception 'Driver tidak ditemukan atau belum aktif';
  end if;
  if p_date is not null and p_date < current_date then raise exception 'Tanggal sudah lewat'; end if;
  update public.pickups set status = 'dijadwalkan', driver_id = p_driver,
    scheduled_date = coalesce(p_date, scheduled_date), scheduled_time = coalesce(p_time, scheduled_time)
  where id = p.id;
  perform public.pickup_log(p.id, 'dijadwalkan',
    case when p_driver is null then 'Driver belum ditugaskan' else 'Driver: ' || (select full_name from public.profiles where id = p_driver) end);
end $$;

create or replace function public.resolve_pickup(p_pickup uuid, p_weight numeric, p_grade text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare p public.pickups := public.pickup_lock(p_pickup);
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  if p.status not in ('dipersoalkan', 'ditimbang') then raise exception 'Penjemputan ini tidak sedang ditinjau'; end if;
  if p_grade not in ('A', 'B') then raise exception 'Nilai harus A atau B (nilai C berarti tidak diangkut)'; end if;
  if p_weight is null or p_weight <= 0 or p_weight > 2000 then raise exception 'Berat tidak wajar'; end if;
  if char_length(trim(coalesce(p_note, ''))) < 5 then raise exception 'Tulis catatan keputusan (minimal 5 huruf)'; end if;
  update public.pickups set
    original_weight_kg = coalesce(original_weight_kg, weight_kg), original_grade = coalesce(original_grade, grade),
    weight_kg = p_weight, grade = p_grade, resolution_note = trim(p_note),
    status = 'dikonfirmasi', confirmed_at = now(), confirmed_by = auth.uid()
  where id = p.id;
  perform public.pickup_snapshot_coins(p.id);
  perform public.pickup_log(p.id, 'dikonfirmasi', 'Diputuskan admin: ' || trim(p_note));
end $$;

-- Usulan aturan: setoran yang 24 jam tidak ditanggapi dapur dianggap disetujui.
-- Bisa dijalankan admin dari aplikasi, atau terjadwal dengan pg_cron (lihat docs/SUPABASE.md).
create or replace function public.auto_confirm_pickups(p_hours integer default 24)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer := 0; r record;
begin
  -- Tanpa pengguna (pg_cron / SQL Editor) boleh; dari aplikasi hanya admin.
  if auth.uid() is not null and not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  for r in select id from public.pickups where status = 'ditimbang' and weighed_at < now() - make_interval(hours => p_hours) for update loop
    update public.pickups set status = 'dikonfirmasi', confirmed_at = now(), auto_confirmed = true where id = r.id;
    perform public.pickup_snapshot_coins(r.id);
    perform public.pickup_log(r.id, 'dikonfirmasi', format('Otomatis: tidak ditanggapi %s jam', p_hours));
    n := n + 1;
  end loop;
  return n;
end $$;

-- ───────────────────────────── Driver ─────────────────────────────
create or replace function public.start_pickup(p_pickup uuid)
returns void language plpgsql security definer set search_path = public as $$
declare p public.pickups := public.pickup_lock(p_pickup);
begin
  if p.driver_id is distinct from auth.uid() or not public.has_role('driver') then raise exception 'Tugas ini bukan milik Anda' using errcode = '42501'; end if;
  if p.status <> 'dijadwalkan' then raise exception 'Tugas ini tidak bisa dimulai'; end if;
  update public.pickups set status = 'dalam_perjalanan', started_at = now() where id = p.id;
  perform public.pickup_log(p.id, 'dalam_perjalanan');
end $$;

-- Cek QR sebelum mengisi berat, supaya driver langsung tahu bila salah lokasi. Hanya menjawab cocok/tidak.
create or replace function public.check_pickup_qr(p_pickup uuid, p_token text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare p public.pickups;
begin
  select * into p from public.pickups where id = p_pickup;
  if not found or p.driver_id is distinct from auth.uid() then raise exception 'Tugas ini bukan milik Anda' using errcode = '42501'; end if;
  return exists (select 1 from public.sites where id = p.site_id and qr_token = regexp_replace(coalesce(p_token, ''), '^.*/s/', ''));
end $$;

-- Pindai QR + timbang dalam satu langkah. QR harus milik lokasi tugas ini; tanpa QR yang cocok tidak ada setoran.
create or replace function public.weigh_pickup(
  p_pickup uuid, p_token text, p_grade text, p_weight numeric default null, p_photos text[] default '{}',
  p_note text default null, p_lat double precision default null, p_lng double precision default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  p public.pickups := public.pickup_lock(p_pickup);
  s public.sites;
  f text[] := '{}';
  ph text;
begin
  if p.driver_id is distinct from auth.uid() or not public.has_role('driver') then raise exception 'Tugas ini bukan milik Anda' using errcode = '42501'; end if;
  if p.status not in ('dijadwalkan', 'dalam_perjalanan') then raise exception 'Tugas ini sudah ditimbang atau ditutup'; end if;
  select * into s from public.sites where id = p.site_id;
  -- Token dari QR bisa berupa tautan https://…/s/<token> atau token saja.
  if p_token is null or regexp_replace(p_token, '^.*/s/', '') <> s.qr_token then
    raise exception 'QR tidak cocok dengan lokasi ini. Pastikan Anda di lokasi yang benar.';
  end if;
  if p_grade not in ('A', 'B', 'C') then raise exception 'Pilih nilai kualitas'; end if;
  if coalesce(array_length(p_photos, 1), 0) not between 1 and 4 then raise exception 'Ambil 1 sampai 4 foto'; end if;
  foreach ph in array p_photos loop
    if ph not like p.id::text || '/%' then raise exception 'Foto tidak valid'; end if;
  end loop;

  if p_grade = 'C' then
    if char_length(trim(coalesce(p_note, ''))) < 5 then raise exception 'Untuk nilai C, tulis alasan penolakan'; end if;
    update public.pickups set status = 'ditolak', grade = 'C', weight_kg = p_weight, photos = p_photos, driver_note = trim(p_note),
      scanned_at = now(), weighed_at = now(), scan_lat = p_lat, scan_lng = p_lng, started_at = coalesce(started_at, now())
    where id = p.id;
    perform public.pickup_log(p.id, 'ditolak', trim(p_note));
    return;
  end if;

  if p_weight is null or p_weight <= 0 or p_weight > 2000 then raise exception 'Isi berat antara 0,1 dan 2.000 kg'; end if;
  if p.est_kg is not null and p.est_kg > 0 and p_weight > p.est_kg * 3 then f := array_append(f, 'berat_tak_wajar'); end if;
  update public.pickups set status = 'ditimbang', grade = p_grade, weight_kg = p_weight, photos = p_photos,
    driver_note = nullif(trim(coalesce(p_note, '')), ''), scanned_at = now(), weighed_at = now(),
    scan_lat = p_lat, scan_lng = p_lng, started_at = coalesce(started_at, now()), flags = flags || f
  where id = p.id;
  perform public.pickup_log(p.id, 'ditimbang', format('%s kg, nilai %s', replace(p_weight::text, '.', ','), p_grade));
end $$;

-- ───────────────────────────── Rumah maggot ─────────────────────────────
create or replace function public.receive_pickup(p_pickup uuid, p_weight numeric)
returns void language plpgsql security definer set search_path = public as $$
declare p public.pickups := public.pickup_lock(p_pickup); f text[] := '{}';
begin
  if not (public.has_role('operator') or public.is_admin()) then raise exception 'Khusus operator rumah maggot' using errcode = '42501'; end if;
  if p.status <> 'dikonfirmasi' then raise exception 'Setoran ini belum dikonfirmasi atau sudah diterima'; end if;
  if p_weight is null or p_weight <= 0 or p_weight > 2000 then raise exception 'Berat tidak wajar'; end if;
  if abs(p_weight - p.weight_kg) > greatest(1, p.weight_kg * 0.10) then f := array['selisih_terima']; end if;
  update public.pickups set status = 'diterima', received_at = now(), received_by = auth.uid(), received_weight_kg = p_weight, flags = flags || f where id = p.id;
  perform public.pickup_log(p.id, 'diterima', format('Timbang ulang %s kg', replace(p_weight::text, '.', ',')));
end $$;

-- ───────────────────────────── Foto timbangan (Supabase Storage) ─────────────────────────────
-- Bucket privat. Driver mengunggah ke <id jemput>/<nama>.jpg selama tugas berjalan; yang boleh melihat
-- foto = yang boleh melihat jemputnya. Dilewati bila skema storage tidak ada (mis. Postgres biasa).
do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'Skema storage tidak ada; bagian foto dilewati';
    return;
  end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('pickup-photos', 'pickup-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
  on conflict (id) do nothing;

  execute $p$
    create policy "foto jemput: driver mengunggah" on storage.objects for insert to authenticated
    with check (
      bucket_id = 'pickup-photos'
      and exists (select 1 from public.pickups p where p.id::text = (storage.foldername(name))[1]
                  and p.driver_id = auth.uid() and p.status in ('dijadwalkan', 'dalam_perjalanan'))
    )$p$;
  execute $p$
    create policy "foto jemput: dilihat pihak terkait" on storage.objects for select to authenticated
    using (
      bucket_id = 'pickup-photos'
      and exists (select 1 from public.pickups p where p.id::text = (storage.foldername(name))[1])
    )$p$;
end $$;

-- ───────────────────────────── Log aktivitas ─────────────────────────────
-- Riwayat per jemput sudah ada di pickup_events; audit_log mencatat keputusan admin saja.
create or replace function public.audit_pickup_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() and (old.status is distinct from new.status or old.weight_kg is distinct from new.weight_kg or old.driver_id is distinct from new.driver_id) then
    insert into public.audit_log (actor, action, table_name, row_id, before, after)
    values (auth.uid(), 'update', 'pickups', new.id::text,
      jsonb_build_object('status', old.status, 'weight_kg', old.weight_kg, 'grade', old.grade, 'driver_id', old.driver_id),
      jsonb_build_object('status', new.status, 'weight_kg', new.weight_kg, 'grade', new.grade, 'driver_id', new.driver_id, 'note', coalesce(new.resolution_note, new.cancel_reason)));
  end if;
  return null;
end $$;
create trigger audit_pickups after update on public.pickups for each row execute function public.audit_pickup_admin();

-- Driver aktif (untuk pilihan admin saat menugaskan).
create or replace function public.active_drivers()
returns table (id uuid, full_name text, phone text, city text) language sql stable security definer set search_path = public as $$
  select id, full_name, phone, city from public.profiles
  where role = 'driver' and status = 'aktif' and public.is_admin()
  order by full_name
$$;

-- ───────────────────────────── Hak akses ─────────────────────────────
revoke all on public.pickups, public.pickup_events, public.pickup_cards from anon, authenticated;
grant select on public.pickups, public.pickup_events, public.pickup_cards to authenticated;

revoke execute on function public.has_role(public.user_role), public.can_see_pickup(uuid, uuid, public.pickup_status),
  public.pickup_log(uuid, public.pickup_status, text), public.pickup_lock(uuid), public.pickup_snapshot_coins(uuid),
  public.request_pickup(uuid, date, time, numeric, text), public.confirm_pickup(uuid), public.dispute_pickup(uuid, text),
  public.cancel_pickup(uuid, text), public.generate_routine_pickups(date), public.assign_pickup(uuid, uuid, date, time),
  public.resolve_pickup(uuid, numeric, text, text), public.auto_confirm_pickups(integer), public.start_pickup(uuid),
  public.weigh_pickup(uuid, text, text, numeric, text[], text, double precision, double precision),
  public.receive_pickup(uuid, numeric), public.active_drivers(), public.check_pickup_qr(uuid, text), public.pickup_touch(), public.audit_pickup_admin()
  from public, anon, authenticated;

grant execute on function public.has_role(public.user_role), public.can_see_pickup(uuid, uuid, public.pickup_status) to authenticated;
grant execute on function
  public.request_pickup(uuid, date, time, numeric, text), public.confirm_pickup(uuid), public.dispute_pickup(uuid, text),
  public.cancel_pickup(uuid, text), public.generate_routine_pickups(date), public.assign_pickup(uuid, uuid, date, time),
  public.resolve_pickup(uuid, numeric, text, text), public.auto_confirm_pickups(integer), public.start_pickup(uuid),
  public.weigh_pickup(uuid, text, text, numeric, text[], text, double precision, double precision),
  public.receive_pickup(uuid, numeric), public.active_drivers(), public.check_pickup_qr(uuid, text)
  to authenticated;
