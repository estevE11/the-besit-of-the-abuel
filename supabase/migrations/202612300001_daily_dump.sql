-- A dedicated Supabase project is recommended. All user data is protected by RLS.
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 40),
  timezone text not null default 'UTC',
  avatar_color text not null default 'sage' check (avatar_color in ('sage','peach','lavender','yellow')),
  push_enabled boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.friendships (
  user_id uuid not null references public.profiles on delete cascade,
  friend_id uuid not null references public.profiles on delete cascade,
  notify boolean not null default true,
  created_at timestamptz not null default now(),
  primary key(user_id, friend_id), check(user_id <> friend_id)
);
create table public.invites (
  user_id uuid primary key references public.profiles on delete cascade,
  code text unique not null default replace(gen_random_uuid()::text, '-', '')
);
create table public.entries (
  id uuid primary key,
  user_id uuid not null references public.profiles on delete cascade,
  occurred_at timestamptz not null,
  timezone text not null,
  local_date date not null,
  title text not null default '' check (length(title) <= 80),
  comment text not null default '' check (length(comment) <= 1000),
  types smallint[] not null default '{}' check (types <@ array[1,2,3,4,5,6,7]::smallint[] and cardinality(types) <= 7),
  rating smallint not null default 0 check (rating between 0 and 5),
  blood boolean not null default false,
  perfect boolean not null default false,
  fake boolean not null default false,
  terrible_smell boolean not null default false,
  visibility text not null default 'circle' check (visibility in ('circle','private')),
  created_at timestamptz not null default now(),
  check ((fake and cardinality(types) = 0 and rating = 0 and not blood and not perfect and not terrible_smell and title = '' and comment = '') or (not fake and cardinality(types) > 0))
);
create index entries_user_time on public.entries(user_id, occurred_at desc);
create table public.entry_details (
  entry_id uuid primary key references public.entries on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  location text check (length(location) <= 160),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  photo_path text check (length(photo_path) <= 240 and photo_path like user_id::text || '/%')
);
create table public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references public.profiles on delete cascade,
  subscription jsonb not null,
  created_at timestamptz not null default now()
);
create index push_user on public.push_subscriptions(user_id);
create table public.reactions (
  entry_id uuid not null references public.entries on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  primary key(entry_id,user_id)
);

alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.invites enable row level security;
alter table public.entries enable row level security;
alter table public.entry_details enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.reactions enable row level security;

