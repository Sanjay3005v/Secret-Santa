-- Secret Santa - Supabase Postgres Schema + Realtime + Strict Privacy RLS
-- Run this entire script in your Supabase project's SQL Editor.

create extension if not exists pgcrypto;

-- 1. Rooms table (publicly readable for live room sync; no secrets stored here)
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  admin_name text not null,
  budget numeric(10, 2) not null default 25,
  currency text not null default 'USD',
  exchange_date text not null default '',
  notes text not null default '',
  status text not null default 'waiting' check (status in ('waiting', 'drawn')),
  created_at timestamptz not null default now(),
  drawn_at timestamptz
);

-- 2. Room secrets (server-only: admin_token is never exposed to clients or Realtime)
create table if not exists public.room_secrets (
  room_id uuid primary key references public.rooms(id) on delete cascade,
  admin_token text not null
);

-- 3. Participants table
create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  name text not null,
  email text not null,
  gift_preferences text not null default '',
  avoid_email text not null default '',
  is_admin boolean not null default false,
  email_sent boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (room_id, email)
);

-- 4. Assignments table (STRICTLY SERVER-ONLY: zero client/Realtime access)
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  giver_id uuid not null references public.participants(id) on delete cascade,
  receiver_id uuid not null references public.participants(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (room_id, giver_id),
  check (giver_id <> receiver_id)
);

-- Indexes for fast lookups
create index if not exists idx_rooms_code on public.rooms(code);
create index if not exists idx_participants_room_id on public.participants(room_id);
create index if not exists idx_assignments_room_id on public.assignments(room_id);

-- Enable Row-Level Security on all tables
alter table public.rooms enable row level security;
alter table public.room_secrets enable row level security;
alter table public.participants enable row level security;
alter table public.assignments enable row level security;

-- Public read-only policies for rooms & participants (needed for Realtime across mobile & laptop)
-- All writes go through Next.js API routes using SUPABASE_SERVICE_ROLE_KEY.
drop policy if exists "Public can read rooms" on public.rooms;
create policy "Public can read rooms"
  on public.rooms for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can read participants" on public.participants;
create policy "Public can read participants"
  on public.participants for select
  to anon, authenticated
  using (true);

-- Notice: NO policies on room_secrets or assignments!
-- Only the server-side service_role key can access room_secrets and assignments.

-- Enable Supabase Realtime on rooms and participants ONLY (never assignments!)
alter publication supabase_realtime add table public.rooms;
alter publication supabase_realtime add table public.participants;
