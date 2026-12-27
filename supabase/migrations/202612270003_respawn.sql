-- Stale task cleanup is the only automatic repair. It gives neither rewards nor XP.
alter function farm.apply(jsonb,jsonb,bigint,jsonb) rename to apply_before_respawn;
create function farm.apply(s jsonb,p jsonb,ms bigint,c jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare t jsonb:=s->'tasks'->0; bed jsonb;
begin
 if p->>'type' in ('begin','complete','cancel') and t->>'id'=p->>'id' and t->>'action'='water' then
   select value into bed from jsonb_array_elements(s->'tiles') where value->>'id'=t->>'target';
   if bed is null or bed->>'state' is distinct from 'planted' or
      (t->>'status'='executing' and (t->>'startedAt' is null or (t->>'startedAt')::bigint>ms+5000)) then
     s:=jsonb_set(s,'{tasks}',(select coalesce(jsonb_agg(value order by ordinality),'[]')
       from jsonb_array_elements(s->'tasks') with ordinality
       where value->>'id'<>t->>'id' and not(value->'dependencies' ? (t->>'id'))));
     return farm.apply_before_respawn(s,'{"type":"tutorial","step":0}',ms,c);
   end if;
 end if;
 return farm.apply_before_respawn(s,p,ms,c);
end $$;

-- Clear only the queue, transient movement and work assignments. Full recovery
-- also returns each existing plant as one seed, leaving all plot geometry intact.
create function farm.respawn(s jsonb, clear_beds boolean, ms bigint) returns jsonb
language plpgsql set search_path='' as $$
declare
 c jsonb:=farm.content(); k text; h jsonb; amount int; pos jsonb;
 z int:=8+coalesce((s->>'house')::int,0); rev bigint:=(s->>'revision')::bigint+1;
begin
 perform farm.require(clear_beds is not null);
 -- Prefer the door, then the nearest unobstructed square with an exit.
 select jsonb_build_object('x',x,'y',y) into pos from
 (select x,y from generate_series(0,(s->>'size')::int-1) x,
   generate_series(0,(s->>'size')::int-1) y
   order by abs(x-(z-1))+abs(y-z),y desc,x) cells
 where farm.free_cell(s,x,y,c) and exists(select from (values(1,0),(-1,0),(0,1),(0,-1)) d(dx,dy)
    where farm.free_cell(s,x+dx,y+dy,c)) limit 1;
 if pos is null then raise exception 'Não há espaço livre para reaparecer.';end if;
 if clear_beds then
   for k,amount in select t->>'cropId',count(*) from jsonb_array_elements(s->'tiles') t
       where t->>'state'='planted' and c->'cultures' ? (t->>'cropId') group by 1 loop
     s:=farm.bump(s,'inventory','seed:'||k,amount);
   end loop;
   s:=jsonb_set(s,'{tiles}',(select coalesce(jsonb_agg(
    (value-'cropId'-'readyAt'-'plantedAt'-'tended'-'delay')||'{"state":"virgin","watered":false}' order by ordinality),'[]')
    from jsonb_array_elements(s->'tiles') with ordinality));
 end if;
 for k,h in select key,value from jsonb_each(s->'crew') loop
   -- Keep the planting preference, but wait for the owner to resume auto-planting.
   if clear_beds and k='grow' and h->>'level'='2' and coalesce(h->>'seed','')<>'' then
      h:=h||'{"active":false}';
   end if;
   h:=(h-'point')||jsonb_build_object('next',ms+farm.friend_clock(k,(h->>'level')::int,h),
      'status',case when (h->>'active')::boolean then 'Passeando' else 'De folga' end);
   s:=jsonb_set(s,array['crew',k],h);
 end loop;
 s:=s||jsonb_build_object('tasks','[]'::jsonb,'paused',false,'position',pos,'workTime',ms,
    'revision',rev,'adminRevision',(s->>'adminRevision')::bigint+1,
    'shared',coalesce((s->>'shared')::bigint,0)+1,'respawnRevision',rev);
 return farm.protect(farm.stations(s,c,ms),ms);
end $$;

-- Keep the previous API and all ordinary visit permissions.
alter function public.farm_square(text,text,jsonb) rename to square_before_rescue;
alter function public.square_before_rescue(text,text,jsonb) set schema farm;
create function public.farm_square(p_event text,p_code text default '',p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); v uuid; ms bigint; snapshot jsonb; repaired jsonb; result jsonb;
 wipe boolean; info jsonb; staff jsonb; allowed boolean;
begin
 if p_event not in ('visit','respawn') then
    return farm.square_before_rescue(p_event,p_code,p_data);
 end if;
 allowed:=public.farm_admin_allowed();
 if p_event='respawn' then
    if allowed is not true then raise insufficient_privilege;end if;
    perform farm.require(octet_length(p_data::text)<1500 and jsonb_typeof(p_data->'clearBeds')='boolean'
      and p_data->'confirmed'='true'::jsonb);
    select player into v from farm.neighbors where code=p_code;
    perform farm.require(v<>u);
    -- Follow the same lock order as visits and concurrent watering.
    perform 1 from farm.neighbors where player in(u,v) order by player for update;
    perform 1 from farm.player_state where user_id in(u,v) order by user_id for update;
    ms:=farm.millis();
    if not exists(select from farm.door d join farm.player_state a on a.user_id=d.player
       where d.player=u and d.host=v and d.seen>ms-30000 and a.device::text=p_data->>'device'
        and a.state->>'deviceEpoch'=p_data->>'epoch') then
       return '{"error":"Reabra a visita no dispositivo ativo."}';
    end if;
    select state into strict snapshot from farm.player_state where user_id=v;
    if p_data->>'version' is distinct from concat_ws('/',snapshot->>'revision',coalesce(snapshot->>'shared','0'),coalesce(snapshot->>'workTime','0')) then
       return '{"error":"A fazenda mudou. Confira os dados e confirme novamente."}';
    end if;
    wipe:=(p_data->>'clearBeds')::boolean;
    repaired:=farm.respawn(snapshot,wipe,ms);
    info:=jsonb_build_object('cleared',wipe,'tasks',jsonb_array_length(snapshot->'tasks'),
      'plots',case when wipe then jsonb_array_length(snapshot->'tiles') else 0 end,
      'seeds',case when wipe then (select count(*) from jsonb_array_elements(snapshot->'tiles') t
         where t->>'state'='planted' and farm.content()->'cultures' ? (t->>'cropId')) else 0 end,
      'pausedGrow',coalesce((snapshot#>>'{crew,grow,active}')::boolean and not (repaired#>>'{crew,grow,active}')::boolean,false));
    update farm.player_state set state=repaired,updated_at=now() where user_id=v;
    update farm.door set position=repaired->'position',gesture=null,acted=null where player=v and host=v;
    insert into farm.player_edits(actor,player,revision,previous,updated)
      values(u,v,(repaired->>'revision')::bigint,farm.stats(snapshot),farm.stats(repaired)||jsonb_build_object('respawn',info));
    insert into farm.receipts(user_id,id,revision,kind,coins,crystals)
      values(v,gen_random_uuid(),(repaired->>'revision')::bigint,'admin_respawn',0,0);
 end if;
 result:=farm.square_before_rescue('visit',p_code,p_data);
 if result ? 'error' then
    if p_event='respawn' then raise exception 'A visita mudou. Reabra a fazenda.'; end if;
    return result;
 end if;
 if allowed or jsonb_typeof(result->'farm')='object' then
   select s.state into strict snapshot from farm.door d join farm.player_state s on d.host=s.user_id where d.player=u;
   if allowed then
     result:=result||jsonb_build_object('rescue',jsonb_build_object('tasks',jsonb_array_length(snapshot->'tasks'),
      'plots',jsonb_array_length(snapshot->'tiles'),'planted',(select count(*) from jsonb_array_elements(snapshot->'tiles') t where t->>'state'='planted'),
      'auto',coalesce((snapshot#>>'{crew,grow,active}')::boolean and snapshot#>>'{crew,grow,level}'='2' and snapshot#>>'{crew,grow,seed}'<>'',false)));
   end if;
   if jsonb_typeof(result->'farm')='object' then
     select coalesce(jsonb_object_agg(key,value||jsonb_build_object('next',snapshot->'crew'->key->'next')),'{}')
       into staff from jsonb_each(result#>'{farm,staff}');
     result:=jsonb_set(result,'{farm,staff}',staff);
     if snapshot ? 'respawnRevision' then result:=jsonb_set(result,'{farm,respawnRevision}',snapshot->'respawnRevision');end if;
   end if;
 end if;
 if info is not null then result:=result||jsonb_build_object('respawn',info);end if;
 return result;
end $$;
revoke all on function public.farm_square(text,text,jsonb) from public,anon;
grant execute on function public.farm_square(text,text,jsonb) to authenticated;
revoke all on all functions in schema farm from public,anon,authenticated;
