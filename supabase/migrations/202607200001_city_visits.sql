drop table if exists public.learner_evidence;
drop table if exists public.encounters;

create table public.city_visits (
  id uuid primary key,
  learner_id uuid not null references public.learners(id) on delete cascade,
  journey_id uuid not null,
  city_key text not null,
  status text not null check (status in ('active', 'completed', 'aborted')),
  generation_id uuid,
  visit jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index one_active_city_visit_per_learner
  on public.city_visits(learner_id) where status = 'active';

create table public.visit_messages (
  id uuid primary key,
  visit_id uuid not null references public.city_visits(id) on delete cascade,
  sequence integer not null,
  role text not null check (role in ('learner', 'guide')),
  status text not null check (status in ('pending', 'completed', 'interrupted', 'failed')),
  message jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (visit_id, sequence)
);

create table public.learner_evidence (
  id uuid primary key,
  learner_id uuid not null references public.learners(id) on delete cascade,
  journey_id uuid not null,
  visit_id uuid not null references public.city_visits(id) on delete cascade,
  city_key text not null,
  dimension text not null check (dimension in ('recognition', 'comprehension', 'supported_production', 'independent_production', 'contextual_variation')),
  evidence jsonb not null,
  created_at timestamptz not null default now()
);

create index learner_evidence_learner_city_idx on public.learner_evidence(learner_id, city_key);

alter table public.city_visits enable row level security;
alter table public.visit_messages enable row level security;
alter table public.learner_evidence enable row level security;

comment on table public.learner_evidence is 'Append-only Visit observations accepted by the Learning Map module at Visit completion.';
