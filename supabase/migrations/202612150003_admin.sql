-- No owner is seeded here. Only a database operator can bind the single slot.
create table farm.owner_account (
  singleton boolean primary key default true check(singleton),
  user_id uuid not null references auth.users(id) on delete cascade,
  google_subject text not null
);
create table farm.player_edits (
  actor uuid not null, player uuid not null references auth.users(id) on delete cascade,
  revision bigint not null, previous jsonb not null, updated jsonb not null,
  recorded_at timestamptz not null default now(), primary key(player,revision)
);
alter table farm.owner_account enable row level security;
alter table farm.player_edits enable row level security;
revoke all on farm.owner_account,farm.player_edits from public,anon,authenticated;

create function public.farm_admin_allowed() returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from farm.owner_account a
    join auth.users u on u.id=a.user_id
    join auth.identities i on i.user_id=u.id and i.provider='google' and i.provider_id=a.google_subject
    join auth.sessions se on se.user_id=u.id and se.id::text=auth.jwt()->>'session_id'
    where a.user_id=auth.uid() and u.email_confirmed_at is not null
      and auth.jwt()->'app_metadata'->>'provider'='google'
      and auth.jwt()->'amr' @> '[{"method":"oauth"}]'::jsonb
  )
$$;

create function farm.stats(s jsonb) returns jsonb language sql immutable set search_path='' as $$
  select jsonb_build_object('coins',s->'coins','crystals',s->'crystals','level',s->'level','xp',s->'xp')
$$;
revoke all on function farm.stats(jsonb) from public,anon,authenticated;

create function public.farm_admin_search(p_query text,p_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare q text:=lower(btrim(p_query)); result jsonb;
begin
  if not public.farm_admin_allowed() then raise insufficient_privilege; end if;
  if q is null or length(q) not between 2 and 128 or p_offset is null or p_offset<0 then
    raise exception 'Busca inválida' using errcode='22023';
  end if;
  select coalesce(jsonb_agg(data order by uid),'[]') into result from (
    select s.user_id uid, farm.stats(s.state) || jsonb_build_object(
      'id',s.user_id,'name',s.state->>'name','farm',s.state->>'farmName',
      'revision',s.state->'revision','updated',s.updated_at
    ) data
    from farm.player_state s join auth.users u on u.id=s.user_id
    where lower(u.email)=q or s.user_id::text=q or
      strpos(lower(s.state->>'farmName'),q)>0 or strpos(lower(s.state->>'name'),q)>0
    order by s.user_id limit 11 offset p_offset
  ) page;
  return result;
end $$;

create function public.farm_admin_save(p_player uuid,p_revision bigint,p_coins bigint,p_crystals bigint,p_level int,p_xp int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s jsonb; next_state jsonb; thresholds jsonb; rev bigint; rewards jsonb;
begin
  if not public.farm_admin_allowed() then raise insufficient_privilege; end if;
  thresholds:=farm.content()->'levels';
  if (p_coins between 0 and 9007199254740991 and p_crystals between 0 and 9007199254740991
    and p_level between 1 and 100 and p_xp between 0 and (thresholds->99->>'xp')::int
    and p_xp >= (thresholds->(p_level-1)->>'xp')::int
    and (p_level=100 or p_xp < (thresholds->p_level->>'xp')::int)) is not true
  then raise exception 'Valores inválidos' using errcode='22023'; end if;
  select state into s from farm.player_state where user_id=p_player for update;
  if s is null or (s->>'revision')::bigint is distinct from p_revision then
    raise exception 'Revisão alterada' using errcode='40001';
  end if;
  rev:=p_revision+1;
  -- Changing level is independent of the balance. Never grant the same reward twice.
  select coalesce(jsonb_agg(n order by n),'[]') into rewards from (
    select generate_series(2,p_level) n union select value::int from jsonb_array_elements_text(s->'rewarded')
  ) all_rewards;
  next_state:=s||jsonb_build_object('coins',p_coins,'crystals',p_crystals,'level',p_level,'xp',p_xp,
    'rewarded',rewards,'revision',rev,'adminRevision',(s->>'adminRevision')::bigint+1);
  if farm.stats(next_state)=farm.stats(s) then raise exception 'Sem alterações' using errcode='22023'; end if;
  update farm.player_state set state=next_state,updated_at=now() where user_id=p_player;
  insert into farm.player_edits(actor,player,revision,previous,updated)
    values(auth.uid(),p_player,rev,farm.stats(s),farm.stats(next_state));
  insert into farm.receipts(user_id,id,revision,kind,coins,crystals)
    values(p_player,gen_random_uuid(),rev,'admin_edit',p_coins-(s->>'coins')::bigint,p_crystals-(s->>'crystals')::bigint);
  return farm.stats(next_state)||jsonb_build_object('revision',rev,'updated',now());
end $$;
revoke all on function public.farm_admin_allowed(),public.farm_admin_search(text,int),public.farm_admin_save(uuid,bigint,bigint,bigint,int,int) from public,anon,authenticated;
grant execute on function public.farm_admin_allowed(),public.farm_admin_search(text,int),public.farm_admin_save(uuid,bigint,bigint,bigint,int,int) to authenticated;
