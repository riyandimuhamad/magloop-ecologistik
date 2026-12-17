-- Magloop fase 2: akun & peran, verifikasi admin, lokasi dapur + QR,
-- pengaturan GreenCoin berversi, konten halaman depan & produk yang diatur admin, log aktivitas.
--
-- Jalankan di Supabase: SQL Editor → tempel seluruh file → Run. Aman dijalankan sekali pada proyek baru.

-- ───────────────────────────── Tipe ─────────────────────────────
create type public.user_role as enum ('dapur', 'petani', 'driver', 'operator', 'admin');
create type public.account_status as enum ('menunggu', 'aktif', 'ditolak', 'nonaktif');

-- Pengguna yang sedang memanggil adalah pengguna aplikasi (bukan SQL Editor / service role).
create or replace function public.is_app_user()
returns boolean language sql stable as $$
  select current_user in ('anon', 'authenticated')
$$;

-- ───────────────────────────── Profil ─────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  role public.user_role not null default 'dapur',
  status public.account_status not null default 'menunggu',
  full_name text not null default '' check (char_length(full_name) <= 120),
  phone text check (phone is null or phone ~ '^62[0-9]{8,13}$'),
  org_name text check (org_name is null or char_length(org_name) <= 160),
  city text check (city is null or char_length(city) <= 80),
  signup_note text check (signup_note is null or char_length(signup_note) <= 1000),
  status_reason text check (status_reason is null or char_length(status_reason) <= 500),
  verified_by uuid references public.profiles (id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_status_idx on public.profiles (status, created_at desc);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and status = 'aktif')
$$;

-- Profil dibuat otomatis saat mendaftar. Peran yang boleh dipilih sendiri hanya dapur, petani, driver.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  r text := m ->> 'role';
  p text := nullif(regexp_replace(coalesce(m ->> 'phone', ''), '[^0-9]', '', 'g'), '');
