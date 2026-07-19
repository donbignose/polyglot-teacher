create table public.generation_runs (
  id uuid primary key,
  provider text not null,
  model text not null,
  role text not null,
  prompt_version text not null,
  schema_version text not null,
  latency_ms integer not null,
  status text not null check (status in ('succeeded', 'failed')),
  input_tokens integer,
  output_tokens integer,
  error text,
  created_at timestamptz not null default now()
);

alter table public.generation_runs enable row level security;
