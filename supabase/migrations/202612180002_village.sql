-- Apply in one transaction. Existing plots and saves keep their identifiers.
do $$
declare data jsonb:=farm.content();
begin
 data:=jsonb_set(data,'{initial,inventory,plot}','3');
 data:=jsonb_set(data,'{catalog}',data->'catalog'||'{
 "plot":{"id":"plot","category":"garden","price":2,"level":1,"currency":"coins","width":1,"height":1,"unique":false},
 "medicine":{"id":"medicine","category":"garden","price":5,"level":1,"currency":"coins","width":1,"height":1,"unique":false}}');
 execute format('create or replace function farm.content() returns jsonb language sql immutable set search_path='''' as %L',format('select %L::jsonb',data::text));
end $$;
update farm.player_state set state=jsonb_set(state,'{inventory,plot}','3') where not(state->'inventory' ? 'plot');

create function farm.millis() returns bigint language sql volatile set search_path='' as $$
 select floor(extract(epoch from clock_timestamp())*1000)::bigint
$$;
create function farm.spoiled(t jsonb,ms bigint) returns boolean language sql immutable set search_path='' as $$
 select coalesce(t->>'state'='planted' and not(t ? 'tended') and ms>(t->>'readyAt')::bigint+345600000+coalesce((t->>'delay')::bigint,0),false)
$$;

-- Compute the accessible component once per layout change, not per worker tick.
create function farm.paths(s jsonb,c jsonb) returns jsonb language sql stable set search_path='' as $$
 with recursive walls(x,y) as materialized (
  select a,b from generate_series(0,7+(s->>'house')::int) a,generate_series(0,7+(s->>'house')::int) b
  union all
  select (o->>'x')::int+a,(o->>'y')::int+b from jsonb_array_elements(s->'objects') o
  cross join lateral (select c->'catalog'->(o->>'itemId') i) q,
  lateral generate_series(0,(i->>(case when o->>'rotation'='1' then 'height' else 'width' end))::int+coalesce((o->>'tier')::int,0)-1) a,
  lateral generate_series(0,(i->>(case when o->>'rotation'='1' then 'width' else 'height' end))::int+coalesce((o->>'tier')::int,0)-1) b
  where (i->>'solid')::boolean
 ), path(x,y) as (
 select (s->'position'->>'x')::int,(s->'position'->>'y')::int
 union
 select p.x+dx,p.y+dy from path p cross join (values(-1,0),(1,0),(0,-1),(0,1)) d(dx,dy)
 left join walls w on w.x=p.x+dx and w.y=p.y+dy
 where w.x is null and p.x+dx between 0 and (s->>'size')::int-1 and p.y+dy between 0 and (s->>'size')::int-1
 ) select jsonb_object_agg(x||','||y,true) from path
$$;

create function farm.stations(s jsonb,c jsonb,ms bigint) returns jsonb language plpgsql set search_path='' as $$
declare paths jsonb; obj jsonb; i int; edge int; x int; y int; z int; point jsonb; k text; t jsonb; can boolean;
begin
 if coalesce(s->'crew','{}')='{}' then return s;end if;
 paths:=farm.paths(s,c);
 for obj,i in select value,ordinality-1 from jsonb_array_elements(s->'objects') with ordinality loop
  k:=obj->>'itemId';
  if k not in ('lake','coop','pen','barn-production','duck','rabbit','goat','cattle','donkey','aviary') and k not like 'decor-9-%' then continue;end if;
  edge:=(c->'catalog'->k->>'width')::int+coalesce((obj->>'tier')::int,0);
  x:=(obj->>'x')::int;y:=(obj->>'y')::int;
  select jsonb_build_object('x',a,'y',b) into point from generate_series(0,edge-1) j
    cross join lateral (values(x+edge,y+j),(x+j,y+edge),(x-1,y+j),(x+j,y-1)) p(a,b)
    where paths ? (a||','||b) order by abs(j-edge/2) limit 1;
  s:=jsonb_set(s,array['objects',i::text],(obj-'station')||case when point is null then '{}'::jsonb else jsonb_build_object('station',point) end);
 end loop;
 z:=8+(s->>'house')::int;
 select jsonb_build_object('x',a,'y',b) into point from generate_series(0,z-1) j
 cross join lateral (values(j,z),(z,j)) p(a,b) where paths ? (a||','||b) order by j desc limit 1;
 s:=(s-'porch')||case when point is null then '{}'::jsonb else jsonb_build_object('porch',point) end;
 return jsonb_set(s,'{tiles}',coalesce((select jsonb_agg((value-'accessible')||jsonb_build_object('accessible',paths ? ((value->>'x')||','||(value->>'y'))) order by ordinality)
 from jsonb_array_elements(s->'tiles') with ordinality),'[]'));
end $$;

-- Freeze the post-maturity clock only during actual care. Never revive a dead crop here.
create function farm.protect(s jsonb,ms bigint) returns jsonb language plpgsql set search_path='' as $$
declare enabled boolean:=coalesce((s#>>'{crew,grow,active}')::boolean,false); items jsonb;
begin
 if not(s ? 'crew') then return s; end if;
 select coalesce(jsonb_agg(case
  when t->>'state'<>'planted' then t-'delay'-'tended'
  when enabled and (t->>'accessible')::boolean and not farm.spoiled(t,ms) then
   t||jsonb_build_object('tended',coalesce((t->>'tended')::bigint,ms))
  when t ? 'tended' then (t-'tended')||jsonb_build_object('delay',coalesce((t->>'delay')::bigint,0)+greatest(0,ms-greatest((t->>'readyAt')::bigint,(t->>'tended')::bigint)))
  else t end order by i),'[]') into items from jsonb_array_elements(s->'tiles') with ordinality q(t,i);
 return jsonb_set(s,'{tiles}',items);
end $$;

create function farm.job_clock(job text,lv int) returns bigint language sql immutable set search_path='' as $$
 select (case job when 'fish' then 300000 when 'grow' then 300000 when 'feed' then 3600000 else 1800000 end)/lv
$$;
alter function farm.apply(jsonb,jsonb,bigint,jsonb) rename to apply_homestead;
-- Jobs are ordered by the next due event. Disabled and empty jobs cannot accrue work credit.
create function farm.work(s jsonb,ms bigint,c jsonb) returns jsonb language plpgsql set search_path='' as $$
declare job text; h jsonb; at_ms bigint; dt bigint; after_ms bigint; lv int; item jsonb; idx int; point jsonb; k text; seed text; status text; result jsonb; reward text; qty int; recipe text; task text; price int; n int:=0; stop_at bigint; other bigint; changed boolean:=false;
begin
 if not(s ? 'crew') then return s; end if;
 loop
  select key,value into job,h from jsonb_each(s->'crew')
   where (value->>'active')::boolean and (value->>'next')::bigint<=ms order by (value->>'next')::bigint,key limit 1;
  exit when job is null;
  n:=n+1;
  if n>512 then exit;end if;
  at_ms:=(h->>'next')::bigint;lv:=(h->>'level')::int;dt:=farm.job_clock(job,lv);
  after_ms:=at_ms+dt;item:=null;point:=null;reward:=null;status:='Passeando';
  if job='grow' then
   seed:=h->>'seed';
   select value,ordinality-1 into item,idx from jsonb_array_elements(s->'tiles') with ordinality
    where (value->>'accessible')::boolean and not farm.spoiled(value,at_ms)
    and not exists(select from jsonb_array_elements(s->'tasks') a where a->>'target'=value->>'id')
    and (value->>'state'='planted' and (not (value->>'watered')::boolean or (lv=2 and (value->>'readyAt')::bigint<=at_ms))
     or lv=2 and seed<>'' and value->>'state'<>'planted')
    order by (value->>'state'='planted') desc,(value->>'readyAt')::bigint,ordinality limit 1;
   if item is null then
    if not exists(select from jsonb_array_elements(s->'tiles') t where (t->>'accessible')::boolean) then status:='Sem canteiro acessível';else status:='Protegendo a horta';end if;
   elsif item->>'state'='planted' then
    if lv=2 and (item->>'readyAt')::bigint<=at_ms then
     k:='product:'||(item->>'cropId')||case when (item->>'watered')::boolean then ':watered' else '' end;
     s:=farm.bump(s,'inventory',k,1);reward:='harvest';
     item:=(item-'readyAt'-'plantedAt'-'cropId'-'delay'-'tended')||'{"state":"virgin","watered":false}';
    else item:=item||'{"watered":true}';reward:='water';end if;
   else
    k:='seed:'||seed;
    if coalesce((s->'inventory'->>k)::int,0)>(select count(*) from jsonb_array_elements(s->'tasks') a where a->>'action'='plant' and a->>'cropId'=seed) then
     s:=farm.bump(s,'inventory',k,-1);reward:='plant';
     item:=item||jsonb_build_object('state','planted','cropId',seed,'watered',false,'tended',at_ms,'plantedAt',at_ms,'readyAt',at_ms+(c->'cultures'->seed->>'durationMs')::bigint);
    else status:='Sem sementes livres';end if;
   end if;
   if item is not null then
    point:=jsonb_build_object('x',item->'x','y',item->'y');
    s:=jsonb_set(s,array['tiles',idx::text],item);
   end if;
  elsif job='fish' then
   select value into item from jsonb_array_elements(s->'objects') where value->>'itemId'='lake' and value ? 'station'
    and (coalesce((value->>'stock')::int,5)>0 or (value->>'due')::bigint between 1 and at_ms) limit 1;
   if item is null then
    status:=case when exists(select from jsonb_array_elements(s->'objects') o where o->>'itemId'='lake' and o ? 'station') then 'Sem peixes' else 'Sem lago acessível' end;
   else
    point:=item->'station';
    result:=farm.apply_homestead(s||jsonb_build_object('lastClock',at_ms,'energyUpdatedAt',at_ms),jsonb_build_object('type','manage','action','fish','id',item->'id'),at_ms,c);
    price:=(result->>'coins')::bigint-(s->>'coins')::bigint;
    s:=s||jsonb_build_object('objects',result->'objects','fish',result->'fish','coins',result->'coins','luck',result->'luck');
    s:=farm.bump(s,'labor','earnings',price);
    reward:='fish';
   end if;
  elsif job='feed' then
   select value,ordinality-1 into item,idx from jsonb_array_elements(s->'objects') with ordinality
    where value ? 'station' and coalesce((value->>'male')::int,0)+coalesce((value->>'female')::int,0)>0
     and at_ms-(value->>'fed')::bigint>=86400000 order by (value->>'fed')::bigint limit 1;
   if item is null then
    if not exists(select from jsonb_array_elements(s->'objects') o where o ? 'station' and o ? 'fed') then status:='Sem rebanho acessível';end if;
   elsif at_ms-(item->>'fed')::bigint>=259200000 then
    s:=jsonb_set(s,array['objects',idx::text],item||'{"male":0,"female":0,"birth":0,"fed":0}');reward:='lost';
   elsif coalesce((s->'inventory'->>'feed')::int,0)>(select count(*) from jsonb_array_elements(s->'tasks') a where a->>'action'='produce') then
    s:=farm.bump(s,'inventory','feed',-1);reward:='feed';point:=item->'station';
    s:=jsonb_set(s,array['objects',idx::text],item||jsonb_build_object('fed',at_ms));
   else status:='Sem ração livre';end if;
  else
   recipe:=h->>'recipe';status:='Aguardando tarefa';
   foreach task in array (case when h->>'priority'='cook' then array['cook','house','barn'] when h->>'priority'='barn' then array['barn','house','cook'] else array['house','barn','cook'] end) loop
    continue when not (h->'duties' ? task);
    if task='cook' then
     if recipe='' then continue;end if;
     if not(s ? 'porch') or not(coalesce(s#>'{rooms,house}','{"stove":true}') ? 'stove') then status:='Sem acesso ao fogão';continue;end if;
     k:='product:'||recipe;
     if coalesce((s->'inventory'->>k)::int,0)=0 then k:=k||':watered';end if;
     if coalesce((s->'inventory'->>k)::int,0)=0 then status:='Sem ingredientes';continue;end if;
     s:=farm.bump(farm.bump(s,'inventory',k,-1),'inventory','meal:'||recipe,1);
     reward:='cook';point:=s->'porch';exit;
    else
     if coalesce((h->>task)::bigint,0)>at_ms then continue;end if;
     point:=s->'porch';
     if task='barn' and exists(select from jsonb_array_elements(s->'objects') o where o->>'itemId' like 'decor-9-%') then
      select o->'station' into point from jsonb_array_elements(s->'objects') o where o->>'itemId' like 'decor-9-%' and o ? 'station' limit 1;end if;
     if point is null then status:='Sem acesso';continue;end if;
     h:=h||jsonb_build_object(task,at_ms+86400000);
     reward:=task;exit;
    end if;
   end loop;
  end if;
  if reward is not null then
   status:='Trabalhando';s:=farm.bump(s,'labor',reward,1);
  else
   -- Jump to the next event that can unblock this job, never replay a day frame by frame.
   stop_at:=ms+1;
   if job='grow' and lv=2 then
    select least(stop_at,min((t->>'readyAt')::bigint)) into stop_at from jsonb_array_elements(s->'tiles') t where (t->>'readyAt')::bigint>at_ms;
   elsif job='fish' then
    select least(stop_at,min((o->>'due')::bigint)) into stop_at from jsonb_array_elements(s->'objects') o where o->>'itemId'='lake' and (o->>'due')::bigint>at_ms;
   elsif job='feed' then
    select least(stop_at,min((o->>'fed')::bigint+d)) into stop_at from jsonb_array_elements(s->'objects') o cross join (values(86400000),(259200000)) z(d) where o ? 'station' and (o->>'fed')::bigint+d>at_ms;
   elsif job='keep' then
    if h->'duties' ? 'cook' and (s#>>'{crew,grow,active}')::boolean then stop_at:=least(stop_at,(s#>>'{crew,grow,next}')::bigint);end if;
    foreach k in array array['house','barn'] loop
     if h->'duties' ? k and (h->>k)::bigint>at_ms then stop_at:=least(stop_at,(h->>k)::bigint);end if;
    end loop;
   end if;
   after_ms:=at_ms+greatest(1,(stop_at-at_ms+dt-1)/dt)*dt;
  end if;
  h:=(h-'point')||jsonb_build_object('next',after_ms,'status',status)||case when point is null then '{}'::jsonb else jsonb_build_object('point',point) end;
  s:=jsonb_set(s,array['crew',job],h);changed:=true;
 end loop;
 if changed then s:=s||jsonb_build_object('workTime',ms);end if;
 return s;
end $$;

create function farm.rates() returns jsonb language sql immutable set search_path='' as $$
 select '{"fish":350,"grow":400,"feed":300,"keep":250,"coins":2000,"crystals":500}'::jsonb
$$;
create function farm.apply(s jsonb,p jsonb,ms bigint,c jsonb) returns jsonb language plpgsql set search_path='' as $$
declare op text:=p->>'type'; a text:=p->>'action'; k text:=p->>'id'; t jsonb; i int; h jsonb; cur text; amount int; ref bigint:=farm.millis(); tick bigint; j text; task jsonb; crop text; w bigint;
begin
 perform farm.require(ms is not null and ms<=ref+5000 and octet_length(p::text)<4096);
 if op in ('staff','heal','eat') then ms:=greatest(ref,(s->>'lastClock')::bigint);end if;
 tick:=greatest(coalesce((s->>'workTime')::bigint,0),least(ms,ref));
 s:=farm.work(s,tick,c);
 if exists(select from jsonb_each(s->'crew') e where (value->>'active')::boolean and (value->>'next')::bigint<=tick)
 then raise exception 'Turno em processamento';end if;
 if op in ('staff','heal','eat') then
  s:=farm.apply_base(s,'{"type":"tutorial","step":0}',ms,c);
  if op='staff' then
   perform farm.require(k in ('grow','fish','feed','keep'));
   h:=s->'crew'->k;
   if a='hire' then
    perform farm.require(h is null);
    amount:=(farm.rates()->>k)::int;cur:='coins';
    h:=jsonb_build_object('id',gen_random_uuid(),'level',1,'since',ms,'active',true,'seed','','recipe','','priority','house','duties',jsonb_build_array('house','barn'));
   elsif a='upgrade' then
    cur:=p->>'currency';perform farm.require(cur in ('coins','crystals') and (h->>'level')::int=1);
    amount:=(farm.rates()->>cur)::int; h:=h||jsonb_build_object('level',2,'upgraded',ms);
   elsif a='configure' then
    perform farm.require(h is not null and jsonb_typeof(p->'active')='boolean');
    h:=h||jsonb_build_object('active',p->'active');
    if k='grow' and (h->>'level')::int=2 then
     crop:=p->>'seed';perform farm.require(crop='' or (c->'cultures'->crop->>'level')::int<=(s->>'level')::int);
     h:=h||jsonb_build_object('seed',crop);
    elsif k='keep' then
     perform farm.require(p->>'priority' in ('house','barn','cook') and jsonb_typeof(p->'duties')='array' and p->'duties' <@ '["house","barn","cook"]'::jsonb and
       (p->>'recipe'='' or c->'recipes' ? (p->>'recipe')));
     h:=h||jsonb_build_object('priority',p->'priority','duties',p->'duties','recipe',p->>'recipe');
    end if;
   else raise exception 'Função inválida';end if;
   if amount is not null then
    perform farm.require((s->>cur)::bigint>=amount);
    s:=jsonb_set(s,array[cur],to_jsonb((s->>cur)::bigint-amount));
   end if;
   h:=(h-'point')||jsonb_build_object('next',ms+farm.job_clock(k,(h->>'level')::int),'status',case when (h->>'active')::boolean then 'Passeando' else 'De folga' end);
   s:=s||jsonb_build_object('crew',coalesce(s->'crew','{}')||jsonb_build_object(k,h),'labor',coalesce(s->'labor','{}'),'workTime',ms);
   return farm.protect(farm.stations(s,c,ms),ms);
  elsif op='eat' then
   amount:=(c->'recipes'->>k)::int;
   perform farm.require(amount>0 and (s->>'energy')::int<(s->>'energyMax')::int);
   s:=farm.bump(s,'inventory','meal:'||k,-1);
   return s||jsonb_build_object('energy',least((s->>'energyMax')::int,(s->>'energy')::int+amount));
  else
   select value,ordinality-1 into t,i from jsonb_array_elements(s->'tiles') with ordinality where value->>'id'=k;
   perform farm.require(farm.spoiled(t,ms) and p->>'readyAt'=t->>'readyAt');
   s:=farm.bump(s,'inventory','medicine',-1);
   return farm.protect(jsonb_set(s,array['tiles',i::text],(t-'delay')||jsonb_build_object('readyAt',ms)),ms);
  end if;
 end if;
 if op in ('begin','complete','enqueue') then
  task:=case when op='enqueue' then p else s->'tasks'->0 end;
  if task->>'action' in ('harvest','water') then
   select value into t from jsonb_array_elements(s->'tiles') where value->>'id'=task->>'target';
   if farm.spoiled(t,ref) or (task->>'action'='water' and (t->>'watered')::boolean and op<>'enqueue') then
    if op='enqueue' then raise exception 'Planta indisponível';end if;
    -- An intervening recovery, watering or deadline cannot jam an executing queue.
    s:=farm.apply_base(s,'{"type":"tutorial","step":0}',ms,c);
    return jsonb_set(s,'{tasks}',(select coalesce(jsonb_agg(value),'[]') from jsonb_array_elements(s->'tasks') where value->>'id'<>task->>'id' and not(value->'dependencies' ? (task->>'id'))));
   end if;
  end if;
 end if;
 if op='manage' and a='dig' then
  perform farm.require(p->>'x' is not null and p->>'y' is not null);
  s:=farm.bump(s,'inventory','plot',-1);
 end if;
 if op='buy' then perform farm.require(jsonb_typeof(p->'quantity')='number' and p->>'quantity' ~ '^[1-9][0-9]?$');end if;
 s:=farm.apply_homestead(s,p,ms,c);
 if op='manage' and a='remove' then s:=farm.bump(s,'inventory','plot',1);end if;
 if op='rest' then
  -- A freshly maintained room shortens the rest cooldown by five minutes.
  w:=case when (s#>>'{crew,keep,house}')::bigint>ms then 300000 else 0 end+
     case when (s#>>'{crew,keep,barn}')::bigint>ms then 300000 else 0 end;
  s:=s||jsonb_build_object('restUntil',ms+1800000-w);
 end if;
 if op in ('place','store','expand') or (op='manage' and a in ('house','dig','movePlot','upgrade','premium')) then s:=farm.stations(s,c,tick);end if;
 if op='complete' or op='manage' or op in ('place','store','expand') then s:=farm.protect(s,tick);end if;
 return s;
end $$;

-- Keep sequence/epoch untouched by background and shared edits. All game changes
-- are operations on the locked canonical record, never a client snapshot.
alter function public.sync_commands(uuid,bigint,jsonb) set schema farm;
create function public.sync_commands(p_device uuid,p_epoch bigint,p_commands jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare res jsonb; s jsonb; v jsonb;
begin
 res:=farm.sync_commands(p_device,p_epoch,p_commands);
 s:=res->'state';
 if not (res->>'conflict')::boolean and s ? 'crew' and jsonb_array_length(p_commands)<100 then
  v:=farm.work(s,farm.millis(),farm.content());
  if v is distinct from s then
   update farm.player_state set state=v,updated_at=now() where user_id=auth.uid();
   res:=jsonb_set(res,'{state}',v);
  end if;
 end if;
 return res;
end $$;
revoke all on function public.sync_commands(uuid,bigint,jsonb) from public,anon;
grant execute on function public.sync_commands(uuid,bigint,jsonb) to authenticated;
revoke all on all functions in schema farm from public,anon,authenticated;
