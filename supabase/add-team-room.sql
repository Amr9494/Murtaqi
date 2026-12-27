-- =====================================================================
--  مُرْتَقٍ — مين من المدرسين فاتح غرفته دلوقتي + شات خاص بين المدرسين
--  شغّله مرة واحدة بعد add-classroom.sql و add-live-room.sql:
--  Supabase → SQL Editor → New query → الصق → Run
--  آمن لو اتشغّل أكتر من مرة، وما بيمسحش أي بيانات.
-- =====================================================================

-- زميل = مدرس ومساعده (في الاتجاهين)
create or replace function public.is_teammate(p_other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_active_teacher(auth.uid()) and public.is_active_teacher(p_other) and exists (
    select 1 from teacher_assistants
    where (teacher_id = auth.uid() and assistant_id = p_other) or (assistant_id = auth.uid() and teacher_id = p_other)
  );
$$;

-- ---------------------------------------------------------------------
-- 1) الغرف المفتوحة: المدرس بيأكد كل شوية إن غرفته لسه مفتوحة
-- ---------------------------------------------------------------------
create table if not exists public.live_hosts (
  profile_id  uuid primary key references public.profiles on delete cascade,
  learners    uuid[] not null default '{}',
  seen_at     timestamptz not null default now()
);
alter table public.live_hosts enable row level security;
revoke all on public.live_hosts from anon, authenticated; -- من الدوال اللي تحت بس

create or replace function public.live_ping(p_open boolean, p_learners uuid[] default '{}')
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_active_teacher(auth.uid()) then raise exception 'not_allowed'; end if;
  if p_open then
    insert into live_hosts (profile_id, learners, seen_at) values (auth.uid(), coalesce(p_learners[1:50], '{}'), now())
    on conflict (profile_id) do update set learners = excluded.learners, seen_at = excluded.seen_at;
  else
    delete from live_hosts where profile_id = auth.uid();
  end if;
end $$;

create or replace function public.team_status()
returns table (id uuid, display_name text, my_assistant boolean, live boolean, busy int, learners uuid[])
language sql stable security definer set search_path = public as $$
  select p.id, p.display_name,
    exists (select 1 from teacher_assistants a where a.teacher_id = auth.uid() and a.assistant_id = p.id),
    h.profile_id is not null,
    coalesce(cardinality(h.learners), 0),
    -- الطلاب اللي أنا أقدر أشوفهم بس
    coalesce((select array_agg(x) from unnest(h.learners) x where public.can_view_learner(x)), '{}')
  from profiles p
  left join live_hosts h on h.profile_id = p.id and h.seen_at > now() - interval '45 seconds'
  where public.is_teammate(p.id)
  order by p.display_name;
$$;

-- ---------------------------------------------------------------------
-- 2) الشات الخاص: ما يشوفهوش غير اللي بعت واللي اتبعت له. الطلاب والأسر ما يوصلوش له
-- ---------------------------------------------------------------------
create table if not exists public.staff_messages (
  id            uuid primary key default gen_random_uuid(),
  sender_id     uuid not null default auth.uid() references public.profiles on delete cascade,
  recipient_id  uuid not null references public.profiles on delete cascade,
  body          text not null check (length(trim(body)) between 1 and 1000),
  created_at    timestamptz not null default now(),
  read_at       timestamptz
);
create index if not exists staff_messages_sender on public.staff_messages (sender_id, created_at desc);
create index if not exists staff_messages_recipient on public.staff_messages (recipient_id, created_at desc);
alter table public.staff_messages enable row level security;
revoke all on public.staff_messages from anon, authenticated;
grant select on public.staff_messages to authenticated;
grant insert (recipient_id, body) on public.staff_messages to authenticated;
grant update (read_at) on public.staff_messages to authenticated;

drop policy if exists sm_select on public.staff_messages;
create policy sm_select on public.staff_messages for select to authenticated
  using (sender_id = auth.uid() or recipient_id = auth.uid());
drop policy if exists sm_insert on public.staff_messages;
create policy sm_insert on public.staff_messages for insert to authenticated
  with check (sender_id = auth.uid() and public.is_teammate(recipient_id));
drop policy if exists sm_read on public.staff_messages;
create policy sm_read on public.staff_messages for update to authenticated
  using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());

revoke execute on function public.is_teammate(uuid), public.live_ping(boolean, uuid[]), public.team_status() from public, anon;
grant execute on function public.is_teammate(uuid), public.live_ping(boolean, uuid[]), public.team_status() to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.staff_messages;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
