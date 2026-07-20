alter table public.generation_runs drop constraint if exists generation_runs_status_check;
alter table public.generation_runs add constraint generation_runs_status_check check (status in ('succeeded', 'failed', 'cancelled'));
