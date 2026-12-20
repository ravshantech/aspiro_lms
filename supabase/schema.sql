-- ============================================================================
-- Aspiro Academy LMS Lite - Complete Database Schema, Triggers, RLS & Seed
-- Run this entire script in Supabase SQL Editor.
-- ============================================================================

-- Enable required extensions
create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. TABLES
-- ============================================================================

-- 1.1 Groups
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  schedule_days text not null default '',
  monthly_fee integer not null default 0 check (monthly_fee >= 0),
  created_at timestamptz not null default now()
);

-- 1.2 Profiles (linked to auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  username text not null unique,
  role text not null check (role in ('admin', 'student')),
  group_id uuid references public.groups(id) on delete set null,
  birth_date date,
  coin_balance integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_group_id on public.profiles(group_id);
create index if not exists idx_profiles_coin_balance on public.profiles(coin_balance desc);

-- 1.3 Attendance
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  date date not null,
  status text not null check (status in ('present', 'late', 'absent')),
  created_at timestamptz not null default now(),
  constraint attendance_student_date_unique unique (student_id, date)
);

create index if not exists idx_attendance_group_date on public.attendance(group_id, date);
create index if not exists idx_attendance_student_date on public.attendance(student_id, date desc);

-- 1.4 Coin Reasons
create table if not exists public.coin_reasons (
  id serial primary key,
  title text not null unique,
  max_coins integer not null check (max_coins > 0),
  is_auto boolean not null default false,
  auto_trigger text,
  is_active boolean not null default true
);

-- 1.5 Coin Logs
create table if not exists public.coin_logs (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  amount integer not null,
  reason text not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_coin_logs_student_created on public.coin_logs(student_id, created_at desc);

-- 1.6 Tuition Payments
create table if not exists public.tuition_payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  month_year text not null check (month_year ~ '^\d{4}-\d{2}$'),
  amount_paid integer not null default 0 check (amount_paid >= 0),
  status text not null default 'unpaid' check (status in ('paid', 'partial', 'unpaid')),
  paid_at timestamptz,
  note text,
  constraint tuition_payments_student_month_unique unique (student_id, month_year)
);

create index if not exists idx_tuition_payments_month on public.tuition_payments(month_year);

