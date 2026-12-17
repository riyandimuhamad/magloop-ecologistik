-- Magloop fase 4: buku besar (ledger) GreenCoin dan penukaran.
-- Saldo TIDAK disimpan sebagai angka: saldo = jumlah baris ledger. Baris ledger hanya ditulis fungsi server,
-- tidak bisa diubah atau dihapus. Koreksi = baris baru berjenis 'koreksi' dengan alasan dan nama admin.
--
-- Jalankan setelah migrasi fase 3.

create type public.ledger_kind as enum (
  'setoran',     -- + dapur, dari jemput yang dikonfirmasi
  'upah',        -- + driver, dari jemput yang dikonfirmasi
  'tukar',       -- − saat penukaran diajukan (koin langsung ditahan)
  'tukar_batal', -- + pengembalian bila penukaran dibatalkan / ditolak
  'koreksi'      -- ± oleh admin, wajib alasan
);

create type public.redemption_status as enum ('diajukan', 'dibayar', 'ditolak', 'dibatalkan');

create table public.redemptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  gc integer not null check (gc > 0),
  rp_per_gc numeric(10, 2) not null,           -- nilai tukar dikunci saat diajukan
  rupiah numeric(14, 0) not null,
  coin_settings_id bigint references public.coin_settings (id),
  method text not null check (method in ('bank', 'ewallet')),
  provider text not null check (char_length(provider) between 2 and 40),
  account_no text not null check (account_no ~ '^[0-9]{5,30}$'),
  account_name text not null check (char_length(account_name) between 2 and 80),
  status public.redemption_status not null default 'diajukan',
  transfer_ref text check (transfer_ref is null or char_length(transfer_ref) <= 120),
  reject_reason text check (reject_reason is null or char_length(reject_reason) <= 500),
  processed_by uuid references public.profiles (id) on delete set null,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);
create index redemptions_user_idx on public.redemptions (user_id, created_at desc);
create index redemptions_status_idx on public.redemptions (status, created_at);
-- Satu penukaran terbuka per orang: mencegah saldo ditarik berkali-kali sebelum diproses.
create unique index redemptions_one_open on public.redemptions (user_id) where status = 'diajukan';

create table public.ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete restrict,
  amount numeric(12, 2) not null check (amount <> 0),
  kind public.ledger_kind not null,
  pickup_id uuid references public.pickups (id) on delete restrict,
  redemption_id uuid references public.redemptions (id) on delete restrict,
  weight_kg numeric(7, 2),
  gc_per_kg numeric(8, 2),                     -- tarif yang dipakai (tidak berlaku surut)
  coin_settings_id bigint references public.coin_settings (id),
  reason text check (reason is null or char_length(reason) <= 500),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((kind in ('setoran', 'upah')) = (pickup_id is not null)),
  check ((kind in ('tukar', 'tukar_batal')) = (redemption_id is not null)),
  check (kind <> 'koreksi' or char_length(coalesce(reason, '')) >= 10)
);
create index ledger_user_idx on public.ledger (user_id, created_at desc);
-- Satu setoran menghasilkan paling banyak satu baris setoran + satu baris upah; tidak bisa terkredit dua kali.
create unique index ledger_once_per_pickup on public.ledger (pickup_id, kind) where pickup_id is not null;
create unique index ledger_once_per_redemption on public.ledger (redemption_id, kind) where redemption_id is not null;

-- Buku besar tidak bisa diubah atau dihapus oleh siapa pun lewat aplikasi, termasuk admin.
create or replace function public.ledger_immutable()
returns trigger language plpgsql as $$
begin
  raise exception 'Buku besar GreenCoin tidak bisa diubah atau dihapus. Buat koreksi.' using errcode = '42501';
end $$;
create trigger ledger_no_update before update or delete on public.ledger for each row execute function public.ledger_immutable();

alter table public.ledger enable row level security;
create policy "ledger: milik sendiri atau admin" on public.ledger
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

