-- =====================================================================
--  مُرْتَقٍ — واجب المرة الجاية
--  شغّله مرة واحدة: Supabase → SQL Editor → New query → الصق → Run
--  (آمن لو اتشغّل أكتر من مرة، وما بيمسحش أي بيانات)
-- =====================================================================

-- واجب واحد مفتوح لكل طفل من كل نوع (مراجعة / حفظ جديد). السورة بتتشال منه لما المدرس يقيّمها
create table if not exists public.homework (
  learner_id  uuid not null references public.learners on delete cascade,
  kind        text not null check (kind in ('new','review')),
  surahs      int[] not null check (cardinality(surahs) between 1 and 114),
  note        text check (length(note) <= 500),
  due_date    date,
  updated_at  timestamptz not null default now(),
  primary key (learner_id, kind)
);

-- السور اللي الطفل علّم إنه راجعها في البيت
create table if not exists public.homework_ticks (
  learner_id  uuid not null references public.learners on delete cascade,
  kind        text not null check (kind in ('new','review')),
  surah       int  not null check (surah between 1 and 114),
  created_at  timestamptz not null default now(),
  primary key (learner_id, kind, surah)
);

alter table public.homework       enable row level security;
alter table public.homework_ticks enable row level security;

drop policy if exists hw_select on public.homework;
create policy hw_select on public.homework for select to authenticated using (public.can_view_learner(learner_id));
drop policy if exists hw_write on public.homework;
create policy hw_write on public.homework for all to authenticated
  using (public.can_teach_learner(learner_id)) with check (public.can_teach_learner(learner_id));

drop policy if exists hwt_select on public.homework_ticks;
create policy hwt_select on public.homework_ticks for select to authenticated using (public.can_view_learner(learner_id));
drop policy if exists hwt_write on public.homework_ticks;
create policy hwt_write on public.homework_ticks for all to authenticated
  using (exists (select 1 from public.learners l where l.id = learner_id and l.family_id = auth.uid()))
  with check (exists (select 1 from public.learners l where l.id = learner_id and l.family_id = auth.uid()));
drop policy if exists hwt_teacher_delete on public.homework_ticks;
create policy hwt_teacher_delete on public.homework_ticks for delete to authenticated using (public.can_teach_learner(learner_id));

grant select, insert, update, delete on public.homework, public.homework_ticks to authenticated, service_role;
