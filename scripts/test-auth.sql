alter table auth.users add column last_sign_in_at timestamptz,add column deleted_at timestamptz;
alter table auth.users add column email text, add column email_confirmed_at timestamptz;
create table auth.identities(user_id uuid, provider text, provider_id text);
create table auth.sessions(id uuid, user_id uuid);
create function auth.jwt() returns jsonb language sql stable as $$
 select coalesce(nullif(current_setting('test.claims',true),''),'{}')::jsonb
$$;
update auth.users set email='owner@example.invalid', email_confirmed_at=now();
insert into auth.identities select id,'google',id::text from auth.users;
insert into auth.sessions select gen_random_uuid(),id from auth.users;
select set_config('test.claims',jsonb_build_object('session_id',id,'app_metadata',jsonb_build_object('provider','google'),'amr',jsonb_build_array(jsonb_build_object('method','oauth')))::text,false) from auth.sessions;
