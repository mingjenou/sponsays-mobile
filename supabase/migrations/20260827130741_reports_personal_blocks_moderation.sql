-- Task 4D.1: private user reports, personal candidate blocks, and manually
-- administered global moderation suppressions. Candidate identity is minimal
-- and reports derive that identity from the user's persisted recommendation.

create table public.recommendation_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  recommendation_id uuid references public.recommendations(id) on delete set null,
  provider text not null default '',
  provider_id text not null default '',
  candidate_kind text not null default 'PLACE',
  reason text not null,
  notes text,
  status text not null default 'SUBMITTED',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  constraint recommendation_reports_candidate_kind_check
    check (candidate_kind in ('PLACE', 'EVENT', 'ACTIVITY')),
  constraint recommendation_reports_reason_check
    check (reason in (
      'CLOSED_OR_GONE',
      'EVENT_CANCELLED_OR_OVER',
      'INCORRECT_INFORMATION',
      'WRONG_LOCATION',
      'UNSAFE',
      'INAPPROPRIATE',
      'DUPLICATE_OR_WRONG_RESULT',
      'OTHER'
    )),
  constraint recommendation_reports_notes_length_check
    check (notes is null or char_length(notes) <= 500),
  constraint recommendation_reports_status_check
    check (status in ('SUBMITTED', 'REVIEWED', 'DISMISSED')),
  constraint recommendation_reports_provider_length_check
    check (char_length(provider) between 1 and 100),
  constraint recommendation_reports_provider_id_length_check
    check (char_length(provider_id) between 1 and 500)
);

create unique index recommendation_reports_user_recommendation_unique
  on public.recommendation_reports (user_id, recommendation_id)
  where recommendation_id is not null;

create index recommendation_reports_status_created_idx
  on public.recommendation_reports (status, created_at);

create or replace function public.derive_recommendation_report_identity()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  owned_recommendation public.recommendations%rowtype;
begin
  if (select auth.uid()) is null or new.recommendation_id is null then
    raise exception 'A persisted owned recommendation is required.' using errcode = '42501';
  end if;

  select recommendation.*
  into owned_recommendation
  from public.recommendations as recommendation
  where recommendation.id = new.recommendation_id
    and recommendation.user_id = (select auth.uid());

  if not found then
    raise exception 'A persisted owned recommendation is required.' using errcode = '42501';
  end if;

  if owned_recommendation.source is null
    or owned_recommendation.external_place_id is null
    or owned_recommendation.candidate_kind not in ('PLACE', 'EVENT', 'ACTIVITY') then
    raise exception 'The recommendation identity is incomplete.' using errcode = '23514';
  end if;

  new.user_id := (select auth.uid());
  new.provider := owned_recommendation.source;
  new.provider_id := owned_recommendation.external_place_id;
  new.candidate_kind := owned_recommendation.candidate_kind;
  new.status := 'SUBMITTED';
  new.reviewed_at := null;
  return new;
end;
$$;

revoke all on function public.derive_recommendation_report_identity()
  from public, anon, authenticated;

create trigger recommendation_reports_derive_identity
before insert on public.recommendation_reports
for each row execute function public.derive_recommendation_report_identity();

create table public.candidate_suppressions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  provider text not null,
  provider_id text not null,
  status text not null,
  reason text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint candidate_suppressions_status_check
    check (status in ('REVIEW_REQUIRED', 'SUPPRESSED')),
  constraint candidate_suppressions_reason_check
    check (reason in (
      'USER_BLOCK',
      'SAFETY_REVIEW',
      'LEGAL_REVIEW',
      'USER_REPORT_THRESHOLD',
      'MODERATION_POLICY',
      'PROVIDER_SUPPRESSION'
    )),
  constraint candidate_suppressions_scope_check
    check (
      (
        user_id is not null
        and status = 'SUPPRESSED'
        and reason = 'USER_BLOCK'
      )
      or
      (
        user_id is null
        and reason in (
          'SAFETY_REVIEW',
          'LEGAL_REVIEW',
          'USER_REPORT_THRESHOLD',
          'MODERATION_POLICY',
          'PROVIDER_SUPPRESSION'
        )
      )
    ),
  constraint candidate_suppressions_provider_length_check
    check (char_length(provider) between 1 and 100),
  constraint candidate_suppressions_provider_id_length_check
    check (char_length(provider_id) between 1 and 500)
);

create unique index candidate_suppressions_personal_identity_unique
  on public.candidate_suppressions (user_id, provider, provider_id)
  where user_id is not null;

create unique index candidate_suppressions_global_identity_unique
  on public.candidate_suppressions (provider, provider_id)
  where user_id is null;

create index candidate_suppressions_lookup_idx
  on public.candidate_suppressions (provider, provider_id, status);

create trigger candidate_suppressions_set_updated_at
before update on public.candidate_suppressions
for each row execute function public.set_updated_at();

alter table public.recommendation_reports enable row level security;
alter table public.candidate_suppressions enable row level security;

revoke all on table public.recommendation_reports from anon, authenticated;
revoke all on table public.candidate_suppressions from anon, authenticated;
grant select, insert on table public.recommendation_reports to authenticated;
grant select, insert, delete on table public.candidate_suppressions to authenticated;
grant all on table public.recommendation_reports to service_role;
grant all on table public.candidate_suppressions to service_role;

create policy "Users can select own recommendation reports"
on public.recommendation_reports for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can insert reports for own recommendations"
on public.recommendation_reports for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and status = 'SUBMITTED'
  and reviewed_at is null
  and recommendation_id is not null
  and exists (
    select 1
    from public.recommendations as owned_recommendation
    where owned_recommendation.id = recommendation_reports.recommendation_id
      and owned_recommendation.user_id = (select auth.uid())
  )
);

create policy "Users can select own and global suppressions"
on public.candidate_suppressions for select to authenticated
using (user_id is null or (select auth.uid()) = user_id);

create policy "Users can insert own personal blocks"
on public.candidate_suppressions for insert to authenticated
with check (
  user_id = (select auth.uid())
  and status = 'SUPPRESSED'
  and reason = 'USER_BLOCK'
);

create policy "Users can delete own personal blocks"
on public.candidate_suppressions for delete to authenticated
using (
  user_id = (select auth.uid())
  and status = 'SUPPRESSED'
  and reason = 'USER_BLOCK'
);
