-- =====================================================================
--  مُرْتَقٍ — الحلقة الموحّدة، واجب التجويد، المواعيد، المساعدين ولينكات Meet
--  شغّله مرة واحدة: Supabase → SQL Editor → New query → الصق → Run
--  آمن لو اتشغّل أكتر من مرة. بيضيف جداول جديدة بس، وما بيمسحش ولا بيغيّر أي بيانات موجودة
--  (الحلقات والدرجات والسور والملصقات والواجب زي ما هي).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) المساعدين: مدرس (حساب مدرس متوافق عليه) بيساعد مدرس تاني في طلابه
-- ---------------------------------------------------------------------
create table if not exists public.teacher_assistants (
  teacher_id    uuid not null references public.profiles on delete cascade,
  assistant_id  uuid not null references public.profiles on delete cascade,
  created_at    timestamptz not null default now(),
  primary key (teacher_id, assistant_id),
  check (teacher_id <> assistant_id)
);
alter table public.teacher_assistants enable row level security;

drop policy if exists ta_select on public.teacher_assistants;
create policy ta_select on public.teacher_assistants for select to authenticated
  using (teacher_id = auth.uid() or assistant_id = auth.uid() or public.is_owner());
-- المدرس يشيل مساعده، والمساعد يقدر يخرج بنفسه. الإضافة من الدالة add_assistant بس
drop policy if exists ta_delete on public.teacher_assistants;
create policy ta_delete on public.teacher_assistants for delete to authenticated
  using (teacher_id = auth.uid() or assistant_id = auth.uid() or public.is_owner());

create or replace function public.is_assistant_of(p_teacher uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select p_teacher is not null and public.is_active_teacher(auth.uid()) and exists (
    select 1 from teacher_assistants where teacher_id = p_teacher and assistant_id = auth.uid()
  );
$$;

-- المدرس يضيف مساعد باسم المستخدم بتاعه
create or replace function public.add_assistant(p_username text)
returns text language plpgsql security definer set search_path = public as $$
declare a profiles;
begin
  if not public.is_active_teacher(auth.uid()) then raise exception 'not_allowed'; end if;
  select * into a from profiles
   where lower(username) = lower(trim(p_username)) and role in ('teacher','owner') and status = 'active' and id <> auth.uid();
  if a.id is null then raise exception 'not_found'; end if;
  insert into teacher_assistants (teacher_id, assistant_id) values (auth.uid(), a.id) on conflict do nothing;
  return a.display_name;
end $$;

-- الصلاحيات: المساعد يشوف ويسجّل لطلاب المدرس اللي بيساعده (إضافة بس على الشروط القديمة).
-- ما يقدرش يقبل أو يرفض طلاب، ولا يغيّر بيانات الطفل، ولا كود المدرس.
create or replace function public.can_view_learner(lid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_owner() or exists (
    select 1 from learners l where l.id = lid and (l.family_id = auth.uid() or l.teacher_id = auth.uid() or public.is_assistant_of(l.teacher_id))
  );
$$;

create or replace function public.can_teach_learner(lid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_owner() or exists (
    select 1 from learners l where l.id = lid and l.status = 'active' and (l.teacher_id = auth.uid() or public.is_assistant_of(l.teacher_id))
  );
$$;

drop policy if exists learners_select on public.learners;
create policy learners_select on public.learners for select to authenticated
  using (family_id = auth.uid() or teacher_id = auth.uid() or public.is_owner() or public.is_assistant_of(teacher_id));

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (
  id = auth.uid()
  or public.is_owner()
  or (role in ('teacher','owner') and status = 'active')
  or exists (select 1 from learners l where l.family_id = profiles.id and (l.teacher_id = auth.uid() or public.is_assistant_of(l.teacher_id)))
  or requested_teacher_id = auth.uid()
);

-- ---------------------------------------------------------------------
-- 2) لينك Meet ثابت لكل مدرس/مساعد، والطالب في أنهي غرفة دلوقتي
-- ---------------------------------------------------------------------
create table if not exists public.learner_rooms (
  learner_id  uuid primary key references public.learners on delete cascade,
  host_id     uuid not null references public.profiles on delete cascade,
  updated_at  timestamptz not null default now()
);
alter table public.learner_rooms enable row level security;
drop policy if exists lr_select on public.learner_rooms;
create policy lr_select on public.learner_rooms for select to authenticated using (public.can_view_learner(learner_id));
drop policy if exists lr_write on public.learner_rooms;
create policy lr_write on public.learner_rooms for all to authenticated
  using (public.can_teach_learner(learner_id)) with check (public.can_teach_learner(learner_id));

create table if not exists public.meet_links (
  profile_id  uuid primary key default auth.uid() references public.profiles on delete cascade,
  url         text not null check (url ~* '^https://' and length(url) <= 300),
  updated_at  timestamptz not null default now()
);
alter table public.meet_links enable row level security;
drop policy if exists ml_select on public.meet_links;
create policy ml_select on public.meet_links for select to authenticated using (
  profile_id = auth.uid()
  or public.is_owner()
  or exists (select 1 from teacher_assistants a where (a.teacher_id = auth.uid() and a.assistant_id = meet_links.profile_id) or (a.assistant_id = auth.uid() and a.teacher_id = meet_links.profile_id))
  or exists (
    select 1 from learners l
    where l.family_id = auth.uid()
      and (l.teacher_id = meet_links.profile_id or exists (select 1 from learner_rooms r where r.learner_id = l.id and r.host_id = meet_links.profile_id))
  )
);
drop policy if exists ml_write on public.meet_links;
create policy ml_write on public.meet_links for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- ---------------------------------------------------------------------
-- 3) مواعيد الحلقات (متفرقة، كل ميعاد لطالب)
-- ---------------------------------------------------------------------
create table if not exists public.appointments (
  id          uuid primary key default gen_random_uuid(),
  learner_id  uuid not null references public.learners on delete cascade,
  teacher_id  uuid references public.profiles on delete set null default auth.uid(),
  starts_at   timestamptz not null,
  minutes     int  not null default 30 check (minutes between 5 and 300),
  kind        text not null default 'mixed' check (kind in ('mixed','new','review','tajweed')),
  note        text check (length(note) <= 300),
  created_at  timestamptz not null default now()
);
create index if not exists appointments_learner_idx on public.appointments(learner_id, starts_at);
create index if not exists appointments_teacher_idx on public.appointments(teacher_id, starts_at);
alter table public.appointments enable row level security;
drop policy if exists ap_select on public.appointments;
create policy ap_select on public.appointments for select to authenticated using (public.can_view_learner(learner_id));
drop policy if exists ap_write on public.appointments;
create policy ap_write on public.appointments for all to authenticated
  using (public.can_teach_learner(learner_id)) with check (public.can_teach_learner(learner_id));

-- ---------------------------------------------------------------------
-- 4) واجب التجويد + اعتماد المدرس لحفظ الأبيات
-- ---------------------------------------------------------------------
create table if not exists public.tajweed_homework (
  learner_id  uuid not null references public.learners on delete cascade,
  lesson_id   uuid not null references public.tajweed_lessons on delete cascade,
  note        text check (length(note) <= 500),
  due_date    date,
  created_at  timestamptz not null default now(),
  primary key (learner_id, lesson_id)
);
alter table public.tajweed_homework enable row level security;
drop policy if exists th_select on public.tajweed_homework;
create policy th_select on public.tajweed_homework for select to authenticated using (public.can_view_learner(learner_id));
drop policy if exists th_write on public.tajweed_homework;
create policy th_write on public.tajweed_homework for all to authenticated
  using (public.can_teach_learner(learner_id)) with check (public.can_teach_learner(learner_id));

