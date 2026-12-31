-- False-alarm notifications require each recipient to opt in.
alter table public.profiles add column push_fake_enabled boolean not null default false;
grant update(push_fake_enabled) on public.profiles to authenticated;
