-- =====================================================================
--  مُرْتَقٍ — نقاط لعبة «رحلة النور» لكل طالب
--  مسودة: لم تُشغَّل ولم تُجرَّب بعد. راجعها قبل التشغيل.
--  Supabase → SQL Editor → New query → الصق → Run
--  آمن لو اتشغّل أكتر من مرة، وما بيمسحش أي بيانات.
-- =====================================================================
create table if not exists public.nour_progress (
  learner_id  uuid not null references public.learners on delete cascade,
  stage       text not null check (stage in ('114','113','112','111','110','109','108','107','106','exam')),
  best        int  not null default 0 check (best between 0 and 200),
  updated_at  timestamptz not null default now(),
  primary key (learner_id, stage)
);
alter table public.nour_progress enable row level security;

-- القراءة: الأسرة والمدرس والمالك
drop policy if exists nour_select on public.nour_progress;
create policy nour_select on public.nour_progress for select to authenticated
  using (public.can_view_learner(learner_id));

-- الكتابة: الأسرة لأولادها فقط، زي tajweed_progress
drop policy if exists nour_write on public.nour_progress;
create policy nour_write on public.nour_progress for all to authenticated
  using (exists (select 1 from public.learners l where l.id = learner_id and l.family_id = auth.uid()))
  with check (exists (select 1 from public.learners l where l.id = learner_id and l.family_id = auth.uid()));

grant select, insert, update, delete on public.nour_progress to authenticated, service_role;