-- 1.7 Rewards
create table if not exists public.rewards (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  cost_coins integer not null check (cost_coins > 0),
  image_url text,
  stock_count integer not null default 0 check (stock_count >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 1.8 Reward Redemptions
create table if not exists public.reward_redemptions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  reward_id uuid not null references public.rewards(id) on delete restrict,
  cost_coins integer not null check (cost_coins > 0),
  redeemed_at timestamptz not null default now()
);

create index if not exists idx_reward_redemptions_student on public.reward_redemptions(student_id, redeemed_at desc);

-- ============================================================================
-- 2. SEED COIN REASONS (EXACT 9 RULES)
-- ============================================================================

insert into public.coin_reasons (title, max_coins, is_auto, auto_trigger, is_active)
values
  ('10-sanagacha oylik to''lov qildi', 15, true, 'early_tuition', true),
  ('Darsda faol qatnashdi', 2, false, null, true),
  ('Darsga kelgani uchun', 1, true, 'attendance_present', true),
  ('Do''stini taklif qildi va u to''lov qildi', 30, false, null, true),
  ('Testdan 1-o''rinni oldi', 10, false, null, true),
  ('Testdan 2-o''rinni oldi', 5, false, null, true),
  ('Testdan 3-o''rinni oldi', 3, false, null, true),
  ('Tug''ilgan kun', 20, true, 'birthday', true),
  ('Uyga vazifa bajarilgan', 2, false, null, true)
on conflict (title) do update set
  max_coins = excluded.max_coins,
  is_auto = excluded.is_auto,
  auto_trigger = excluded.auto_trigger,
  is_active = excluded.is_active;

-- ============================================================================
-- 3. TRIGGERS & HELPER FUNCTIONS
-- ============================================================================

-- 3.1 Auto-update profiles.coin_balance on coin_logs INSERT / DELETE / UPDATE
create or replace function public.sync_profile_coin_balance()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (tg_op = 'INSERT') then
    update public.profiles
    set coin_balance = coin_balance + new.amount
    where id = new.student_id;
    return new;
  elsif (tg_op = 'DELETE') then
    update public.profiles
    set coin_balance = coin_balance - old.amount
    where id = old.student_id;
    return old;
  elsif (tg_op = 'UPDATE') then
    if (old.student_id = new.student_id) then
      update public.profiles
      set coin_balance = coin_balance - old.amount + new.amount
      where id = new.student_id;
    else
      update public.profiles
      set coin_balance = coin_balance - old.amount
      where id = old.student_id;
      update public.profiles
      set coin_balance = coin_balance + new.amount
      where id = new.student_id;
    end if;
    return new;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_sync_profile_coin_balance on public.coin_logs;
create trigger trg_sync_profile_coin_balance
after insert or delete or update on public.coin_logs
for each row execute function public.sync_profile_coin_balance();

-- 3.2 Helper function to check if current user is admin (avoids RLS recursion)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- 3.3 Safe leaderboard RPC for students (exposes ONLY id, full_name, group_id, coin_balance)
create or replace function public.get_leaderboard()
returns table (
  id uuid,
  full_name text,
  group_id uuid,
  coin_balance integer
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.full_name, p.group_id, p.coin_balance
  from public.profiles p
  where p.role = 'student'
  order by p.coin_balance desc, p.full_name asc;
$$;

grant execute on function public.get_leaderboard() to authenticated;

-- 3.4 Atomic reward redemption RPC (Admin only)
create or replace function public.redeem_reward(
  p_student_id uuid,
  p_reward_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := auth.uid();
  v_student_balance integer;
  v_reward record;
  v_redemption_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Faqat admin sovg''a berishi mumkin';
  end if;

  select * into v_reward
  from public.rewards
  where id = p_reward_id
  for update;

  if not found then
    raise exception 'Sovg''a topilmadi';
  end if;

  if v_reward.stock_count <= 0 then
    raise exception 'Bu sovg''a omborda qolmagan';
  end if;

  select coin_balance into v_student_balance
  from public.profiles
  where id = p_student_id and role = 'student'
  for update;

  if not found then
    raise exception 'O''quvchi topilmadi';
  end if;

  if v_student_balance < v_reward.cost_coins then
    raise exception 'O''quvchining coin balansi yetarli emas';
  end if;

  -- Decrement stock
  update public.rewards
  set stock_count = stock_count - 1
  where id = p_reward_id;

  -- Deduct coins via coin_logs (trigger updates profiles.coin_balance)
  insert into public.coin_logs (student_id, amount, reason, created_by)
  values (
    p_student_id,
    -v_reward.cost_coins,
    'Sovg''a olindi: ' || v_reward.title,
    v_admin_id
  );

  -- Record redemption
  insert into public.reward_redemptions (student_id, reward_id, cost_coins)
  values (p_student_id, p_reward_id, v_reward.cost_coins)
  returning id into v_redemption_id;

  return v_redemption_id;
end;
$$;

grant execute on function public.redeem_reward(uuid, uuid) to authenticated;

-- ============================================================================
-- 4. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

alter table public.groups enable row level security;
alter table public.profiles enable row level security;
alter table public.attendance enable row level security;
alter table public.coin_reasons enable row level security;
alter table public.coin_logs enable row level security;
alter table public.tuition_payments enable row level security;
alter table public.rewards enable row level security;
alter table public.reward_redemptions enable row level security;

-- GROUPS
drop policy if exists "Admins full access on groups" on public.groups;
create policy "Admins full access on groups"
  on public.groups for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Students can read all groups" on public.groups;
create policy "Students can read all groups"
  on public.groups for select
  to authenticated
  using (true);

-- PROFILES
drop policy if exists "Admins full access on profiles" on public.profiles;
create policy "Admins full access on profiles"
  on public.profiles for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Students can read own profile" on public.profiles;
create policy "Students can read own profile"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

-- ATTENDANCE
drop policy if exists "Admins full access on attendance" on public.attendance;
create policy "Admins full access on attendance"
  on public.attendance for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Students can read own attendance" on public.attendance;
create policy "Students can read own attendance"
  on public.attendance for select
  to authenticated
  using (student_id = auth.uid());

-- COIN REASONS
drop policy if exists "Admins full access on coin_reasons" on public.coin_reasons;
create policy "Admins full access on coin_reasons"
  on public.coin_reasons for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Authenticated can read active coin_reasons" on public.coin_reasons;
create policy "Authenticated can read active coin_reasons"
  on public.coin_reasons for select
  to authenticated
  using (is_active = true);

-- COIN LOGS
drop policy if exists "Admins full access on coin_logs" on public.coin_logs;
create policy "Admins full access on coin_logs"
  on public.coin_logs for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Students can read own coin_logs" on public.coin_logs;
create policy "Students can read own coin_logs"
  on public.coin_logs for select
  to authenticated
  using (student_id = auth.uid());

-- TUITION PAYMENTS
drop policy if exists "Admins full access on tuition_payments" on public.tuition_payments;
create policy "Admins full access on tuition_payments"
  on public.tuition_payments for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Students can read own tuition_payments" on public.tuition_payments;
create policy "Students can read own tuition_payments"
  on public.tuition_payments for select
  to authenticated
  using (student_id = auth.uid());

-- REWARDS
drop policy if exists "Admins full access on rewards" on public.rewards;
create policy "Admins full access on rewards"
  on public.rewards for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Students can read active rewards" on public.rewards;
create policy "Students can read active rewards"
  on public.rewards for select
  to authenticated
  using (is_active = true);

-- REWARD REDEMPTIONS
drop policy if exists "Admins full access on reward_redemptions" on public.reward_redemptions;
create policy "Admins full access on reward_redemptions"
  on public.reward_redemptions for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Students can read own reward_redemptions" on public.reward_redemptions;
create policy "Students can read own reward_redemptions"
  on public.reward_redemptions for select
  to authenticated
  using (student_id = auth.uid());

-- ============================================================================
-- 5. REALTIME PUBLICATION
-- ============================================================================

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'profiles'
  ) then
    alter publication supabase_realtime add table public.profiles;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'coin_logs'
  ) then
    alter publication supabase_realtime add table public.coin_logs;
  end if;
end $$;

-- ============================================================================
-- 6. STORAGE BUCKET FOR REWARD IMAGES ('rewards')
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('rewards', 'rewards', true)
on conflict (id) do nothing;

drop policy if exists "Public read rewards bucket" on storage.objects;
create policy "Public read rewards bucket"
  on storage.objects for select
  using (bucket_id = 'rewards');

drop policy if exists "Admins insert rewards bucket" on storage.objects;
create policy "Admins insert rewards bucket"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'rewards' and public.is_admin());

drop policy if exists "Admins update rewards bucket" on storage.objects;
create policy "Admins update rewards bucket"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'rewards' and public.is_admin());

drop policy if exists "Admins delete rewards bucket" on storage.objects;
create policy "Admins delete rewards bucket"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'rewards' and public.is_admin());

insert into public.profiles (id, full_name, username, role)
values (
  '96d5423c-88e9-4c2f-bd46-d324c47df8df',
  'Aspiro Admin',
  'admin',
  'admin'
)
on conflict (id) do update set
  role = 'admin',
  full_name = excluded.full_name,
  username = excluded.username;

  do $$
begin
  -- Insert default admin profile if it doesn't exist
  insert into public.profiles (id, full_name, username, role)
  values (
    '96d5423c-88e9-4c2f-bd46-d324c47df8df',
    'Aspiro Admin',
    'admin',
    'admin'
  )
on conflict (id) do update set
    role = 'admin',
    full_name = excluded.full_name,
    username = excluded.username;
end $$;