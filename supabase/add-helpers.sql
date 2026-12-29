-- =====================================================================
--  مُرْتَقٍ — «مين يقدر يحضر معايا؟»: طلب حضور من المساعدين على مواعيد محددة
--  شغّله مرة واحدة بعد add-classroom.sql:
--  Supabase → SQL Editor → New query → الصق → Run
--  آمن لو اتشغّل أكتر من مرة، وما بيمسحش أي بيانات.
-- =====================================================================

create table if not exists public.appointment_helpers (
  appointment_id  uuid not null references public.appointments on delete cascade,
  helper_id       uuid not null references public.profiles on delete cascade,
  status          text not null default 'asked' check (status in ('asked','yes','no')),
  asked_at        timestamptz not null default now(),
  answered_at     timestamptz,
  primary key (appointment_id, helper_id)
);
create index if not exists appointment_helpers_helper on public.appointment_helpers (helper_id, asked_at desc);
alter table public.appointment_helpers enable row level security;

-- صاحب الميعاد = مدرس الطالب نفسه (مش المساعد)
create or replace function public.owns_appointment(p_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_active_teacher(auth.uid()) and exists (
    select 1 from appointments a join learners l on l.id = a.learner_id where a.id = p_id and l.teacher_id = auth.uid()
  );
$$;
create or replace function public.is_my_assistant(p_helper uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_active_teacher(p_helper) and exists (
    select 1 from teacher_assistants where teacher_id = auth.uid() and assistant_id = p_helper
  );
$$;

revoke all on public.appointment_helpers from anon, authenticated;
grant select, delete on public.appointment_helpers to authenticated;
grant insert (appointment_id, helper_id, status) on public.appointment_helpers to authenticated;
grant update (status) on public.appointment_helpers to authenticated;
grant all on public.appointment_helpers to service_role;

create or replace function public.assists_appointment(p_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_active_teacher(auth.uid()) and exists (
    select 1 from appointments a join learners l on l.id = a.learner_id
     where a.id = p_id and public.is_assistant_of(l.teacher_id)
  );
$$;

drop policy if exists ah_select on public.appointment_helpers;
create policy ah_select on public.appointment_helpers for select to authenticated
  using (helper_id = auth.uid() or public.owns_appointment(appointment_id));
-- الطلب من مدرس الطالب بس، ولمساعد عنده بس
drop policy if exists ah_insert on public.appointment_helpers;
create policy ah_insert on public.appointment_helpers for insert to authenticated
  with check (public.owns_appointment(appointment_id) and public.is_my_assistant(helper_id));
-- أو المساعد يتطوّع بنفسه على أي ميعاد في كاليندر متشارك معاه
drop policy if exists ah_volunteer on public.appointment_helpers;
create policy ah_volunteer on public.appointment_helpers for insert to authenticated
  with check (helper_id = auth.uid() and status = 'yes' and public.assists_appointment(appointment_id));
drop policy if exists ah_delete on public.appointment_helpers;
create policy ah_delete on public.appointment_helpers for delete to authenticated
  using (public.owns_appointment(appointment_id) or helper_id = auth.uid());
-- الرد من المساعد نفسه بس، فمحدش يوافق مكان حد
drop policy if exists ah_answer on public.appointment_helpers;
create policy ah_answer on public.appointment_helpers for update to authenticated
  using (helper_id = auth.uid()) with check (helper_id = auth.uid() and status in ('yes','no'));

create or replace function public.helper_answered()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status is distinct from old.status then
    new.answered_at := case when new.status = 'asked' then null else now() end;
  end if;
  return new;
end $$;
drop trigger if exists helper_answered on public.appointment_helpers;
create trigger helper_answered before update on public.appointment_helpers
  for each row execute function public.helper_answered();

-- لو الميعاد اتغيّر، الموافقة القديمة ما تنفعش: يتسأل تاني
create or replace function public.reask_helpers()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.starts_at is distinct from old.starts_at then
    update appointment_helpers set status = 'asked', asked_at = now() where appointment_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists reask_helpers on public.appointments;
create trigger reask_helpers after update on public.appointments
  for each row execute function public.reask_helpers();

-- مساعد اتشال: طلباته الجاية عند المدرس ده تتشال معاه
create or replace function public.drop_helper()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from appointment_helpers h using appointments a, learners l
   where h.helper_id = old.assistant_id and a.id = h.appointment_id and l.id = a.learner_id
     and l.teacher_id = old.teacher_id and a.starts_at > now();
  return old;
end $$;
drop trigger if exists drop_helper on public.teacher_assistants;
create trigger drop_helper after delete on public.teacher_assistants
  for each row execute function public.drop_helper();

revoke execute on function public.owns_appointment(uuid), public.is_my_assistant(uuid), public.assists_appointment(uuid), public.reask_helpers(), public.drop_helper(), public.helper_answered() from public, anon;
grant execute on function public.owns_appointment(uuid), public.is_my_assistant(uuid), public.assists_appointment(uuid) to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.appointment_helpers;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