begin
  if p is not null and p ~ '^0' then p := '62' || substr(p, 2); end if;
  if p is not null and p !~ '^62[0-9]{8,13}$' then p := null; end if;
  insert into public.profiles (id, email, role, full_name, phone, org_name, city, signup_note)
  values (
    new.id,
    new.email,
    case when r in ('dapur', 'petani', 'driver') then r::public.user_role else 'dapur' end,
    left(coalesce(m ->> 'full_name', ''), 120),
    p,
    nullif(left(coalesce(m ->> 'org_name', ''), 160), ''),
    nullif(left(coalesce(m ->> 'city', ''), 80), ''),
    nullif(left(coalesce(m ->> 'signup_note', ''), 1000), '')
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Pengguna biasa hanya boleh mengubah data diri. Peran, status, dan verifikasi hanya oleh admin,
-- dan admin tidak bisa menurunkan atau menonaktifkan dirinya sendiri (supaya tidak terkunci).
create or replace function public.guard_profile_update()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  new.id := old.id;
  new.email := old.email;
  new.created_at := old.created_at;
  if not public.is_app_user() then return new; end if;

  if not public.is_admin() then
    if new.role is distinct from old.role or new.status is distinct from old.status
       or new.status_reason is distinct from old.status_reason
       or new.verified_by is distinct from old.verified_by or new.verified_at is distinct from old.verified_at then
      raise exception 'Hanya admin yang bisa mengubah peran atau status akun' using errcode = '42501';
    end if;
  elsif old.id = auth.uid() and (new.role <> 'admin' or new.status <> 'aktif') then
    raise exception 'Admin tidak bisa menurunkan atau menonaktifkan akunnya sendiri' using errcode = '42501';
  end if;

  if new.status is distinct from old.status then
    new.verified_by := auth.uid();
    new.verified_at := now();
  end if;
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

alter table public.profiles enable row level security;
create policy "profil: baca milik sendiri atau admin" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "profil: ubah milik sendiri atau admin" on public.profiles
  for update to authenticated using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- ───────────────────────────── Lokasi dapur ─────────────────────────────
create or replace function public.new_qr_token()
returns text language sql volatile as $$
  select replace(gen_random_uuid()::text, '-', '')
$$;

create table public.sites (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  kind text not null default 'lainnya'
    check (kind in ('restoran', 'hotel', 'katering', 'kantin', 'dapur_mbg', 'warung', 'lainnya')),
  address text not null check (char_length(address) between 5 and 300),
  city text check (city is null or char_length(city) <= 80),
  lat double precision check (lat is null or lat between -90 and 90),
  lng double precision check (lng is null or lng between -180 and 180),
  contact_name text check (contact_name is null or char_length(contact_name) <= 120),
  contact_phone text check (contact_phone is null or contact_phone ~ '^62[0-9]{8,13}$'),
  pickup_days smallint[] not null default '{}' check (pickup_days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]),
  pickup_time time,
  est_kg numeric(7, 1) check (est_kg is null or est_kg between 0 and 5000),
  notes text check (notes is null or char_length(notes) <= 1000),
  status public.account_status not null default 'menunggu',
  status_reason text check (status_reason is null or char_length(status_reason) <= 500),
  qr_token text not null unique default public.new_qr_token(),
  qr_rotated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index sites_owner_idx on public.sites (owner_id);
create index sites_status_idx on public.sites (status, created_at desc);

create or replace function public.guard_site_write()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if public.is_app_user() and not public.is_admin() then
      new.owner_id := auth.uid();
      new.status := 'menunggu';
      new.status_reason := null;
      new.qr_token := public.new_qr_token();
      if not exists (select 1 from public.profiles where id = auth.uid() and role = 'dapur' and status in ('menunggu', 'aktif')) then
        raise exception 'Hanya akun dapur yang bisa menambah lokasi' using errcode = '42501';
      end if;
    end if;
    return new;
  end if;

  new.updated_at := now();
  new.id := old.id;
  new.created_at := old.created_at;
  if public.is_app_user() and not public.is_admin() then
    new.owner_id := old.owner_id;
    new.status := old.status;
    new.status_reason := old.status_reason;
    new.qr_token := old.qr_token;
    new.qr_rotated_at := old.qr_rotated_at;
  end if;
  if new.qr_token is distinct from old.qr_token then new.qr_rotated_at := now(); end if;
  return new;
end $$;

create trigger sites_guard before insert or update on public.sites
  for each row execute function public.guard_site_write();

alter table public.sites enable row level security;
create policy "lokasi: baca milik sendiri atau admin" on public.sites
  for select to authenticated using (owner_id = auth.uid() or public.is_admin());
create policy "lokasi: dapur menambah miliknya" on public.sites
  for insert to authenticated with check (owner_id = auth.uid() or public.is_admin());
create policy "lokasi: ubah milik sendiri atau admin" on public.sites
  for update to authenticated using (owner_id = auth.uid() or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin());
create policy "lokasi: hapus oleh admin" on public.sites
  for delete to authenticated using (public.is_admin());

-- QR baru (misalnya stiker lama hilang atau difoto orang). QR lama langsung tidak berlaku.
create or replace function public.rotate_site_qr(p_site uuid)
returns text language plpgsql security definer set search_path = public as $$
declare t text := public.new_qr_token();
begin
  update public.sites set qr_token = t, qr_rotated_at = now()
   where id = p_site and (owner_id = auth.uid() or public.is_admin());
  if not found then raise exception 'Lokasi tidak ditemukan' using errcode = 'P0002'; end if;
  return t;
end $$;

-- ───────────────────────────── Pengaturan GreenCoin (berversi) ─────────────────────────────
create table public.coin_settings (
  id bigint generated always as identity primary key,
  effective_from timestamptz not null default now(),
  dapur_gc_per_kg numeric(6, 2) not null check (dapur_gc_per_kg between 0 and 100),
  driver_gc_per_kg numeric(6, 2) not null check (driver_gc_per_kg between 0 and 100),
  rp_per_gc numeric(10, 2) not null check (rp_per_gc > 0 and rp_per_gc <= 10000),
  min_redeem_gc integer not null check (min_redeem_gc between 0 and 1000000),
  grade_b_percent integer not null check (grade_b_percent between 0 and 100),
  reason text not null check (char_length(reason) between 5 and 500),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index coin_settings_effective_idx on public.coin_settings (effective_from desc, id desc);

insert into public.coin_settings (effective_from, dapur_gc_per_kg, driver_gc_per_kg, rp_per_gc, min_redeem_gc, grade_b_percent, reason)
values ('2026-01-01', 10, 10, 100, 500, 100, 'Nilai awal program perintis');

-- Versi tidak pernah diubah. Yang terjadwal (belum berlaku) boleh dibatalkan.
create or replace function public.guard_coin_settings()
returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' then raise exception 'Versi pengaturan koin tidak bisa diubah; buat versi baru'; end if;
  if tg_op = 'DELETE' and old.effective_from <= now() then
    raise exception 'Versi yang sudah berlaku tidak bisa dihapus';
  end if;
  return old;
end $$;
create trigger coin_settings_guard before update or delete on public.coin_settings
  for each row execute function public.guard_coin_settings();

alter table public.coin_settings enable row level security;
create policy "koin: admin membaca riwayat" on public.coin_settings
  for select to authenticated using (public.is_admin());

create or replace function public.current_coin_settings()
returns public.coin_settings language sql stable security definer set search_path = public as $$
  select * from public.coin_settings where effective_from <= now() order by effective_from desc, id desc limit 1
$$;

create or replace function public.set_coin_settings(
  p_dapur numeric, p_driver numeric, p_rp_per_gc numeric, p_min_redeem integer,
  p_grade_b integer, p_reason text, p_effective_from timestamptz default now()
) returns bigint language plpgsql security definer set search_path = public as $$
declare new_id bigint;
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  if p_effective_from < now() - interval '5 minutes' then
    raise exception 'Tanggal berlaku tidak boleh di masa lalu';
  end if;
  insert into public.coin_settings (effective_from, dapur_gc_per_kg, driver_gc_per_kg, rp_per_gc, min_redeem_gc, grade_b_percent, reason, created_by)
  values (greatest(p_effective_from, now()), p_dapur, p_driver, p_rp_per_gc, p_min_redeem, p_grade_b, trim(p_reason), auth.uid())
  returning id into new_id;
  return new_id;
end $$;

create or replace function public.cancel_coin_settings(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  delete from public.coin_settings where id = p_id;  -- pemicu menolak versi yang sudah berlaku
  if not found then raise exception 'Versi tidak ditemukan'; end if;
end $$;

-- ───────────────────────────── Konten halaman depan ─────────────────────────────
-- Satu baris per bagian. Bentuk data diperiksa di sini supaya halaman depan tidak rusak oleh isian kosong.
create table public.site_content (
  key text primary key check (key in ('hero', 'roles', 'presets', 'faq', 'sort_items', 'accepted', 'rejected', 'grades', 'kontak')),
  data jsonb not null,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  check (pg_column_size(data) < 40000)
);

create or replace function public.valid_content(p_key text, d jsonb)
returns boolean language plpgsql immutable as $$
begin
  case p_key
    when 'hero', 'kontak' then return jsonb_typeof(d) = 'object';
    when 'roles' then return jsonb_typeof(d) = 'array' and jsonb_array_length(d) = 3;
    when 'grades' then return jsonb_typeof(d) = 'array' and jsonb_array_length(d) = 3;
    when 'presets' then return jsonb_typeof(d) = 'array' and jsonb_array_length(d) between 1 and 8;
    when 'faq' then return jsonb_typeof(d) = 'array' and jsonb_array_length(d) between 1 and 30;
    when 'sort_items' then return jsonb_typeof(d) = 'array' and jsonb_array_length(d) between 3 and 20;
    when 'accepted', 'rejected' then return jsonb_typeof(d) = 'array' and jsonb_array_length(d) between 1 and 20;
    else return false;
  end case;
end $$;
alter table public.site_content add constraint site_content_shape check (public.valid_content(key, data));

alter table public.site_content enable row level security;
create policy "konten: admin membaca" on public.site_content for select to authenticated using (public.is_admin());

create or replace function public.set_site_content(p_key text, p_data jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  if not public.valid_content(p_key, p_data) then raise exception 'Isi bagian "%" tidak sesuai bentuknya', p_key; end if;
  insert into public.site_content (key, data, updated_by, updated_at) values (p_key, p_data, auth.uid(), now())
  on conflict (key) do update set data = excluded.data, updated_by = excluded.updated_by, updated_at = now();
end $$;

-- Kembalikan bagian ke isi bawaan aplikasi.
create or replace function public.reset_site_content(p_key text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  delete from public.site_content where key = p_key;
end $$;

-- ───────────────────────────── Produk kasgot ─────────────────────────────
create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  description text check (description is null or char_length(description) <= 300),
  pack_kg numeric(6, 1) not null check (pack_kg > 0 and pack_kg <= 1000),
  price_rp integer not null check (price_rp between 0 and 100000000),
  active boolean not null default true,
  sort smallint not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.products enable row level security;
create policy "produk: semua membaca yang aktif" on public.products
  for select to anon, authenticated using (active or public.is_admin());
create policy "produk: admin mengelola" on public.products
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ───────────────────────────── Log aktivitas ─────────────────────────────
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor uuid references public.profiles (id) on delete set null,
  action text not null,
  table_name text not null,
  row_id text,
  before jsonb,
  after jsonb,
  at timestamptz not null default now()
);
create index audit_log_at_idx on public.audit_log (at desc);
alter table public.audit_log enable row level security;
create policy "log: admin membaca" on public.audit_log for select to authenticated using (public.is_admin());

create or replace function public.audit_row()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  b jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  a jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
begin
  -- Profil: hanya catat perubahan peran/status, bukan setiap ubah nama.
  if tg_table_name = 'profiles' and tg_op = 'UPDATE'
     and b ->> 'role' is not distinct from a ->> 'role' and b ->> 'status' is not distinct from a ->> 'status' then
    return null;
  end if;
  insert into public.audit_log (actor, action, table_name, row_id, before, after)
  values (auth.uid(), lower(tg_op), tg_table_name, coalesce(a ->> 'id', a ->> 'key', b ->> 'id', b ->> 'key'), b, a);
  return null;
end $$;

create trigger audit_profiles after update on public.profiles for each row execute function public.audit_row();
create trigger audit_sites after insert or update or delete on public.sites for each row execute function public.audit_row();
create trigger audit_coin_settings after insert or delete on public.coin_settings for each row execute function public.audit_row();
create trigger audit_site_content after insert or update or delete on public.site_content for each row execute function public.audit_row();
create trigger audit_products after insert or update or delete on public.products for each row execute function public.audit_row();

-- ───────────────────────────── Pengaturan publik (satu panggilan untuk halaman depan) ─────────────────────────────
create or replace function public.public_settings()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'coin', (select jsonb_build_object(
               'dapurGcPerKg', dapur_gc_per_kg, 'driverGcPerKg', driver_gc_per_kg, 'rpPerGc', rp_per_gc,
               'minRedeemGc', min_redeem_gc, 'gradeBPercent', grade_b_percent, 'effectiveFrom', effective_from)
             from public.current_coin_settings()),
    'content', coalesce((select jsonb_object_agg(key, data) from public.site_content), '{}'::jsonb),
    'products', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'description', description,
                                  'packKg', pack_kg, 'priceRp', price_rp) order by sort, name)
                          from public.products where active), '[]'::jsonb)
  )
$$;

-- ───────────────────────────── Hak akses ─────────────────────────────
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.sites to authenticated;
grant select on public.coin_settings, public.site_content, public.audit_log to authenticated;
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

grant execute on function public.public_settings() to anon, authenticated;
grant execute on function public.current_coin_settings() to anon, authenticated;
grant execute on function public.is_admin(), public.is_app_user() to anon, authenticated;
grant execute on function public.rotate_site_qr(uuid) to authenticated;
grant execute on function public.set_coin_settings(numeric, numeric, numeric, integer, integer, text, timestamptz) to authenticated;
grant execute on function public.cancel_coin_settings(bigint) to authenticated;
grant execute on function public.set_site_content(text, jsonb), public.reset_site_content(text) to authenticated;
grant execute on function public.valid_content(text, jsonb), public.new_qr_token() to authenticated;
