-- Fase 6: laporan dampak & notifikasi WhatsApp.
-- Laporan dihitung dari data yang tercatat (berat timbang, panen, pesanan, buku koin). Tidak ada angka perkiraan.
-- Notifikasi ditulis ke antrean (outbox) oleh pemicu di database, lalu dikirim fungsi server `kirim-wa`
-- (Supabase Edge Function) lewat gerbang WhatsApp. Token gerbang hanya ada di server.

-- ───────────────────────────── Laporan ─────────────────────────────
-- Zona waktu laporan: WIB. Berat yang dihitung = setoran berstatus dikonfirmasi/diterima (nilai C tidak diangkut).
create or replace function public.month_wib(t timestamptz)
returns date language sql immutable as $$
  select date_trunc('month', t at time zone 'Asia/Jakarta')::date
$$;

create or replace function public.impact_report(p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  t0 timestamptz := (p_from::timestamp at time zone 'Asia/Jakarta');
  t1 timestamptz := ((p_to + 1)::timestamp at time zone 'Asia/Jakarta');
  result jsonb;
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 3660 then raise exception 'Rentang tanggal tidak wajar'; end if;

  with months as (
    select generate_series(date_trunc('month', p_from::timestamp), date_trunc('month', p_to::timestamp), interval '1 month')::date as m
  ),
  pk as (
    select public.month_wib(weighed_at) m, sum(weight_kg) kg, count(*) n, count(distinct site_id) sites
    from public.pickups where status in ('dikonfirmasi', 'diterima') and weighed_at >= t0 and weighed_at < t1 group by 1
  ),
  hv as (
    select date_trunc('month', harvested_on::timestamp)::date m, sum(kasgot_kg) kasgot, sum(larva_kg) larva, count(*) n
    from public.batches where status = 'dipanen' and harvested_on between p_from and p_to group by 1
  ),
  od as (
    select public.month_wib(paid_at) m, sum(kg_total) kg, sum(subtotal_rp) rp, count(*) n
    from public.orders where paid_at is not null and status <> 'dibatalkan' and paid_at >= t0 and paid_at < t1 group by 1
  ),
  gc as (
    select public.month_wib(created_at) m, sum(amount) filter (where kind = 'setoran') dapur, sum(amount) filter (where kind = 'upah') driver
    from public.ledger where kind in ('setoran', 'upah') and created_at >= t0 and created_at < t1 group by 1
  ),
  rd as (
    select public.month_wib(processed_at) m, sum(rupiah) rp, count(*) n
    from public.redemptions where status = 'dibayar' and processed_at >= t0 and processed_at < t1 group by 1
  ),
  mrows as (
    select months.m,
      coalesce(pk.kg, 0) kg, coalesce(pk.n, 0) pickups, coalesce(pk.sites, 0) sites,
      coalesce(hv.kasgot, 0) kasgot, coalesce(hv.larva, 0) larva, coalesce(hv.n, 0) harvests,
      coalesce(od.kg, 0) sold_kg, coalesce(od.rp, 0) sales_rp, coalesce(od.n, 0) orders,
      coalesce(gc.dapur, 0) gc_dapur, coalesce(gc.driver, 0) gc_driver,
      coalesce(rd.rp, 0) redeemed_rp
    from months
    left join pk on pk.m = months.m left join hv on hv.m = months.m left join od on od.m = months.m
    left join gc on gc.m = months.m left join rd on rd.m = months.m
  )
  select jsonb_build_object(
    'from', p_from, 'to', p_to,
    'months', coalesce((select jsonb_agg(to_jsonb(mrows) order by m) from mrows), '[]'),
    'totals', jsonb_build_object(
      'kg', (select coalesce(sum(weight_kg), 0) from public.pickups where status in ('dikonfirmasi', 'diterima') and weighed_at >= t0 and weighed_at < t1),
      'pickups', (select count(*) from public.pickups where status in ('dikonfirmasi', 'diterima') and weighed_at >= t0 and weighed_at < t1),
      'sites', (select count(distinct site_id) from public.pickups where status in ('dikonfirmasi', 'diterima') and weighed_at >= t0 and weighed_at < t1),
      'rejected', (select count(*) from public.pickups where status = 'ditolak' and weighed_at >= t0 and weighed_at < t1),
      'kasgot', (select coalesce(sum(kasgot), 0) from mrows),
      'larva', (select coalesce(sum(larva), 0) from mrows),
      'batch_input', (select coalesce(sum(coalesce(p.received_weight_kg, p.weight_kg)), 0) from public.pickups p join public.batches b on b.id = p.batch_id
                      where b.status = 'dipanen' and b.harvested_on between p_from and p_to),
      'sold_kg', (select coalesce(sum(sold_kg), 0) from mrows),
      'sales_rp', (select coalesce(sum(sales_rp), 0) from mrows),
      'orders', (select coalesce(sum(orders), 0) from mrows),
      'gc_dapur', (select coalesce(sum(gc_dapur), 0) from mrows),
      'gc_driver', (select coalesce(sum(gc_driver), 0) from mrows),
      'redeemed_rp', (select coalesce(sum(redeemed_rp), 0) from mrows)
    ),
    'sites', coalesce((
      select jsonb_agg(x order by x.kg desc) from (
        select s.id, s.name, s.city, s.kind, pr.org_name as org, sum(p.weight_kg) kg, count(*) pickups
        from public.pickups p join public.sites s on s.id = p.site_id join public.profiles pr on pr.id = s.owner_id
        where p.status in ('dikonfirmasi', 'diterima') and p.weighed_at >= t0 and p.weighed_at < t1
        group by s.id, s.name, s.city, s.kind, pr.org_name
      ) x), '[]')
  ) into result;
  return result;
end $$;

-- Ringkasan untuk dapur sendiri: 12 bulan terakhir per bulan.
create or replace function public.my_impact()
returns jsonb language sql stable security definer set search_path = public as $$
  with months as (
    select generate_series(date_trunc('month', (now() at time zone 'Asia/Jakarta') - interval '11 months'),
                           date_trunc('month', now() at time zone 'Asia/Jakarta'), interval '1 month')::date m
  ),
  pk as (
    select public.month_wib(weighed_at) m, sum(weight_kg) kg, count(*) n
    from public.pickups where dapur_id = auth.uid() and status in ('dikonfirmasi', 'diterima') group by 1
  )
  select jsonb_build_object(
    'months', (select jsonb_agg(jsonb_build_object('m', months.m, 'kg', coalesce(pk.kg, 0), 'pickups', coalesce(pk.n, 0)) order by months.m)
               from months left join pk on pk.m = months.m),
    'total_kg', (select coalesce(sum(kg), 0) from pk),
    'total_pickups', (select coalesce(sum(n), 0) from pk),
    'since', (select min(m) from pk)
  )
  where auth.uid() is not null
$$;

-- ───────────────────────────── Notifikasi WhatsApp ─────────────────────────────
alter table public.profiles add column wa_notify boolean not null default true;

create table public.notify_settings (
  id smallint primary key default 1 check (id = 1),
  enabled boolean not null default false,
  app_url text check (app_url is null or app_url ~ '^https?://[^ ]{3,200}$'),
  admin_phone text check (admin_phone is null or admin_phone ~ '^62[0-9]{8,13}$'),
  events text[] not null default array[
    'akun_baru', 'akun_aktif', 'jemput_dijadwalkan', 'jemput_tugas', 'jemput_ditimbang', 'jemput_dipersoalkan',
    'tukar_diajukan', 'tukar_selesai', 'pesanan_baru', 'pesanan_dikonfirmasi', 'pesanan_bukti', 'pesanan_bukti_ditolak',
    'pesanan_dibayar', 'pesanan_dikirim'
  ],
  updated_at timestamptz not null default now()
);
insert into public.notify_settings (id) values (1);
create trigger notify_settings_touch before update on public.notify_settings for each row execute function public.pickup_touch();
create trigger audit_notify_settings after update on public.notify_settings for each row execute function public.audit_row();
alter table public.notify_settings enable row level security;
create policy "notifikasi: admin membaca" on public.notify_settings for select to authenticated using (public.is_admin());
create policy "notifikasi: admin mengubah" on public.notify_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

create table public.notifications (
  id bigint generated always as identity primary key,
  event text not null,
  user_id uuid references public.profiles (id) on delete cascade,   -- null = nomor admin
  phone text not null check (phone ~ '^62[0-9]{8,13}$'),
  body text not null check (char_length(body) between 1 and 2000),
  status text not null default 'menunggu' check (status in ('menunggu', 'mengirim', 'terkirim', 'gagal', 'manual')),
  attempts smallint not null default 0,
  last_error text,
  claimed_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_status_idx on public.notifications (status, created_at);
alter table public.notifications enable row level security;
create policy "notifikasi: admin membaca antrean" on public.notifications for select to authenticated using (public.is_admin());

-- Antrekan satu pesan bila notifikasi aktif, peristiwa dipilih admin, dan penerima tidak mematikan notifikasi.
create or replace function public.queue_wa(p_event text, p_user uuid, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare ns public.notify_settings; ph text; ok boolean;
begin
  select * into ns from public.notify_settings where id = 1;
  if not found or not ns.enabled or not (p_event = any (ns.events)) then return; end if;
  if p_user is null then
    ph := ns.admin_phone;
  else
    select phone, wa_notify and status <> 'nonaktif' into ph, ok from public.profiles where id = p_user;
    if not coalesce(ok, false) then return; end if;
  end if;
  if ph is null then return; end if;
  insert into public.notifications (event, user_id, phone, body)
  values (p_event, p_user, ph, left(p_body, 2000));
end $$;

-- Tautan ke halaman tertentu (bila alamat aplikasi diisi admin).
create or replace function public.app_link(p_path text)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(E'\n' || rtrim(app_url, '/') || p_path, '') from public.notify_settings where id = 1
$$;

create or replace function public.rp(n numeric)
returns text language sql immutable as $$
  select 'Rp' || replace(to_char(round(n), 'FM999,999,999,990'), ',', '.')
$$;

create or replace function public.kg_text(n numeric)
returns text language sql immutable as $$
  select replace(trim(trailing '.' from trim(trailing '0' from to_char(n, 'FM999999990.00'))), '.', ',') || ' kg'
$$;

-- Pemicu tidak boleh menggagalkan transaksi utama: kesalahan notifikasi hanya dicatat sebagai peringatan.
create or replace function public.notify_profiles()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    if tg_op = 'INSERT' and new.status = 'menunggu' then
      perform public.queue_wa('akun_baru', null, format('Pendaftar baru menunggu verifikasi: %s (%s, %s).',
        coalesce(nullif(new.full_name, ''), 'tanpa nama'), new.role, coalesce(new.city, 'kota belum diisi')) || public.app_link('/app/admin/verifikasi'));
    elsif tg_op = 'UPDATE' and new.status = 'aktif' and old.status is distinct from 'aktif' then
      perform public.queue_wa('akun_aktif', new.id, format('Halo %s, akun Magloop Anda sudah aktif. Silakan masuk untuk mulai.',
        coalesce(nullif(split_part(new.full_name, ' ', 1), ''), 'Bapak/Ibu')) || public.app_link('/masuk'));
    end if;
  exception when others then raise warning 'notifikasi profil gagal: %', sqlerrm;
  end;
  return null;
end $$;
create trigger notify_profiles after insert or update of status on public.profiles for each row execute function public.notify_profiles();

create or replace function public.notify_pickups()
returns trigger language plpgsql security definer set search_path = public as $$
declare s public.sites; drv text; tgl text;
begin
  begin
    select * into s from public.sites where id = new.site_id;
    tgl := to_char(new.scheduled_date, 'DD-MM-YYYY') || coalesce(' pukul ' || to_char(new.scheduled_time, 'HH24:MI'), '');
    -- Driver baru ditugaskan / diganti.
    if new.driver_id is not null and new.driver_id is distinct from old.driver_id and new.status in ('dijadwalkan', 'dalam_perjalanan') then
      perform public.queue_wa('jemput_tugas', new.driver_id, format('Tugas jemput baru: %s, %s. Jadwal %s.', s.name, s.address, tgl)
        || public.app_link('/app/tugas'));
      select full_name into drv from public.profiles where id = new.driver_id;
      perform public.queue_wa('jemput_dijadwalkan', new.dapur_id, format('Jemput sisa dapur di %s dijadwalkan %s. Driver: %s.', s.name, tgl, coalesce(drv, '-'))
        || public.app_link('/app/jemput/' || new.id));
    end if;
    if new.status is distinct from old.status then
      if new.status = 'ditimbang' then
        perform public.queue_wa('jemput_ditimbang', new.dapur_id,
          format('Setoran %s sudah ditimbang: %s, nilai %s. Mohon periksa dan konfirmasi dalam 24 jam; setelah itu dikonfirmasi otomatis.',
            s.name, public.kg_text(new.weight_kg), new.grade) || public.app_link('/app/jemput/' || new.id));
      elsif new.status = 'dipersoalkan' then
        perform public.queue_wa('jemput_dipersoalkan', null, format('Keberatan timbang dari %s: %s', s.name, coalesce(new.dispute_reason, '-'))
          || public.app_link('/app/jemput/' || new.id));
      end if;
    end if;
  exception when others then raise warning 'notifikasi jemput gagal: %', sqlerrm;
  end;
  return null;
end $$;
create trigger notify_pickups after update on public.pickups for each row execute function public.notify_pickups();

create or replace function public.notify_redemptions()
returns trigger language plpgsql security definer set search_path = public as $$
declare who text;
begin
  begin
    if tg_op = 'INSERT' then
      select full_name into who from public.profiles where id = new.user_id;
      perform public.queue_wa('tukar_diajukan', null, format('Penukaran koin baru: %s, %s ke %s.', coalesce(who, '-'), public.rp(new.rupiah), new.provider)
        || public.app_link('/app/admin/penukaran'));
    elsif new.status is distinct from old.status and new.status = 'dibayar' then
      perform public.queue_wa('tukar_selesai', new.user_id, format('Penukaran %s GC sudah ditransfer: %s ke %s %s. Referensi: %s.',
        new.gc, public.rp(new.rupiah), new.provider, new.account_no, coalesce(new.transfer_ref, '-')) || public.app_link('/app/koin'));
    elsif new.status is distinct from old.status and new.status = 'ditolak' then
      perform public.queue_wa('tukar_selesai', new.user_id, format('Penukaran %s GC ditolak: %s. Koin sudah kembali ke saldo Anda.',
        new.gc, coalesce(new.reject_reason, '-')) || public.app_link('/app/koin'));
    end if;
  exception when others then raise warning 'notifikasi penukaran gagal: %', sqlerrm;
  end;
  return null;
end $$;
create trigger notify_redemptions after insert or update of status on public.redemptions for each row execute function public.notify_redemptions();

create or replace function public.notify_orders()
returns trigger language plpgsql security definer set search_path = public as $$
declare no text := 'MG-' || lpad(new.no::text, 5, '0'); who text; op uuid;
begin
  begin
    if tg_op = 'INSERT' then
      select full_name into who from public.profiles where id = new.petani_id;
      perform public.queue_wa('pesanan_baru', null, format('Pesanan kasgot baru %s dari %s (%s): %s, %s. Perlu konfirmasi stok & ongkir.',
        no, coalesce(who, '-'), new.city, public.kg_text(new.kg_total), public.rp(new.subtotal_rp)) || public.app_link('/app/pesanan/' || new.id));
    elsif new.status is distinct from old.status then
      if new.status = 'dikonfirmasi' and old.status = 'baru' then
        perform public.queue_wa('pesanan_dikonfirmasi', new.petani_id, format('Pesanan %s dikonfirmasi. Total %s (termasuk ongkir %s). Silakan transfer lalu unggah bukti di aplikasi.',
          no, public.rp(new.total_rp), public.rp(new.shipping_rp)) || public.app_link('/app/pesanan/' || new.id));
      elsif new.status = 'dikonfirmasi' and old.status = 'bukti_dikirim' then
        perform public.queue_wa('pesanan_bukti_ditolak', new.petani_id, format('Bukti transfer pesanan %s belum bisa diterima: %s. Silakan unggah ulang.',
          no, coalesce(new.admin_note, '-')) || public.app_link('/app/pesanan/' || new.id));
      elsif new.status = 'bukti_dikirim' then
        perform public.queue_wa('pesanan_bukti', null, format('Bukti transfer pesanan %s (%s) menunggu diperiksa.', no, public.rp(new.total_rp))
          || public.app_link('/app/pesanan/' || new.id));
      elsif new.status = 'dibayar' then
        for op in select id from public.profiles where role = 'operator' and status = 'aktif' loop
          perform public.queue_wa('pesanan_dibayar', op, format('Pesanan %s sudah dibayar: %s ke %s. Siapkan pengiriman.',
            no, public.kg_text(new.kg_total), new.city) || public.app_link('/app/pesanan/' || new.id));
        end loop;
      elsif new.status = 'dikirim' then
        perform public.queue_wa('pesanan_dikirim', new.petani_id, format('Pesanan %s sedang dikirim: %s. Tandai diterima di aplikasi setelah sampai.',
          no, coalesce(new.ship_note, '-')) || public.app_link('/app/pesanan/' || new.id));
      end if;
    end if;
  exception when others then raise warning 'notifikasi pesanan gagal: %', sqlerrm;
  end;
  return null;
end $$;
create trigger notify_orders after insert or update of status on public.orders for each row execute function public.notify_orders();

-- Dipakai fungsi server kirim-wa (peran service_role): ambil antrean dengan kunci agar tidak terkirim dua kali.
create or replace function public.claim_notifications(p_limit integer default 20)
returns setof public.notifications language plpgsql security definer set search_path = public as $$
begin
  -- Yang tersangkut di "mengirim" lebih dari 10 menit dikembalikan ke antrean.
  update public.notifications set status = 'menunggu' where status = 'mengirim' and claimed_at < now() - interval '10 minutes';
  return query
  update public.notifications n set status = 'mengirim', attempts = n.attempts + 1, claimed_at = now()
  where n.id in (
    select id from public.notifications where status = 'menunggu' order by created_at
    limit least(greatest(coalesce(p_limit, 20), 1), 100) for update skip locked
  )
  returning n.*;
end $$;

create or replace function public.finish_notification(p_id bigint, p_ok boolean, p_error text default null)
returns void language sql security definer set search_path = public as $$
  update public.notifications set
    status = case when p_ok then 'terkirim' when attempts >= 3 then 'gagal' else 'menunggu' end,
    sent_at = case when p_ok then now() end,
    last_error = case when p_ok then null else left(p_error, 500) end
  where id = p_id and status = 'mengirim'
$$;

-- Admin: kirim ulang yang gagal, tandai sudah dikirim manual (lewat WhatsApp sendiri), atau kirim pesan uji.
create or replace function public.retry_notification(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  update public.notifications set status = 'menunggu', attempts = 0, last_error = null where id = p_id and status = 'gagal';
  if not found then raise exception 'Hanya pesan gagal yang bisa dikirim ulang'; end if;
end $$;

create or replace function public.mark_notification_manual(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  update public.notifications set status = 'manual', sent_at = now() where id = p_id and status in ('menunggu', 'gagal');
  if not found then raise exception 'Pesan ini sudah diproses'; end if;
end $$;

create or replace function public.send_test_notification()
returns void language plpgsql security definer set search_path = public as $$
declare ns public.notify_settings;
begin
  if not public.is_admin() then raise exception 'Khusus admin' using errcode = '42501'; end if;
  select * into ns from public.notify_settings where id = 1;
  if ns.admin_phone is null then raise exception 'Isi dulu nomor WhatsApp admin'; end if;
  insert into public.notifications (event, user_id, phone, body)
  values ('uji', null, ns.admin_phone, 'Pesan uji dari Magloop. Bila pesan ini sampai, notifikasi WhatsApp sudah tersambung.');
end $$;

create or replace function public.notification_summary()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'menunggu', count(*) filter (where status in ('menunggu', 'mengirim')),
    'gagal', count(*) filter (where status = 'gagal'),
    'terkirim_7h', count(*) filter (where status in ('terkirim', 'manual') and sent_at > now() - interval '7 days'),
    'terakhir_terkirim', max(sent_at) filter (where status = 'terkirim')
  ) from public.notifications where public.is_admin()
$$;

-- ───────────────────────────── Hak akses ─────────────────────────────
revoke all on public.notify_settings, public.notifications from anon, authenticated;
grant select on public.notify_settings, public.notifications to authenticated;
grant update (enabled, app_url, admin_phone, events) on public.notify_settings to authenticated;

revoke execute on function public.impact_report(date, date), public.my_impact(), public.queue_wa(text, uuid, text),
  public.app_link(text), public.claim_notifications(integer), public.finish_notification(bigint, boolean, text),
  public.retry_notification(bigint), public.mark_notification_manual(bigint), public.send_test_notification(),
  public.notification_summary(), public.notify_profiles(), public.notify_pickups(), public.notify_redemptions(), public.notify_orders()
  from public, anon, authenticated;
grant execute on function public.impact_report(date, date), public.my_impact(), public.retry_notification(bigint),
  public.mark_notification_manual(bigint), public.send_test_notification(), public.notification_summary() to authenticated;
grant execute on function public.claim_notifications(integer), public.finish_notification(bigint, boolean, text) to service_role;
