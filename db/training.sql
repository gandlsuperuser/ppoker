create table if not exists public.poker_training_hands (
  id text primary key,
  opponent text not null check (opponent in ('local', 'cfr')),
  mode text not null check (mode in ('coaching', 'free_play')),
  outcome text not null check (outcome in ('win', 'loss', 'tie')),
  pot integer not null check (pot between 0 and 100000),
  showdown boolean not null,
  created_at timestamptz not null default now()
);

create index if not exists poker_training_hands_created_idx
  on public.poker_training_hands (created_at desc);

alter table public.poker_training_hands enable row level security;
revoke all on public.poker_training_hands from public, anon, authenticated;
grant select, insert on public.poker_training_hands to service_role;
