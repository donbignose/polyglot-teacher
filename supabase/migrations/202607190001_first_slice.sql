create table public.learners (
  id uuid primary key,
  profile jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.language_worlds (
  target_language_code text primary key,
  topology jsonb not null,
  created_at timestamptz not null default now()
);

create table public.learner_maps (
  learner_id uuid not null references public.learners(id) on delete cascade,
  journey_id uuid not null,
  target_language_code text not null references public.language_worlds(target_language_code),
  overlay jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (learner_id, journey_id)
);

create table public.encounters (
  id uuid primary key,
  learner_id uuid not null references public.learners(id) on delete cascade,
  journey_id uuid not null,
  encounter jsonb not null,
  teaching_context jsonb not null,
  learner_response text,
  feedback text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.learner_evidence (
  id uuid primary key,
  learner_id uuid not null references public.learners(id) on delete cascade,
  journey_id uuid not null,
  encounter_id uuid not null references public.encounters(id),
  city_key text not null,
  evidence jsonb not null,
  created_at timestamptz not null default now()
);

create table public.reference_notes (
  id text primary key,
  city_key text not null,
  note jsonb not null,
  created_at timestamptz not null default now()
);

create index learner_evidence_learner_city_idx on public.learner_evidence(learner_id, city_key);
create index reference_notes_city_idx on public.reference_notes(city_key);

alter table public.learners enable row level security;
alter table public.language_worlds enable row level security;
alter table public.learner_maps enable row level security;
alter table public.encounters enable row level security;
alter table public.learner_evidence enable row level security;
alter table public.reference_notes enable row level security;

comment on table public.learner_evidence is 'Append-only observations proposed by tutor models and accepted by the Learning Map module.';
