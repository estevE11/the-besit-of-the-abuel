create or replace function public.save_entry(payload jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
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
