-- LifeTrack AI — Phase 1–7 Supabase Schema
-- Run this SQL in your Supabase SQL Editor when enabling cloud sync.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null default '',
  age integer,
  height_cm numeric(5,1),
  weight_kg numeric(5,1),
  fitness_goal text not null default '',
  workout_experience text not null default '',
  available_equipment text[] not null default '{}',
  dietary_preference text not null default '',
  food_allergies text[] not null default '{}',
  wake_time text not null default '07:00',
  sleep_time text not null default '23:00',
  college_work_schedule jsonb not null default '{"type":"","startTime":"09:00","endTime":"17:00","days":["Mon","Tue","Wed","Thu","Fri"],"notes":""}'::jsonb,
  daily_study_hours numeric(4,1),
  daily_focus_hours numeric(4,1) not null default 4.0,
  subjects jsonb not null default '[]'::jsonb,
  primary_goals text[] not null default '{}',
  onboarding_completed boolean not null default false,
  theme_preference text not null default 'system',
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists age integer;
alter table public.profiles add column if not exists height_cm numeric(5,1);
alter table public.profiles add column if not exists weight_kg numeric(5,1);
alter table public.profiles add column if not exists fitness_goal text not null default '';
alter table public.profiles add column if not exists workout_experience text not null default '';
alter table public.profiles add column if not exists available_equipment text[] not null default '{}';
alter table public.profiles add column if not exists dietary_preference text not null default '';
alter table public.profiles add column if not exists food_allergies text[] not null default '{}';
alter table public.profiles add column if not exists college_work_schedule jsonb not null default '{"type":"","startTime":"09:00","endTime":"17:00","days":["Mon","Tue","Wed","Thu","Fri"],"notes":""}'::jsonb;
alter table public.profiles add column if not exists daily_study_hours numeric(4,1);
alter table public.profiles add column if not exists subjects jsonb not null default '[]'::jsonb;

create table if not exists public.routine_items (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  block text not null check (block in ('morning', 'deep_work', 'health', 'evening')),
  category text not null default 'routine',
  scheduled_time text not null default '08:00',
  end_time text not null default '08:30',
  duration_minutes integer not null default 30,
  recurrence text not null default 'daily',
  recurrence_days text[] not null default '{}',
  specific_date text,
  reminder_minutes_before integer,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.routine_items add column if not exists category text not null default 'routine';
alter table public.routine_items add column if not exists end_time text not null default '08:30';
alter table public.routine_items add column if not exists recurrence text not null default 'daily';
alter table public.routine_items add column if not exists recurrence_days text[] not null default '{}';
alter table public.routine_items add column if not exists specific_date text;
alter table public.routine_items add column if not exists reminder_minutes_before integer;

create table if not exists public.routine_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  routine_item_id text not null references public.routine_items(id) on delete cascade,
  completed_date date not null,
  completed_at timestamptz not null default now(),
  unique(user_id, routine_item_id, completed_date)
);

create table if not exists public.routine_reschedules (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  routine_item_id text not null references public.routine_items(id) on delete cascade,
  from_date date not null,
  to_date date not null,
  start_time text not null,
  end_time text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.calendar_events (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  event_date date not null,
  start_time text not null,
  end_time text not null,
  category text not null check (category in ('routine', 'study', 'fitness', 'nutrition', 'personal', 'deadline', 'wellness')),
  notes text not null default '',
  completed boolean not null default false,
  completed_at timestamptz,
  reminder_minutes_before integer,
  linked_routine_id text,
  linked_meal_id text,
  linked_workout_date text,
  created_at timestamptz not null default now()
);

alter table public.calendar_events add column if not exists completed boolean not null default false;
alter table public.calendar_events add column if not exists completed_at timestamptz;
alter table public.calendar_events add column if not exists reminder_minutes_before integer;
alter table public.calendar_events add column if not exists linked_routine_id text;
alter table public.calendar_events add column if not exists linked_meal_id text;
alter table public.calendar_events add column if not exists linked_workout_date text;
alter table public.calendar_events drop constraint if exists calendar_events_category_check;
alter table public.calendar_events add constraint calendar_events_category_check
  check (category in ('routine', 'study', 'fitness', 'nutrition', 'personal', 'deadline', 'wellness'));

create table if not exists public.study_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  courses jsonb not null default '[]'::jsonb,
  sessions jsonb not null default '[]'::jsonb,
  assignments jsonb not null default '[]'::jsonb,
  exams jsonb not null default '[]'::jsonb,
  revisions jsonb not null default '[]'::jsonb,
  skills jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.nutrition_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  diet_override text not null default '',
  day_plans jsonb not null default '{}'::jsonb,
  water_intake_ml jsonb not null default '{}'::jsonb,
  custom_foods jsonb not null default '[]'::jsonb,
  favorite_food_ids text[] not null default '{}',
  checked_grocery_items text[] not null default '{}',
  custom_grocery_items text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table if not exists public.fitness_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferred_workout_time text not null default '18:00',
  custom_day_types jsonb not null default '{}'::jsonb,
  active_draft jsonb,
  sessions jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- Phase 7: Sleep Logs & Assistant Workspace
create table if not exists public.wellness_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  sleep_logs jsonb not null default '{}'::jsonb,
  assistant_messages jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.routine_items enable row level security;
alter table public.routine_completions enable row level security;
alter table public.routine_reschedules enable row level security;
alter table public.calendar_events enable row level security;
alter table public.study_workspaces enable row level security;
alter table public.nutrition_workspaces enable row level security;
alter table public.fitness_workspaces enable row level security;
alter table public.wellness_workspaces enable row level security;

drop policy if exists "Users manage own profile" on public.profiles;
create policy "Users manage own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Users manage own routine items" on public.routine_items;
create policy "Users manage own routine items" on public.routine_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own routine completions" on public.routine_completions;
create policy "Users manage own routine completions" on public.routine_completions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own routine reschedules" on public.routine_reschedules;
create policy "Users manage own routine reschedules" on public.routine_reschedules
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own calendar events" on public.calendar_events;
create policy "Users manage own calendar events" on public.calendar_events
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own study workspace" on public.study_workspaces;
create policy "Users manage own study workspace" on public.study_workspaces
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own nutrition workspace" on public.nutrition_workspaces;
create policy "Users manage own nutrition workspace" on public.nutrition_workspaces
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own fitness workspace" on public.fitness_workspaces;
create policy "Users manage own fitness workspace" on public.fitness_workspaces
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own wellness workspace" on public.wellness_workspaces;
create policy "Users manage own wellness workspace" on public.wellness_workspaces
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