alter table public.redemptions enable row level security;
create policy "penukaran: milik sendiri atau admin" on public.redemptions
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- ───────────────────────────── Saldo ─────────────────────────────
create or replace function public.balance_of(p_user uuid)
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount), 0) from public.ledger where user_id = p_user
$$;

-- Ringkasan untuk pengguna yang sedang masuk.
create or replace function public.my_coin_summary()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'balance', coalesce(sum(amount), 0),
    'earned', coalesce(sum(amount) filter (where kind in ('setoran', 'upah')), 0),
    'redeemed', coalesce((select sum(gc) from public.redemptions where user_id = auth.uid() and status = 'dibayar'), 0),
    'held', coalesce((select sum(gc) from public.redemptions where user_id = auth.uid() and status = 'diajukan'), 0),
    'kg', coalesce(sum(weight_kg) filter (where kind in ('setoran', 'upah')), 0)
  )
  from public.ledger where user_id = auth.uid()
$$;

-- Admin: saldo semua pengguna yang punya baris ledger.
create or replace function public.user_balances()
returns table (user_id uuid, full_name text, org_name text, role public.user_role, status public.account_status, balance numeric, earned numeric, last_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.org_name, p.role, p.status,
         coalesce(sum(l.amount), 0), coalesce(sum(l.amount) filter (where l.kind in ('setoran', 'upah')), 0), max(l.created_at)
  from public.profiles p join public.ledger l on l.user_id = p.id
  where public.is_admin()
  group by p.id
  order by 6 desc
$$;

-- Admin: kewajiban koin yang beredar (dalam GC dan rupiah dengan nilai tukar berlaku).
create or replace function public.coin_totals()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare cs public.coin_settings := public.current_coin_settings();
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  return jsonb_build_object(
    'outstanding', (select coalesce(sum(amount), 0) from public.ledger),
    'held', (select coalesce(sum(gc), 0) from public.redemptions where status = 'diajukan'),
    'heldRp', (select coalesce(sum(rupiah), 0) from public.redemptions where status = 'diajukan'),
    'paidMonthRp', (select coalesce(sum(rupiah), 0) from public.redemptions where status = 'dibayar' and processed_at >= date_trunc('month', now())),
    'issuedMonth', (select coalesce(sum(amount), 0) from public.ledger where kind in ('setoran', 'upah') and created_at >= date_trunc('month', now())),
    'rpPerGc', cs.rp_per_gc
  );
end $$;

-- ───────────────────────────── Kredit dari setoran ─────────────────────────────
-- Dipanggil trigger saat jemput menjadi 'dikonfirmasi' (oleh dapur, admin, atau konfirmasi otomatis).
create or replace function public.credit_pickup(p_pickup uuid)
returns void language plpgsql security definer set search_path = public as $$
declare p public.pickups; cs public.coin_settings;
begin
  select * into p from public.pickups where id = p_pickup;
  if p.gc_dapur is null then return; end if;
  select * into cs from public.coin_settings where id = p.coin_settings_id;
  if p.gc_dapur > 0 then
    insert into public.ledger (user_id, amount, kind, pickup_id, weight_kg, gc_per_kg, coin_settings_id, created_by)
    values (p.dapur_id, p.gc_dapur, 'setoran', p.id, p.weight_kg,
            round(cs.dapur_gc_per_kg * case when p.grade = 'B' then cs.grade_b_percent / 100.0 else 1 end, 2), cs.id, auth.uid())
    on conflict do nothing;
  end if;
  if p.driver_id is not null and p.gc_driver > 0 then
    insert into public.ledger (user_id, amount, kind, pickup_id, weight_kg, gc_per_kg, coin_settings_id, created_by)
    values (p.driver_id, p.gc_driver, 'upah', p.id, p.weight_kg, cs.driver_gc_per_kg, cs.id, auth.uid())
    on conflict do nothing;
  end if;
end $$;

create or replace function public.pickup_credit_trigger()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'dikonfirmasi' and old.status is distinct from 'dikonfirmasi' then
    perform public.credit_pickup(new.id);
  end if;
  return null;
end $$;
-- Ditunda sampai akhir transaksi: potret koin ditulis di UPDATE terpisah sesudah status berubah.
create constraint trigger z_pickup_credit after update on public.pickups
  deferrable initially deferred for each row execute function public.pickup_credit_trigger();

-- Setoran yang sudah dikonfirmasi di fase 3 (sebelum ledger ada) dikreditkan sekarang.
do $$
declare r record;
begin
  for r in select id from public.pickups where status in ('dikonfirmasi', 'diterima') and gc_dapur is not null loop
    perform public.credit_pickup(r.id);
  end loop;
end $$;

-- ───────────────────────────── Penukaran ─────────────────────────────
create or replace function public.request_redemption(p_gc integer, p_method text, p_provider text, p_account_no text, p_account_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  cs public.coin_settings := public.current_coin_settings();
  bal numeric; new_id uuid; acct text := regexp_replace(coalesce(p_account_no, ''), '[^0-9]', '', 'g');
begin
  if not (public.has_role('dapur') or public.has_role('driver')) then raise exception 'Hanya dapur dan driver aktif yang bisa menukar koin' using errcode = '42501'; end if;
  -- Kunci per pengguna: dua pengajuan bersamaan tidak bisa sama-sama lolos cek saldo.
  perform pg_advisory_xact_lock(hashtext('saldo:' || auth.uid()::text));
  if exists (select 1 from public.redemptions where user_id = auth.uid() and status = 'diajukan') then
    raise exception 'Masih ada penukaran yang sedang diproses';
  end if;
  if p_gc is null or p_gc < cs.min_redeem_gc then raise exception 'Minimal tukar % GC', cs.min_redeem_gc; end if;
  bal := public.balance_of(auth.uid());
  if p_gc > bal then raise exception 'Saldo tidak cukup (saldo % GC)', trunc(bal); end if;
  if p_method not in ('bank', 'ewallet') then raise exception 'Pilih bank atau dompet digital'; end if;
  if char_length(trim(coalesce(p_provider, ''))) < 2 then raise exception 'Isi nama bank / dompet digital'; end if;
  if acct !~ '^[0-9]{5,30}$' then raise exception 'Nomor rekening / akun belum benar'; end if;
  if char_length(trim(coalesce(p_account_name, ''))) < 2 then raise exception 'Isi nama pemilik rekening'; end if;

  insert into public.redemptions (user_id, gc, rp_per_gc, rupiah, coin_settings_id, method, provider, account_no, account_name)
  values (auth.uid(), p_gc, cs.rp_per_gc, round(p_gc * cs.rp_per_gc), cs.id, p_method, trim(p_provider), acct, trim(p_account_name))
  returning id into new_id;
  insert into public.ledger (user_id, amount, kind, redemption_id, coin_settings_id, created_by)
  values (auth.uid(), -p_gc, 'tukar', new_id, cs.id, auth.uid());
  return new_id;
end $$;

create or replace function public.cancel_redemption(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r public.redemptions;
begin
  select * into r from public.redemptions where id = p_id for update;
  if not found or r.user_id <> auth.uid() then raise exception 'Penukaran tidak ditemukan' using errcode = 'P0002'; end if;
  if r.status <> 'diajukan' then raise exception 'Penukaran ini sudah diproses'; end if;
  update public.redemptions set status = 'dibatalkan', processed_at = now() where id = r.id;
  insert into public.ledger (user_id, amount, kind, redemption_id, created_by, reason)
  values (r.user_id, r.gc, 'tukar_batal', r.id, auth.uid(), 'Dibatalkan pemilik');
end $$;

-- Admin: tandai sudah ditransfer (wajib nomor referensi) atau tolak (wajib alasan; koin kembali).
create or replace function public.process_redemption(p_id uuid, p_action text, p_ref text default null, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare r public.redemptions;
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  select * into r from public.redemptions where id = p_id for update;
  if not found then raise exception 'Penukaran tidak ditemukan' using errcode = 'P0002'; end if;
  if r.status <> 'diajukan' then raise exception 'Penukaran ini sudah diproses'; end if;
  if r.user_id = auth.uid() then raise exception 'Penukaran milik sendiri diproses admin lain'; end if;
  if p_action = 'bayar' then
    if char_length(trim(coalesce(p_ref, ''))) < 3 then raise exception 'Isi nomor referensi transfer'; end if;
    update public.redemptions set status = 'dibayar', transfer_ref = trim(p_ref), processed_by = auth.uid(), processed_at = now() where id = r.id;
  elsif p_action = 'tolak' then
    if char_length(trim(coalesce(p_reason, ''))) < 5 then raise exception 'Tulis alasan penolakan (minimal 5 huruf)'; end if;
    update public.redemptions set status = 'ditolak', reject_reason = trim(p_reason), processed_by = auth.uid(), processed_at = now() where id = r.id;
    insert into public.ledger (user_id, amount, kind, redemption_id, created_by, reason)
    values (r.user_id, r.gc, 'tukar_batal', r.id, auth.uid(), 'Ditolak: ' || trim(p_reason));
  else
    raise exception 'Tindakan tidak dikenal';
  end if;
end $$;

-- ───────────────────────────── Koreksi ─────────────────────────────
create or replace function public.adjust_balance(p_user uuid, p_amount numeric, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'Saldo sendiri dikoreksi admin lain'; end if;
  if p_amount is null or p_amount = 0 or abs(p_amount) > 100000 then raise exception 'Jumlah koreksi tidak wajar'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 10 then raise exception 'Tulis alasan koreksi (minimal 10 huruf)'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'Pengguna tidak ditemukan'; end if;
  perform pg_advisory_xact_lock(hashtext('saldo:' || p_user::text));
  if public.balance_of(p_user) + p_amount < 0 then raise exception 'Koreksi membuat saldo minus'; end if;
  insert into public.ledger (user_id, amount, kind, created_by, reason) values (p_user, round(p_amount, 2), 'koreksi', auth.uid(), trim(p_reason));
end $$;

-- ───────────────────────────── Log ─────────────────────────────
-- Keputusan admin atas penukaran dan koreksi saldo tercatat di audit_log.
create trigger audit_redemptions after update on public.redemptions for each row execute function public.audit_row();
create or replace function public.audit_ledger_correction()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log (actor, action, table_name, row_id, after)
  values (auth.uid(), 'insert', 'ledger', new.id::text, jsonb_build_object('user_id', new.user_id, 'amount', new.amount, 'reason', new.reason));
  return null;
end $$;
create trigger audit_ledger after insert on public.ledger for each row when (new.kind = 'koreksi') execute function public.audit_ledger_correction();

-- ───────────────────────────── Hak akses ─────────────────────────────
revoke all on public.ledger, public.redemptions from anon, authenticated;
grant select on public.ledger, public.redemptions to authenticated;

revoke execute on function public.balance_of(uuid), public.my_coin_summary(), public.user_balances(), public.coin_totals(),
  public.credit_pickup(uuid), public.pickup_credit_trigger(), public.ledger_immutable(),
  public.request_redemption(integer, text, text, text, text), public.cancel_redemption(uuid),
  public.process_redemption(uuid, text, text, text), public.adjust_balance(uuid, numeric, text), public.audit_ledger_correction()
  from public, anon, authenticated;
grant execute on function public.my_coin_summary(), public.user_balances(), public.coin_totals(),
  public.request_redemption(integer, text, text, text, text), public.cancel_redemption(uuid),
  public.process_redemption(uuid, text, text, text), public.adjust_balance(uuid, numeric, text)
  to authenticated;
