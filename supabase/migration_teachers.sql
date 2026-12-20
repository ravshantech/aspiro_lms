-- ============================================================================
-- Migration: Add Teacher Role & Group-Teacher Allocation
-- Run this once in Supabase SQL Editor.
-- ============================================================================

-- 1. Expand profiles.role constraint to include 'teacher'
alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('admin', 'teacher', 'student'));

-- 2. Create group_teachers junction table (supports 1 or multiple teachers per group)
create table if not exists public.group_teachers (
  group_id uuid not null references public.groups(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (group_id, teacher_id)
);

create index if not exists idx_group_teachers_teacher on public.group_teachers(teacher_id);
create index if not exists idx_group_teachers_group on public.group_teachers(group_id);

-- 3. Helper functions (SECURITY DEFINER to avoid RLS recursion)
create or replace function public.is_teacher()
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
      and role = 'teacher'
  );
$$;

create or replace function public.is_teacher_of_group(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.group_teachers
    where group_id = p_group_id
      and teacher_id = auth.uid()
  );
$$;

create or replace function public.is_teacher_of_student(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    join public.group_teachers gt on gt.group_id = p.group_id
    where p.id = p_student_id
      and p.role = 'student'
      and gt.teacher_id = auth.uid()
  );
$$;

-- 4. Update redeem_reward RPC so teachers can also redeem rewards for their own students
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
  v_actor_id uuid := auth.uid();
  v_student_balance integer;
  v_reward record;
  v_redemption_id uuid;
begin
  if not (public.is_admin() or (public.is_teacher() and public.is_teacher_of_student(p_student_id))) then
    raise exception 'Faqat admin yoki guruh o''qituvchisi sovg''a berishi mumkin';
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

  update public.rewards
  set stock_count = stock_count - 1
  where id = p_reward_id;

  insert into public.coin_logs (student_id, amount, reason, created_by)
  values (
    p_student_id,
    -v_reward.cost_coins,
    'Sovg''a olindi: ' || v_reward.title,
    v_actor_id
  );

  insert into public.reward_redemptions (student_id, reward_id, cost_coins)
  values (p_student_id, p_reward_id, v_reward.cost_coins)
  returning id into v_redemption_id;

  return v_redemption_id;
end;
$$;

-- 5. Enable RLS on group_teachers & add Teacher RLS policies
alter table public.group_teachers enable row level security;

drop policy if exists "Admins full access on group_teachers" on public.group_teachers;
create policy "Admins full access on group_teachers"
  on public.group_teachers for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Teachers can read own group_teachers" on public.group_teachers;
create policy "Teachers can read own group_teachers"
  on public.group_teachers for select
  to authenticated
  using (teacher_id = auth.uid());

-- Groups: teachers can update their own assigned groups
drop policy if exists "Teachers can update assigned groups" on public.groups;
create policy "Teachers can update assigned groups"
  on public.groups for update
  to authenticated
  using (public.is_teacher() and public.is_teacher_of_group(id))
  with check (public.is_teacher() and public.is_teacher_of_group(id));

-- Profiles: teachers can read students in their assigned groups
drop policy if exists "Teachers can read assigned students" on public.profiles;
create policy "Teachers can read assigned students"
  on public.profiles for select
  to authenticated
  using (public.is_teacher() and public.is_teacher_of_group(group_id) and role = 'student');

-- Attendance: teachers have full access for their assigned groups
drop policy if exists "Teachers full access on assigned attendance" on public.attendance;
create policy "Teachers full access on assigned attendance"
  on public.attendance for all
  to authenticated
  using (public.is_teacher() and public.is_teacher_of_group(group_id))
  with check (public.is_teacher() and public.is_teacher_of_group(group_id));

-- Coin logs: teachers have full access for students in their assigned groups
drop policy if exists "Teachers full access on assigned coin_logs" on public.coin_logs;
create policy "Teachers full access on assigned coin_logs"
  on public.coin_logs for all
  to authenticated
  using (public.is_teacher() and public.is_teacher_of_student(student_id))
  with check (public.is_teacher() and public.is_teacher_of_student(student_id));

-- Tuition payments: teachers have full access for students in their assigned groups
drop policy if exists "Teachers full access on assigned tuition_payments" on public.tuition_payments;
create policy "Teachers full access on assigned tuition_payments"
  on public.tuition_payments for all
  to authenticated
  using (public.is_teacher() and public.is_teacher_of_student(student_id))
  with check (public.is_teacher() and public.is_teacher_of_student(student_id));

-- Reward redemptions: teachers can read redemptions for their assigned students
drop policy if exists "Teachers can read assigned reward_redemptions" on public.reward_redemptions;
create policy "Teachers can read assigned reward_redemptions"
  on public.reward_redemptions for select
  to authenticated
  using (public.is_teacher() and public.is_teacher_of_student(student_id));
