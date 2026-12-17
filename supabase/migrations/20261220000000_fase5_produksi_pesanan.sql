-- Magloop fase 5: rumah maggot (batch, panen, stok) dan pesanan kasgot oleh petani.
-- Stok, seperti koin, tidak disimpan sebagai angka: stok = jumlah catatan pergerakan (stock_moves),
-- yang tidak bisa diubah atau dihapus.
--
-- Jalankan setelah migrasi fase 4.

-- ───────────────────────────── Batch produksi ─────────────────────────────
create table public.batches (
  id uuid primary key default gen_random_uuid(),
  no integer generated always as identity unique,
  status text not null default 'berjalan' check (status in ('berjalan', 'dipanen', 'dibatalkan')),
  started_on date not null default current_date,
  notes text check (notes is null or char_length(notes) <= 500),
  harvested_on date,
  kasgot_kg numeric(10, 2) check (kasgot_kg is null or kasgot_kg >= 0),
  larva_kg numeric(10, 2) check (larva_kg is null or larva_kg >= 0),
  harvest_note text check (harvest_note is null or char_length(harvest_note) <= 500),
  created_by uuid references public.profiles (id) on delete set null,
  harvested_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.pickups add column batch_id uuid references public.batches (id) on delete restrict;
create index pickups_batch_idx on public.pickups (batch_id);

-- View dibuat ulang agar p.* ikut memuat batch_id (kolom view dikunci saat view dibuat).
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

-- Stok kasgot & larva: catatan bertanda (+ masuk, − keluar).
create table public.stock_moves (
  id bigint generated always as identity primary key,
  item text not null check (item in ('kasgot', 'larva')),
  kg numeric(10, 2) not null check (kg <> 0),
  kind text not null check (kind in ('panen', 'pesanan', 'pesanan_batal', 'koreksi')),
  batch_id uuid references public.batches (id) on delete restrict,
  order_id uuid,
  reason text check (reason is null or char_length(reason) <= 500),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((kind = 'panen') = (batch_id is not null)),
  check ((kind in ('pesanan', 'pesanan_batal')) = (order_id is not null)),
  check (kind <> 'koreksi' or char_length(coalesce(reason, '')) >= 10)
);
create index stock_moves_item_idx on public.stock_moves (item, created_at desc);
create unique index stock_once_per_batch on public.stock_moves (batch_id, item) where kind = 'panen';
create unique index stock_once_per_order on public.stock_moves (order_id, kind) where order_id is not null;

create trigger stock_no_update before update or delete on public.stock_moves for each row execute function public.ledger_immutable();

create or replace function public.stock_of(p_item text)
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(sum(kg), 0) from public.stock_moves where item = p_item
$$;

-- Ringkasan stok yang boleh dilihat semua pengguna yang masuk (petani melihat ketersediaan).
create or replace function public.stock_summary()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('kasgot', public.stock_of('kasgot'), 'larva', public.stock_of('larva'))
  where auth.uid() is not null
$$;

create or replace function public.is_operator_or_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role('operator') or public.is_admin()
$$;

-- Batch yang sedang berjalan atau sudah dipanen, beserta total kg masuk dari setoran.
create or replace view public.batch_cards with (security_barrier = true) as
select b.*,
  coalesce((select sum(coalesce(p.received_weight_kg, p.weight_kg)) from public.pickups p where p.batch_id = b.id), 0) as input_kg,
  (select count(*) from public.pickups p where p.batch_id = b.id) as pickup_count
from public.batches b
where public.is_operator_or_admin();

alter table public.batches enable row level security;
create policy "batch: operator & admin" on public.batches for select to authenticated using (public.is_operator_or_admin());
alter table public.stock_moves enable row level security;
create policy "stok: operator & admin" on public.stock_moves for select to authenticated using (public.is_operator_or_admin());

create or replace function public.create_batch(p_started date default current_date, p_notes text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare new_id uuid;
begin
  if not public.is_operator_or_admin() then raise exception 'Khusus operator rumah maggot' using errcode = '42501'; end if;
  if p_started > current_date or p_started < current_date - 60 then raise exception 'Tanggal mulai tidak wajar'; end if;
  insert into public.batches (started_on, notes, created_by) values (p_started, nullif(trim(p_notes), ''), auth.uid()) returning id into new_id;
  return new_id;
end $$;

-- Masukkan setoran yang sudah diterima ke batch yang sedang berjalan.
create or replace function public.add_pickups_to_batch(p_batch uuid, p_pickups uuid[])
returns integer language plpgsql security definer set search_path = public as $$
declare b public.batches; n integer;
begin
  if not public.is_operator_or_admin() then raise exception 'Khusus operator rumah maggot' using errcode = '42501'; end if;
  select * into b from public.batches where id = p_batch for update;
  if not found then raise exception 'Batch tidak ditemukan' using errcode = 'P0002'; end if;
  if b.status <> 'berjalan' then raise exception 'Batch ini sudah ditutup'; end if;
  if exists (select 1 from public.pickups where id = any (p_pickups) and (status <> 'diterima' or batch_id is not null)) then
    raise exception 'Hanya setoran yang sudah diterima dan belum masuk batch';
  end if;
  update public.pickups set batch_id = b.id where id = any (p_pickups);
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.remove_pickup_from_batch(p_pickup uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_operator_or_admin() then raise exception 'Khusus operator rumah maggot' using errcode = '42501'; end if;
  if not exists (select 1 from public.pickups p join public.batches b on b.id = p.batch_id where p.id = p_pickup and b.status = 'berjalan') then
    raise exception 'Setoran ini tidak ada di batch yang sedang berjalan';
  end if;
  update public.pickups set batch_id = null where id = p_pickup;
end $$;

-- Panen: tutup batch, catat kg kasgot & larva, stok bertambah.
create or replace function public.harvest_batch(p_batch uuid, p_kasgot numeric, p_larva numeric, p_note text default null, p_date date default current_date)
returns void language plpgsql security definer set search_path = public as $$
declare b public.batches; input numeric;
begin
  if not public.is_operator_or_admin() then raise exception 'Khusus operator rumah maggot' using errcode = '42501'; end if;
  select * into b from public.batches where id = p_batch for update;
  if not found then raise exception 'Batch tidak ditemukan' using errcode = 'P0002'; end if;
  if b.status <> 'berjalan' then raise exception 'Batch ini sudah ditutup'; end if;
  select coalesce(sum(coalesce(received_weight_kg, weight_kg)), 0) into input from public.pickups where batch_id = b.id;
  if input <= 0 then raise exception 'Batch belum berisi setoran'; end if;
  if p_kasgot is null or p_kasgot <= 0 or p_kasgot > input then raise exception 'Kasgot harus lebih dari 0 dan tidak melebihi berat masuk (% kg)', input; end if;
  if coalesce(p_larva, 0) < 0 or coalesce(p_larva, 0) > input then raise exception 'Berat larva tidak wajar'; end if;
  if p_date < b.started_on or p_date > current_date then raise exception 'Tanggal panen tidak wajar'; end if;
  update public.batches set status = 'dipanen', harvested_on = p_date, kasgot_kg = p_kasgot, larva_kg = coalesce(p_larva, 0),
    harvest_note = nullif(trim(p_note), ''), harvested_by = auth.uid() where id = b.id;
  insert into public.stock_moves (item, kg, kind, batch_id, created_by) values ('kasgot', p_kasgot, 'panen', b.id, auth.uid());
  if coalesce(p_larva, 0) > 0 then
    insert into public.stock_moves (item, kg, kind, batch_id, created_by) values ('larva', p_larva, 'panen', b.id, auth.uid());
  end if;
end $$;

create or replace function public.cancel_batch(p_batch uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare b public.batches;
begin
  if not public.is_operator_or_admin() then raise exception 'Khusus operator rumah maggot' using errcode = '42501'; end if;
  select * into b from public.batches where id = p_batch for update;
  if not found or b.status <> 'berjalan' then raise exception 'Batch ini tidak bisa dibatalkan'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 5 then raise exception 'Tulis alasan pembatalan'; end if;
  update public.pickups set batch_id = null where batch_id = b.id;
  update public.batches set status = 'dibatalkan', harvest_note = trim(p_reason) where id = b.id;
end $$;

create or replace function public.adjust_stock(p_item text, p_kg numeric, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_operator_or_admin() then raise exception 'Khusus operator rumah maggot' using errcode = '42501'; end if;
  if p_item not in ('kasgot', 'larva') then raise exception 'Jenis stok tidak dikenal'; end if;
  if p_kg is null or p_kg = 0 or abs(p_kg) > 100000 then raise exception 'Jumlah koreksi tidak wajar'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 10 then raise exception 'Tulis alasan koreksi (minimal 10 huruf)'; end if;
  perform pg_advisory_xact_lock(hashtext('stok:' || p_item));
  if public.stock_of(p_item) + p_kg < 0 then raise exception 'Koreksi membuat stok minus'; end if;
  insert into public.stock_moves (item, kg, kind, reason, created_by) values (p_item, round(p_kg, 2), 'koreksi', trim(p_reason), auth.uid());
end $$;

-- ───────────────────────────── Info pembayaran toko ─────────────────────────────
create table public.shop_settings (
  id smallint primary key default 1 check (id = 1),
  bank_name text check (bank_name is null or char_length(bank_name) <= 60),
  account_no text check (account_no is null or account_no ~ '^[0-9 .-]{5,40}$'),
  account_name text check (account_name is null or char_length(account_name) <= 80),
  payment_note text check (payment_note is null or char_length(payment_note) <= 500),
  shipping_note text check (shipping_note is null or char_length(shipping_note) <= 500),
  updated_at timestamptz not null default now()
);
insert into public.shop_settings (id) values (1);
create trigger shop_settings_touch before update on public.shop_settings for each row execute function public.pickup_touch();
alter table public.shop_settings enable row level security;
create policy "toko: dibaca pengguna masuk" on public.shop_settings for select to authenticated using (true);
create policy "toko: diubah admin" on public.shop_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());
create trigger audit_shop_settings after update on public.shop_settings for each row execute function public.audit_row();

-- ───────────────────────────── Pesanan ─────────────────────────────
create type public.order_status as enum ('baru', 'dikonfirmasi', 'bukti_dikirim', 'dibayar', 'dikirim', 'diterima', 'dibatalkan');

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  no integer generated always as identity unique,
  petani_id uuid not null references public.profiles (id) on delete restrict,
  status public.order_status not null default 'baru',
  items jsonb not null,                      -- potret: [{product_id, name, pack_kg, price_rp, qty}]
  kg_total numeric(10, 2) not null check (kg_total > 0),
  subtotal_rp integer not null check (subtotal_rp >= 0),
  shipping_rp integer check (shipping_rp is null or shipping_rp between 0 and 10000000),
  total_rp integer,
  address text not null check (char_length(address) between 10 and 300),
  city text not null check (char_length(city) between 2 and 80),
  phone text not null check (phone ~ '^62[0-9]{8,13}$'),
  note text check (note is null or char_length(note) <= 500),
  admin_note text check (admin_note is null or char_length(admin_note) <= 500),
  proof_path text,
  paid_at timestamptz,
  verified_by uuid references public.profiles (id) on delete set null,
  ship_note text check (ship_note is null or char_length(ship_note) <= 300),
  shipped_at timestamptz,
  received_at timestamptz,
  rating smallint check (rating is null or rating between 1 and 5),
  review text check (review is null or char_length(review) <= 1000),
  reviewed_at timestamptz,
  cancel_reason text check (cancel_reason is null or char_length(cancel_reason) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_petani_idx on public.orders (petani_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at);
alter table public.stock_moves add constraint stock_moves_order_fk foreign key (order_id) references public.orders (id) on delete restrict;
create trigger orders_touch before update on public.orders for each row execute function public.pickup_touch();

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  status public.order_status not null,
  actor uuid references public.profiles (id) on delete set null,
  note text,
  at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, at);

create or replace function public.can_see_order(p_petani uuid, p_status public.order_status)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    p_petani = auth.uid() or public.is_admin()
    or (public.has_role('operator') and p_status in ('dibayar', 'dikirim', 'diterima'))
  )
$$;

alter table public.orders enable row level security;
create policy "pesanan: pihak terkait" on public.orders for select to authenticated using (public.can_see_order(petani_id, status));
alter table public.order_events enable row level security;
create policy "riwayat pesanan: mengikuti pesanannya" on public.order_events for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id));

-- Pesanan + nama & kontak pemesan (operator perlu alamat untuk mengirim).
create or replace view public.order_cards with (security_barrier = true) as
select o.*, p.full_name as petani_name, p.org_name as petani_org
from public.orders o join public.profiles p on p.id = o.petani_id
where public.can_see_order(o.petani_id, o.status);

create or replace function public.order_log(p_order uuid, p_status public.order_status, p_note text default null)
returns void language sql security definer set search_path = public as $$
  insert into public.order_events (order_id, status, actor, note) values (p_order, p_status, auth.uid(), p_note)
$$;

create or replace function public.order_lock(p_order uuid)
returns public.orders language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Pesanan tidak ditemukan' using errcode = 'P0002'; end if;
  return o;
end $$;

-- Petani memesan. Harga & kemasan dipotret dari produk saat ini.
create or replace function public.place_order(p_items jsonb, p_address text, p_city text, p_phone text, p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  it jsonb; pr public.products; q integer; snap jsonb := '[]'::jsonb; kg numeric := 0; sub integer := 0; new_id uuid;
  ph text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
begin
  if not public.has_role('petani') then raise exception 'Hanya petani aktif yang bisa memesan' using errcode = '42501'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 20 then raise exception 'Pilih minimal satu produk'; end if;
  if ph like '0%' then ph := '62' || substr(ph, 2); end if;
  if ph !~ '^62[0-9]{8,13}$' then raise exception 'Nomor WhatsApp belum benar'; end if;
  if char_length(trim(coalesce(p_address, ''))) < 10 then raise exception 'Tulis alamat kirim lengkap'; end if;
  if char_length(trim(coalesce(p_city, ''))) < 2 then raise exception 'Isi kota / kabupaten'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    q := (it ->> 'qty')::integer;
    if q is null or q < 1 or q > 500 then raise exception 'Jumlah kemasan tidak wajar'; end if;
    select * into pr from public.products where id = (it ->> 'product_id')::uuid and active;
    if not found then raise exception 'Produk tidak tersedia'; end if;
    if snap @> jsonb_build_array(jsonb_build_object('product_id', pr.id)) then raise exception 'Produk ganda di pesanan'; end if;
    snap := snap || jsonb_build_array(jsonb_build_object('product_id', pr.id, 'name', pr.name, 'pack_kg', pr.pack_kg, 'price_rp', pr.price_rp, 'qty', q));
    kg := kg + pr.pack_kg * q;
    sub := sub + pr.price_rp * q;
  end loop;
  insert into public.orders (petani_id, items, kg_total, subtotal_rp, address, city, phone, note)
  values (auth.uid(), snap, kg, sub, trim(p_address), trim(p_city), ph, nullif(trim(p_note), ''))
  returning id into new_id;
  perform public.order_log(new_id, 'baru');
  return new_id;
end $$;

-- Admin: tetapkan ongkir dan alokasikan stok (stok berkurang sekarang, kembali bila batal).
create or replace function public.confirm_order(p_order uuid, p_shipping integer, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders := public.order_lock(p_order);
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  if o.status <> 'baru' then raise exception 'Pesanan ini sudah dikonfirmasi atau ditutup'; end if;
  if p_shipping is null or p_shipping < 0 or p_shipping > 10000000 then raise exception 'Ongkir tidak wajar'; end if;
  perform pg_advisory_xact_lock(hashtext('stok:kasgot'));
  if public.stock_of('kasgot') < o.kg_total then
    raise exception 'Stok kasgot tidak cukup (tersedia % kg, dibutuhkan % kg)', public.stock_of('kasgot'), o.kg_total;
  end if;
  insert into public.stock_moves (item, kg, kind, order_id, created_by) values ('kasgot', -o.kg_total, 'pesanan', o.id, auth.uid());
  update public.orders set status = 'dikonfirmasi', shipping_rp = p_shipping, total_rp = o.subtotal_rp + p_shipping,
    admin_note = nullif(trim(p_note), '') where id = o.id;
  perform public.order_log(o.id, 'dikonfirmasi', 'Ongkir Rp' || replace(to_char(p_shipping, 'FM999,999,990'), ',', '.'));
end $$;

create or replace function public.submit_payment_proof(p_order uuid, p_path text)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders := public.order_lock(p_order);
begin
  if o.petani_id <> auth.uid() then raise exception 'Pesanan ini bukan milik Anda' using errcode = '42501'; end if;
  if o.status not in ('dikonfirmasi', 'bukti_dikirim') then raise exception 'Pesanan ini tidak sedang menunggu pembayaran'; end if;
  if p_path is null or p_path not like o.id::text || '/%' then raise exception 'Berkas bukti tidak valid'; end if;
  update public.orders set status = 'bukti_dikirim', proof_path = p_path where id = o.id;
  perform public.order_log(o.id, 'bukti_dikirim');
end $$;

-- Admin memeriksa bukti: diterima → dibayar; ditolak → kembali menunggu bukti, dengan catatan.
create or replace function public.verify_payment(p_order uuid, p_ok boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders := public.order_lock(p_order);
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  if o.status <> 'bukti_dikirim' then raise exception 'Belum ada bukti bayar untuk diperiksa'; end if;
  if p_ok then
    update public.orders set status = 'dibayar', paid_at = now(), verified_by = auth.uid() where id = o.id;
    perform public.order_log(o.id, 'dibayar', nullif(trim(p_note), ''));
  else
    if char_length(trim(coalesce(p_note, ''))) < 5 then raise exception 'Tulis alasan bukti ditolak'; end if;
    update public.orders set status = 'dikonfirmasi', admin_note = trim(p_note) where id = o.id;
    perform public.order_log(o.id, 'dikonfirmasi', 'Bukti ditolak: ' || trim(p_note));
  end if;
end $$;

create or replace function public.ship_order(p_order uuid, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders := public.order_lock(p_order);
begin
  if not public.is_operator_or_admin() then raise exception 'Khusus operator atau admin' using errcode = '42501'; end if;
  if o.status <> 'dibayar' then raise exception 'Pesanan ini belum dibayar atau sudah dikirim'; end if;
  if char_length(trim(coalesce(p_note, ''))) < 3 then raise exception 'Isi kurir / nomor resi / nama pengantar'; end if;
  update public.orders set status = 'dikirim', ship_note = trim(p_note), shipped_at = now() where id = o.id;
  perform public.order_log(o.id, 'dikirim', trim(p_note));
end $$;

create or replace function public.receive_order(p_order uuid)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders := public.order_lock(p_order);
begin
  if o.petani_id <> auth.uid() and not public.is_admin() then raise exception 'Pesanan ini bukan milik Anda' using errcode = '42501'; end if;
  if o.status <> 'dikirim' then raise exception 'Pesanan ini belum dikirim'; end if;
  update public.orders set status = 'diterima', received_at = now() where id = o.id;
  perform public.order_log(o.id, 'diterima');
end $$;

create or replace function public.review_order(p_order uuid, p_rating integer, p_review text default null)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders := public.order_lock(p_order);
begin
  if o.petani_id <> auth.uid() then raise exception 'Pesanan ini bukan milik Anda' using errcode = '42501'; end if;
  if o.status <> 'diterima' then raise exception 'Ulasan bisa diberikan setelah pesanan diterima'; end if;
  if o.reviewed_at is not null then raise exception 'Pesanan ini sudah diulas'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Pilih 1 sampai 5 bintang'; end if;
  update public.orders set rating = p_rating, review = nullif(trim(p_review), ''), reviewed_at = now() where id = o.id;
end $$;

create or replace function public.cancel_order(p_order uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders := public.order_lock(p_order);
begin
  if char_length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Tulis alasan pembatalan'; end if;
  if public.is_admin() then
    if o.status not in ('baru', 'dikonfirmasi', 'bukti_dikirim', 'dibayar') then raise exception 'Pesanan ini tidak bisa dibatalkan lagi'; end if;
  elsif o.petani_id = auth.uid() then
    if o.status not in ('baru', 'dikonfirmasi') then raise exception 'Pembayaran sudah dikirim; hubungi tim untuk membatalkan'; end if;
  else
    raise exception 'Tidak diizinkan' using errcode = '42501';
  end if;
  -- Stok yang sudah dialokasikan kembali.
  if exists (select 1 from public.stock_moves where order_id = o.id and kind = 'pesanan') then
    insert into public.stock_moves (item, kg, kind, order_id, created_by, reason) values ('kasgot', o.kg_total, 'pesanan_batal', o.id, auth.uid(), trim(p_reason));
  end if;
  update public.orders set status = 'dibatalkan', cancel_reason = trim(p_reason) where id = o.id;
  perform public.order_log(o.id, 'dibatalkan', trim(p_reason));
end $$;

-- Pesanan yang dibayar sebelum dibatalkan admin perlu dikembalikan uangnya: dicatat di catatan admin.
create trigger audit_orders after update on public.orders for each row
  when (old.status is distinct from new.status) execute function public.audit_row();

-- ───────────────────────────── Bukti bayar (Storage) ─────────────────────────────
do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'Skema storage tidak ada; bagian bukti bayar dilewati';
    return;
  end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('order-proofs', 'order-proofs', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
  on conflict (id) do nothing;
  execute $p$
    create policy "bukti bayar: petani mengunggah" on storage.objects for insert to authenticated
    with check (
      bucket_id = 'order-proofs'
      and exists (select 1 from public.orders o where o.id::text = (storage.foldername(name))[1]
                  and o.petani_id = auth.uid() and o.status in ('dikonfirmasi', 'bukti_dikirim'))
    )$p$;
  execute $p$
    create policy "bukti bayar: pemilik & admin" on storage.objects for select to authenticated
    using (
      bucket_id = 'order-proofs'
      and exists (select 1 from public.orders o where o.id::text = (storage.foldername(name))[1]
                  and (o.petani_id = auth.uid() or public.is_admin()))
    )$p$;
end $$;

-- ───────────────────────────── Hak akses ─────────────────────────────
revoke all on public.batches, public.stock_moves, public.batch_cards, public.shop_settings, public.orders, public.order_events, public.order_cards from anon, authenticated;
grant select on public.batches, public.stock_moves, public.batch_cards, public.shop_settings, public.orders, public.order_events, public.order_cards to authenticated;
grant update (bank_name, account_no, account_name, payment_note, shipping_note) on public.shop_settings to authenticated;

revoke execute on function public.stock_of(text), public.stock_summary(), public.is_operator_or_admin(),
  public.create_batch(date, text), public.add_pickups_to_batch(uuid, uuid[]), public.remove_pickup_from_batch(uuid),
  public.harvest_batch(uuid, numeric, numeric, text, date), public.cancel_batch(uuid, text), public.adjust_stock(text, numeric, text),
  public.can_see_order(uuid, public.order_status), public.order_log(uuid, public.order_status, text), public.order_lock(uuid),
  public.place_order(jsonb, text, text, text, text), public.confirm_order(uuid, integer, text), public.submit_payment_proof(uuid, text),
  public.verify_payment(uuid, boolean, text), public.ship_order(uuid, text), public.receive_order(uuid),
  public.review_order(uuid, integer, text), public.cancel_order(uuid, text)
  from public, anon, authenticated;
grant execute on function public.stock_summary(), public.is_operator_or_admin(), public.can_see_order(uuid, public.order_status),
  public.create_batch(date, text), public.add_pickups_to_batch(uuid, uuid[]), public.remove_pickup_from_batch(uuid),
  public.harvest_batch(uuid, numeric, numeric, text, date), public.cancel_batch(uuid, text), public.adjust_stock(text, numeric, text),
  public.place_order(jsonb, text, text, text, text), public.confirm_order(uuid, integer, text), public.submit_payment_proof(uuid, text),
  public.verify_payment(uuid, boolean, text), public.ship_order(uuid, text), public.receive_order(uuid),
  public.review_order(uuid, integer, text), public.cancel_order(uuid, text)
  to authenticated;