-- الدرس "محفوظ" رسمي لما المدرس يسمّعه ويعتمده (علامة الطفل لوحدها بتفتح الدرس اللي بعده بس)
create table if not exists public.tajweed_checks (
  learner_id  uuid not null references public.learners on delete cascade,
  lesson_id   uuid not null references public.tajweed_lessons on delete cascade,
  checked_by  uuid references public.profiles on delete set null default auth.uid(),
  checked_at  timestamptz not null default now(),
  primary key (learner_id, lesson_id)
);
alter table public.tajweed_checks enable row level security;
drop policy if exists tc_select on public.tajweed_checks;
create policy tc_select on public.tajweed_checks for select to authenticated using (public.can_view_learner(learner_id));
drop policy if exists tc_write on public.tajweed_checks;
create policy tc_write on public.tajweed_checks for all to authenticated
  using (public.can_teach_learner(learner_id)) with check (public.can_teach_learner(learner_id));

-- ---------------------------------------------------------------------
-- 5) ملخص الحلقة: الواجب اللي الطالب خده في آخر الحلقة (بيظهر في السجل)
-- ---------------------------------------------------------------------
create table if not exists public.session_plans (
  learner_id  uuid not null references public.learners on delete cascade,
  started_at  timestamptz not null,
  assigned    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  primary key (learner_id, started_at)
);
alter table public.session_plans enable row level security;
drop policy if exists sp_select on public.session_plans;
create policy sp_select on public.session_plans for select to authenticated using (public.can_view_learner(learner_id));
drop policy if exists sp_write on public.session_plans;
create policy sp_write on public.session_plans for all to authenticated
  using (public.can_teach_learner(learner_id)) with check (public.can_teach_learner(learner_id));

grant select, insert, update, delete on
  public.teacher_assistants, public.learner_rooms, public.meet_links, public.appointments,
  public.tajweed_homework, public.tajweed_checks, public.session_plans
  to authenticated, service_role;
grant execute on function public.add_assistant(text), public.is_assistant_of(uuid) to authenticated;
