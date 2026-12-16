-- Keep only the most recent signal. Presence never changes a farm revision.
create table farm.last_seen (
  user_id uuid primary key references auth.users(id) on delete cascade,
  seen_at timestamptz not null
);
alter table farm.last_seen enable row level security;
revoke all on farm.last_seen from public,anon,authenticated;

create function public.farm_presence() returns boolean
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();
begin
  if not exists(select from auth.sessions where user_id=uid and id::text=auth.jwt()->>'session_id')
    then raise insufficient_privilege; end if;
  insert into farm.last_seen(user_id,seen_at) values(uid,now())
  on conflict(user_id) do update set seen_at=excluded.seen_at
    where farm.last_seen.seen_at<now()-interval '30 seconds';
  return true;
end $$;

create function public.farm_admin_directory(p_query text default '',p_offset int default 0,p_online boolean default false)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare q text:=lower(btrim(p_query)); result jsonb;
begin
  if not public.farm_admin_allowed() then raise insufficient_privilege; end if;
  if q is null or length(q)>128 or p_offset is null or p_offset<0 or p_online is null
    then raise exception 'Filtro inválido' using errcode='22023'; end if;
  with accounts as (
    select u.id, greatest(l.seen_at,u.last_sign_in_at) as seen,
      coalesce(l.seen_at>now()-interval '2 minutes',false) as online
    from auth.users u left join farm.last_seen l on l.user_id=u.id
    where u.deleted_at is null and (
      q='' or case when strpos(q,'@')>0 then lower(u.email)=q
        else u.id::text=q or exists (
          select from farm.player_state f where f.user_id=u.id and
          (strpos(lower(f.state->>'name'),q)>0 or strpos(lower(f.state->>'farmName'),q)>0)
        ) end)
  ), filtered as (
    select * from accounts where not p_online or online
  ), page as (
    select * from filtered order by id limit 10 offset p_offset
  )
  select jsonb_build_object(
    'total',(select count(*) from accounts),
    'online',(select count(*) from accounts where online),
    'players',coalesce((select jsonb_agg(jsonb_build_object(
       'id',p.id,'seen',p.seen,'online',p.online,'ready',s.user_id is not null,
       'name',coalesce(nullif(s.state->>'name',''),'Jogador'),
       'farm',coalesce(s.state->>'farmName','Fazenda ainda não iniciada'),
       'revision',s.state->'revision'
     )||farm.stats(s.state) order by p.id)
     from page p left join farm.player_state s on s.user_id=p.id),'[]'::jsonb)
  ) into result;
  return result;
end $$;

create function public.farm_admin_history(p_player uuid,p_before bigint default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not public.farm_admin_allowed() then raise insufficient_privilege; end if;
  return coalesce((select jsonb_agg(e order by revision desc) from (
    select revision,recorded_at,previous,updated from farm.player_edits
    where player=p_player and actor=auth.uid() and (p_before is null or revision<p_before)
    order by revision desc limit 11
  ) e),'[]'::jsonb);
end $$;
revoke all on function public.farm_admin_directory(text,int,boolean),public.farm_admin_history(uuid,bigint),public.farm_presence() from public,anon,authenticated;
grant execute on function public.farm_admin_directory(text,int,boolean),public.farm_admin_history(uuid,bigint),public.farm_presence() to authenticated;
