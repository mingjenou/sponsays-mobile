-- Task 4B.7: persist provider-independent source labels for recommendations and plans.
-- Apply through the reviewed Supabase migration workflow; never from the app.

alter table public.recommendations
  add column if not exists source_name text,
  add column if not exists source_type text;

alter table public.planned_experiences
  add column if not exists source_name text,
  add column if not exists source_type text;
