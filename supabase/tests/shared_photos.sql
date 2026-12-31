begin;
insert into auth.users(id) values
 ('10000000-0000-4000-8000-000000000001'),
 ('10000000-0000-4000-8000-000000000002'),
 ('10000000-0000-4000-8000-000000000003');
insert into public.friendships(user_id,friend_id) values
 ('10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001');
insert into public.entries(id,user_id,occurred_at,timezone,local_date,types,visibility) values
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',now(),'UTC',current_date,'{4}','circle'),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001',now(),'UTC',current_date,'{4}','private');
insert into public.entry_details(entry_id,user_id,photo_path,location) values
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001/shared.jpg','Private place'),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001/private.jpg','Private place');
insert into storage.objects(bucket_id,name) values
 ('entry-photos','10000000-0000-4000-8000-000000000001/shared.jpg'),
 ('entry-photos','10000000-0000-4000-8000-000000000001/private.jpg'),
 ('entry-photos','10000000-0000-4000-8000-000000000001/orphan.jpg');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$ begin
 assert (select count(*) from public.get_entry_photos(array['20000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002']::uuid[])) = 2, 'owner sees both photos';
 assert (select count(*) from storage.objects) = 3, 'owner retains access to uploaded objects';
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$ begin
 assert (select count(*) from public.get_entry_photos(array['20000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002']::uuid[])) = 1, 'friend sees shared photo path only';
 assert (select count(*) from storage.objects) = 1, 'friend reads shared attached object only';
 assert (select count(*) from public.entry_details) = 0, 'friend cannot read private place details';
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$ begin
 assert (select count(*) from public.get_entry_photos(array['20000000-0000-4000-8000-000000000001']::uuid[])) = 0, 'stranger cannot get photo path';
 assert (select count(*) from storage.objects) = 0, 'stranger cannot read objects';
end $$;
reset role;
update public.entries set visibility='private' where id='20000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$ begin
 assert (select count(*) from storage.objects) = 0, 'making entry private revokes access';
end $$;
reset role;
update public.entries set visibility='circle' where id='20000000-0000-4000-8000-000000000001';
delete from public.friendships where user_id='10000000-0000-4000-8000-000000000002';
set local role authenticated;
do $$ begin
 assert (select count(*) from storage.objects) = 0, 'removing friendship revokes access';
 assert (select count(*) from public.get_entry_photos(array['20000000-0000-4000-8000-000000000001']::uuid[])) = 0, 'removing friendship hides photo path';
 assert not has_function_privilege('anon','public.get_entry_photos(uuid[])','EXECUTE'), 'anonymous cannot fetch photo paths';
 assert not has_function_privilege('anon','public.can_read_shared_photo(text)','EXECUTE'), 'anonymous cannot check shared photos';
end $$;
rollback;
