-- ============================================================================
-- SALGUEIRAL VTT (Plataforma RPG Casaro World)
-- Query única completa para executar no SQL Editor do Supabase.
-- ============================================================================

-- 1. Estado global da mesa (portas, turno atual, música do Mestre, névoa, cena)
create table if not exists public.rpg_state (
  id text primary key,
  locks jsonb not null default '{}'::jsonb,
  turn_token_id text,
  music_override text not null default '',
  fog_enabled boolean not null default true,
  active_scene text not null default 'v',
  pull_nonce bigint not null default 0,
  pois jsonb not null default '[]'::jsonb,
  npc_sheets jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by text
);

alter table public.rpg_state add column if not exists pois jsonb not null default '[]'::jsonb;
alter table public.rpg_state add column if not exists npc_sheets jsonb not null default '{}'::jsonb;

insert into public.rpg_state (id)
values ('salgueiral')
on conflict (id) do nothing;

-- 2. Tokens na mesa (1 linha por token para edição simultânea sem conflitos)
create table if not exists public.rpg_tokens (
  id text primary key,
  name text not null,
  scene text not null default 'v',
  x double precision not null,
  y double precision not null,
  color text not null default '#6b4fa0',
  avatar_key text,
  custom_image text,
  owner text,
  only_visible text,
  is_pc boolean not null default false,
  darkvision boolean not null default false,
  torch boolean not null default false,
  in_initiative boolean not null default false,
  initiative text default '',
  hp integer,
  hp_max integer,
  conditions jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- Necessário para o Supabase Realtime incluir o ID no evento DELETE
alter table public.rpg_tokens replica identity full;

create index if not exists idx_rpg_tokens_scene
  on public.rpg_tokens (scene);

create index if not exists idx_rpg_tokens_owner
  on public.rpg_tokens (owner);

-- 3. Histórico sincronizado de rolagem de dados (públicas e ocultas só para o Mestre)
create table if not exists public.rpg_dice_rolls (
  id uuid primary key default gen_random_uuid(),
  roller_name text not null,
  roller_role text not null default 'player',
  die_sides integer not null,
  quantity integer not null default 1,
  modifier integer not null default 0,
  mode text,
  results jsonb not null,
  keep_mask jsonb not null,
  total integer not null,
  expr text not null,
  crit text default '',
  is_secret boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_rpg_dice_rolls_created_at
  on public.rpg_dice_rolls (created_at desc);

-- 4. Permissões e Row Level Security (RLS)
grant usage on schema public to anon, authenticated;
grant all on table public.rpg_state to anon, authenticated;
grant all on table public.rpg_tokens to anon, authenticated;
grant all on table public.rpg_dice_rolls to anon, authenticated;

alter table public.rpg_state enable row level security;
alter table public.rpg_tokens enable row level security;
alter table public.rpg_dice_rolls enable row level security;

drop policy if exists "rpg_state_all" on public.rpg_state;
create policy "rpg_state_all" on public.rpg_state
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "rpg_tokens_all" on public.rpg_tokens;
create policy "rpg_tokens_all" on public.rpg_tokens
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "rpg_dice_rolls_all" on public.rpg_dice_rolls;
create policy "rpg_dice_rolls_all" on public.rpg_dice_rolls
  for all to anon, authenticated using (true) with check (true);

-- 5. Ativar Supabase Realtime nas 3 tabelas
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rpg_state'
  ) then
    alter publication supabase_realtime add table public.rpg_state;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rpg_tokens'
  ) then
    alter publication supabase_realtime add table public.rpg_tokens;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rpg_dice_rolls'
  ) then
    alter publication supabase_realtime add table public.rpg_dice_rolls;
  end if;
end $$;
