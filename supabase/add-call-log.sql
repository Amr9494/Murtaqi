-- =====================================================================
--  مُرْتَقٍ — مدة كل مكالمة في السجل + طلب الدخول يختفي لما الطالب يمشي
--  شغّله مرة واحدة بعد add-live-room.sql:
--  Supabase → SQL Editor → New query → الصق → Run
--  آمن لو اتشغّل أكتر من مرة، وما بيمسحش أي حلقات أو درجات.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) مدة المكالمات: جهاز المدرس بيأكد كل نص دقيقة إن الطالب معاه
-- ---------------------------------------------------------------------
create table if not exists public.call_log (
  id          uuid primary key default gen_random_uuid(),
  learner_id  uuid not null references public.learners on delete cascade,
  host_id     uuid references public.profiles on delete set null,
  started_at  timestamptz not null default now(),
  last_at     timestamptz not null default now()
);
create index if not exists call_log_learner_idx on public.call_log (learner_id, started_at desc);
alter table public.call_log enable row level security;
revoke all on public.call_log from anon, authenticated;
grant select on public.call_log to authenticated; -- الكتابة من الدالة اللي تحت بس
drop policy if exists cl_select on public.call_log;
create policy cl_select on public.call_log for select to authenticated using (public.can_view_learner(learner_id));

-- بترجع عدد الثواني من أول المكالمة. لو النت قطع أو المدرس نقل لجهاز تاني، نفس المكالمة بتكمّل (لحد 3 دقايق)
create or replace function public.call_tick(p_learner uuid)
returns int language plpgsql security definer set search_path = public as $$
declare r call_log;
begin
  if not public.can_teach_learner(p_learner) then raise exception 'not_allowed'; end if;
  -- جهازين في نفس اللحظة ما يفتحوش مكالمتين
  perform pg_advisory_xact_lock(hashtext('call:' || p_learner::text));
  update call_log set last_at = now()
    where id = (
      select c.id from call_log c
      where c.learner_id = p_learner and c.host_id = auth.uid() and c.last_at > now() - interval '3 minutes'
      order by c.started_at desc limit 1
    )
    returning * into r;
  if r.id is null then
    insert into call_log (learner_id, host_id) values (p_learner, auth.uid()) returning * into r;
  end if;
  return extract(epoch from r.last_at - r.started_at)::int;
end $$;

-- ---------------------------------------------------------------------
-- 2) قاعة الانتظار: صفحة الطالب بتأكد إنه لسه موجود، ولو سكتت دقيقتين الطلب بيتشال
-- ---------------------------------------------------------------------
alter table public.learner_rooms add column if not exists seen_at timestamptz;

create or replace function public.room_seen() returns trigger
language plpgsql set search_path = public as $$
begin
  new.seen_at := now();
  return new;
end $$;
drop trigger if exists room_seen on public.learner_rooms;
create trigger room_seen before insert or update on public.learner_rooms for each row execute function public.room_seen();

create or replace function public.wait_ping(p_learner uuid)
returns void language sql security definer set search_path = public as $$
  update learner_rooms r set seen_at = now()
  where r.learner_id = p_learner and r.status = 'waiting'
    and exists (select 1 from learners l where l.id = p_learner and l.family_id = auth.uid());
$$;

create or replace function public.wait_sweep()
returns void language sql security definer set search_path = public as $$
  delete from learner_rooms r
  where r.status = 'waiting' and coalesce(r.seen_at, r.updated_at) < now() - interval '2 minutes'
    and public.can_teach_learner(r.learner_id);
$$;

revoke execute on function public.call_tick(uuid), public.wait_ping(uuid), public.wait_sweep() from public, anon;
grant execute on function public.call_tick(uuid), public.wait_ping(uuid), public.wait_sweep() to authenticated;
