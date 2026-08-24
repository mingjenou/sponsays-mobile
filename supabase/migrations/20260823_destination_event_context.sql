-- Task 4B.6: destination context, event provenance, and verified plan timing.
-- Apply through the reviewed Supabase migration workflow; never from the app.

alter table public.recommendation_sessions
  add column if not exists search_latitude double precision,
  add column if not exists search_longitude double precision,
  add column if not exists search_location_label text,
  add column if not exists search_timezone text,
  add column if not exists requested_datetime timestamptz;

alter table public.recommendations
  add column if not exists candidate_kind text not null default 'PLACE',
  add column if not exists source_url text,
  add column if not exists event_starts_at timestamptz,
  add column if not exists event_ends_at timestamptz;

alter table public.planned_experiences
  add column if not exists candidate_kind text not null default 'PLACE',
  add column if not exists time_zone text,
  add column if not exists ends_at timestamptz;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'recommendations_candidate_kind_check') then
    alter table public.recommendations add constraint recommendations_candidate_kind_check
      check (candidate_kind in ('PLACE', 'EVENT', 'ACTIVITY'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'planned_experiences_candidate_kind_check') then
    alter table public.planned_experiences add constraint planned_experiences_candidate_kind_check
      check (candidate_kind in ('PLACE', 'EVENT', 'ACTIVITY'));
  end if;
end $$;
