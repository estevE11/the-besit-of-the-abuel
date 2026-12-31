-- Share photo paths without exposing owner-only place names or older coordinates.
create function public.get_entry_photos(entry_ids uuid[])
returns table(entry_id uuid, photo_path text)
language sql stable security definer set search_path = '' as $$
  select e.id, d.photo_path
  from public.entries e join public.entry_details d on d.entry_id = e.id
  where e.id = any(entry_ids) and not e.fake and d.photo_path is not null
    and (e.user_id = (select auth.uid()) or
      (e.visibility = 'circle' and public.is_friend(e.user_id)));
$$;
revoke all on function public.get_entry_photos(uuid[]) from public, anon;
grant execute on function public.get_entry_photos(uuid[]) to authenticated;

-- This helper crosses the owner-only entry_details policy without exposing it.
create function public.can_read_shared_photo(object_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.entry_details d join public.entries e on e.id = d.entry_id
    where d.photo_path = object_name and e.user_id = d.user_id
      and not e.fake and e.visibility = 'circle' and public.is_friend(e.user_id)
  );
$$;
revoke all on function public.can_read_shared_photo(text) from public, anon;
grant execute on function public.can_read_shared_photo(text) to authenticated;

-- Keep the bucket private. Friends may sign URLs only for attached, shared photos.
create policy "Read friends shared photos" on storage.objects
for select to authenticated using (
  bucket_id = 'entry-photos' and public.can_read_shared_photo(name)
);
