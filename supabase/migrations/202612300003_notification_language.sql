-- A language per subscription lets each device receive its preferred language.
alter table public.push_subscriptions
  add column if not exists language text not null default 'en'
  check (language in ('en', 'es'));