create function public.is_friend(other_id uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.friendships where user_id = (select auth.uid()) and friend_id = other_id);
$$;
revoke all on function public.is_friend(uuid) from public;
grant execute on function public.is_friend(uuid) to authenticated;
create policy "Your profile and your friends" on public.profiles for select to authenticated using (id = (select auth.uid()) or public.is_friend(id));
create policy "Edit your profile" on public.profiles for update to authenticated using (id = (select auth.uid())) with check(id = (select auth.uid()));
create policy "Your friendships" on public.friendships for select to authenticated using(user_id = (select auth.uid()));
create policy "Mute your friends" on public.friendships for update to authenticated using(user_id = (select auth.uid())) with check(user_id = (select auth.uid()));
create policy "Your invite" on public.invites for select to authenticated using(user_id = (select auth.uid()));
create policy "Rotate your invite" on public.invites for update to authenticated using(user_id = (select auth.uid())) with check(user_id = (select auth.uid()));
create policy "Own or circle entries" on public.entries for select to authenticated using(user_id = (select auth.uid()) or (visibility = 'circle' and public.is_friend(user_id)));
create policy "Delete own entries" on public.entries for delete to authenticated using(user_id = (select auth.uid()));
create policy "Details are owner only" on public.entry_details for select to authenticated using(user_id = (select auth.uid()));
create policy "Read visible reactions" on public.reactions for select to authenticated using(exists(select 1 from public.entries e where e.id = entry_id));
create policy "React to visible entries" on public.reactions for insert to authenticated with check(user_id = (select auth.uid()) and exists(select 1 from public.entries e where e.id = entry_id));
create policy "Remove your reaction" on public.reactions for delete to authenticated using(user_id = (select auth.uid()));
-- No client policies on push_subscriptions: device endpoints stay server-only.
revoke all on public.profiles,public.friendships,public.invites,public.entries,public.entry_details,public.push_subscriptions,public.reactions from anon, authenticated;
grant select on public.profiles,public.friendships,public.invites,public.entries,public.entry_details,public.reactions to authenticated;
grant update(display_name,timezone,push_enabled) on public.profiles to authenticated;
grant update(notify) on public.friendships to authenticated;
grant update(code) on public.invites to authenticated;
grant delete on public.entries to authenticated;
grant insert,delete on public.reactions to authenticated;
grant all on public.profiles,public.friendships,public.invites,public.entries,public.entry_details,public.push_subscriptions,public.reactions to service_role;

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id,display_name,timezone) values (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'),''),'New dumper'),40), case when exists(select 1 from pg_timezone_names where name=new.raw_user_meta_data->>'timezone') then new.raw_user_meta_data->>'timezone' else 'UTC' end);
  insert into public.invites(user_id) values(new.id);
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
revoke all on function public.handle_new_user() from public,anon,authenticated;

create function public.validate_profile_timezone() returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists(select 1 from pg_timezone_names where name = new.timezone) then raise exception 'Invalid timezone'; end if;
  return new;
end;
$$;
create trigger validate_profile_timezone before insert or update on public.profiles for each row execute function public.validate_profile_timezone();
revoke all on function public.validate_profile_timezone() from public,anon,authenticated;

create function public.accept_invite(invite_code text) returns uuid language plpgsql security definer set search_path = '' as $$
declare friend uuid; me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first'; end if;
  select user_id into friend from public.invites where code = lower(trim(invite_code));
  if friend is null then raise exception 'This invite is invalid or has expired.'; end if;
  if friend = me then raise exception 'That is your own invite! Share it with a friend.'; end if;
  insert into public.friendships(user_id,friend_id) values(me,friend),(friend,me) on conflict do nothing;
  return friend;
end;
$$;
create function public.remove_friend(other_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.friendships where (user_id = auth.uid() and friend_id = other_id) or (friend_id = auth.uid() and user_id = other_id);
end;
$$;
revoke all on function public.accept_invite(text),public.remove_friend(uuid) from public;
grant execute on function public.accept_invite(text),public.remove_friend(uuid) to authenticated;

-- Atomic and idempotent: a retry cannot create a duplicate log or duplicate push.
create function public.save_entry(payload jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid(); eid uuid := (payload->>'id')::uuid; result public.entries; is_new boolean := false;
  ts timestamptz := (payload->>'occurred_at')::timestamptz; zone text := payload->>'timezone'; is_fake boolean := (payload->>'fake')::boolean;
begin
  if me is null then raise exception 'Sign in first'; end if;
  if ts > now() + interval '1 minute' then raise exception 'An entry cannot be in the future'; end if;
  if not exists(select 1 from pg_timezone_names where name = zone) then raise exception 'Invalid timezone'; end if;
  if exists(select 1 from public.entries where id=eid and user_id<>me) then raise exception 'Entry belongs to another user'; end if;
  if not exists(select 1 from public.entries where id=eid) and (select count(*) from public.entries where user_id=me and created_at > now()-interval '1 day') >= 200 then raise exception 'Daily entry limit reached'; end if;
  insert into public.entries(id,user_id,occurred_at,timezone,local_date,title,comment,types,rating,blood,perfect,fake,terrible_smell,visibility)
  values(eid,me,ts,zone,(ts at time zone zone)::date, case when is_fake then '' else payload->>'title' end,case when is_fake then '' else payload->>'comment' end,case when is_fake then '{}'::smallint[] else array(select distinct jsonb_array_elements_text(payload->'types')::smallint order by 1) end,case when is_fake then 0 else (payload->>'rating')::smallint end,not is_fake and (payload->>'blood')::boolean,not is_fake and (payload->>'perfect')::boolean,is_fake,not is_fake and (payload->>'terrible_smell')::boolean,payload->>'visibility')
  on conflict(id) do nothing returning * into result;
  is_new := found;
  if not is_new then
    update public.entries set occurred_at=ts,timezone=zone,local_date=(ts at time zone zone)::date,
      title=case when is_fake then '' else payload->>'title' end,comment=case when is_fake then '' else payload->>'comment' end,
      types=case when is_fake then '{}'::smallint[] else array(select distinct jsonb_array_elements_text(payload->'types')::smallint order by 1) end,rating=case when is_fake then 0 else (payload->>'rating')::smallint end,
      blood=not is_fake and (payload->>'blood')::boolean,perfect=not is_fake and (payload->>'perfect')::boolean,fake=is_fake,terrible_smell=not is_fake and (payload->>'terrible_smell')::boolean,visibility=payload->>'visibility'
    where id=eid and user_id=me returning * into result;
  end if;
  insert into public.entry_details(entry_id,user_id,location,latitude,longitude,photo_path)
  values(eid,me,case when is_fake then null else payload->>'location' end,case when is_fake then null else (payload->>'latitude')::double precision end,case when is_fake then null else (payload->>'longitude')::double precision end,case when is_fake then null else payload->>'photo_path' end)
  on conflict(entry_id) do update set location=excluded.location,latitude=excluded.latitude,longitude=excluded.longitude,photo_path=excluded.photo_path;
  return jsonb_build_object('entry', to_jsonb(result), 'created', is_new);
end;
$$;
revoke all on function public.save_entry(jsonb) from public;
grant execute on function public.save_entry(jsonb) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('entry-photos','entry-photos',false,5242880,array['image/jpeg','image/png','image/webp']) on conflict(id) do nothing;
create policy "Read own photos" on storage.objects for select to authenticated using(bucket_id='entry-photos' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "Upload own photos" on storage.objects for insert to authenticated with check(bucket_id='entry-photos' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "Delete own photos" on storage.objects for delete to authenticated using(bucket_id='entry-photos' and (storage.foldername(name))[1]=(select auth.uid())::text);

alter publication supabase_realtime add table public.entries;
