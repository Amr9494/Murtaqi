-- =====================================================================
--  مُرْتَقٍ — اقتراح المواعيد من الطلاب الكبار وموافقة/تعديل المدرس
--  شغّله مرة واحدة بعد add-classroom.sql:
--  Supabase → SQL Editor → New query → الصق → Run
--  آمن لو اتشغّل أكتر من مرة، وما بيمسحش أي بيانات.
-- =====================================================================

create table if not exists public.appointment_proposals (
  id              uuid primary key default gen_random_uuid(),
  learner_id      uuid not null references public.learners on delete cascade,
  starts_at       timestamptz not null,
  minutes         int  not null default 30 check (minutes between 5 and 300),
  kind            text not null default 'mixed' check (kind in ('mixed','new','review','tajweed')),
  student_note    text check (length(student_note) <= 300),
  status          text not null default 'pending' check (status in ('pending','changes','approved','rejected')),
  teacher_note    text check (length(teacher_note) <= 300),
  suggested_at    timestamptz,
  appointment_id  uuid references public.appointments on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists ap_prop_learner_idx on public.appointment_proposals(learner_id, starts_at);
create index if not exists ap_prop_status_idx  on public.appointment_proposals(status, starts_at);
alter table public.appointment_proposals enable row level security;

-- القراءة: الطالب/الأسرة + المدرس/المساعد + المالك
drop policy if exists prop_select on public.appointment_proposals;
create policy prop_select on public.appointment_proposals for select to authenticated
  using (public.can_view_learner(learner_id));

-- الطالب يقترح ميعاد (بيبدأ pending بس)
drop policy if exists prop_student_insert on public.appointment_proposals;
create policy prop_student_insert on public.appointment_proposals for insert to authenticated
  with check (
    status = 'pending'
    and exists (select 1 from public.learners l where l.id = learner_id and l.family_id = auth.uid() and l.status = 'active')
  );

-- الطالب يعدّل اقتراحه ويرجّعه pending (لما المدرس يطلب تعديل أو قبل ما يرد)
drop policy if exists prop_student_update on public.appointment_proposals;
create policy prop_student_update on public.appointment_proposals for update to authenticated
  using (
    status in ('pending', 'changes')
    and exists (select 1 from public.learners l where l.id = learner_id and l.family_id = auth.uid())
  )
  with check (
    status = 'pending'
    and exists (select 1 from public.learners l where l.id = learner_id and l.family_id = auth.uid())
  );

-- المدرس يوافق أو يطلب تعديل أو يرفض
drop policy if exists prop_teacher_update on public.appointment_proposals;
create policy prop_teacher_update on public.appointment_proposals for update to authenticated
  using (public.can_teach_learner(learner_id))
  with check (public.can_teach_learner(learner_id));

-- الحذف: الطالب (لغى اقتراحه) أو المدرس
drop policy if exists prop_delete on public.appointment_proposals;
create policy prop_delete on public.appointment_proposals for delete to authenticated
  using (
    public.can_teach_learner(learner_id)
    or exists (select 1 from public.learners l where l.id = learner_id and l.family_id = auth.uid())
  );

grant select, insert, update, delete on public.appointment_proposals to authenticated, service_role;

do $$
begin
  alter publication supabase_realtime add table public.appointment_proposals;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
