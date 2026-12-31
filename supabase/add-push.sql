-- =====================================================================
--  مُرْتَقٍ — إشعارات والتطبيق مقفول
--  شغّله بعد add-classroom.sql و add-helpers.sql و add-live-room.sql:
--  Supabase → SQL Editor → New query → الصق → Run
--  آمن لو اتشغّل أكتر من مرة، وما بيمسحش أي بيانات.
-- =====================================================================

-- 1) الأجهزة اللي فعّلت الإشعارات
create table if not exists public.push_subscriptions (
  endpoint    text primary key check (length(endpoint) <= 1000),
  user_id     uuid not null references public.profiles on delete cascade,
  p256dh      text not null,
  auth        text not null,
  lang        text not null default 'ar' check (lang in ('ar','en','fi')),
  tz          text not null default 'UTC',
  updated_at  timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions(user_id);

-- 2) اللي اتبعت قبل كده، عشان ما يتكررش
create table if not exists public.push_sent (
  key      text primary key,
  sent_at  timestamptz not null default now()
);

-- 3) مفاتيح الإشعارات: السيرفر بيعملها لوحده أول مرة
create table if not exists public.push_config (
  id           int primary key default 1 check (id = 1),
  public_key   text not null,
  private_key  text not null
);

-- الجداول دي للسيرفر بس، محدش يقراها من المتصفح
alter table public.push_subscriptions enable row level security;
alter table public.push_sent enable row level security;
alter table public.push_config enable row level security;
revoke all on public.push_subscriptions, public.push_sent, public.push_config from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions, public.push_sent, public.push_config to service_role;

-- 4) كل دقيقة: لو فيه حلقة خلال 30 دقيقة لسه ما اتبعتلهاش تذكير، نصحّي السيرفر يبعته
create extension if not exists pg_net;
create extension if not exists pg_cron;

create or replace function public.push_wake()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.appointments a
     where a.starts_at > now() and a.starts_at <= now() + interval '30 minutes'
       and coalesce(a.note, '') not like '⏰%'
       and not exists (
         select 1 from public.push_sent s
          where s.key = 'rem:' || a.id || ':' || floor(extract(epoch from a.starts_at))::bigint
       )
  ) then
    perform net.http_get(url := 'https://murtaqi1.vercel.app/api/push?due=1');
  end if;
end $$;
revoke execute on function public.push_wake() from public, anon, authenticated;

select cron.schedule('murtaqi-push-reminders', '* * * * *', 'select public.push_wake()');
