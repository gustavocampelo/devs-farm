-- Extend the existing care rules without duplicating them.
do $$
declare src text:=pg_get_functiondef('farm.apply(jsonb,jsonb,bigint,jsonb)'::regprocedure);
begin
 if strpos(src,'''duck'',''rabbit'',''goat''')=0 then raise exception 'Unexpected care rules'; end if;
 execute replace(src,'''duck'',''rabbit'',''goat''','''duck'',''rabbit'',''goat'',''cattle'',''donkey'',''aviary''');
end $$;
alter function farm.apply(jsonb,jsonb,bigint,jsonb) rename to apply_field;

create function farm.rest_cycle(items jsonb,ms bigint) returns jsonb language sql immutable set search_path='' as $$
 select coalesce(jsonb_agg(case when (v->>'readyAt')::bigint>ms
 then jsonb_set(v,'{readyAt}',to_jsonb(greatest(ms,(v->>'readyAt')::bigint-900000)))
 else v end order by i),'[]') from jsonb_array_elements(items) with ordinality as a(v,i)
$$;
create function farm.apply(s jsonb,p jsonb,ms bigint,c jsonb) returns jsonb language plpgsql set search_path='' as $$
declare op text:=p->>'type'; room text:=p->>'room'; objects jsonb:=p->'layout'; k text; add_energy int; house jsonb:=s->'rooms'->'house';
begin
 if (op='enqueue' and p->>'action'='produce') or (op='complete' and s->'tasks'->0->>'action'='produce') then
   perform farm.require(not exists(select from jsonb_array_elements(s->'objects') obj
     where obj->>'id'=(case when op='enqueue' then p->>'target' else s->'tasks'->0->>'target' end)
       and obj->>'itemId'='cattle' and coalesce((obj->>'female')::int,0)=0));
 end if;
 if op='pet' then return farm.apply_field(s,p,ms,c)||'{"riding":false}'::jsonb;end if;
 if op not in ('ride','furnish','cook','rest') then return farm.apply_field(s,p,ms,c);end if;
 s:=farm.apply_base(s,'{"type":"tutorial","step":0}',ms,c);
 if op='ride' then
 perform farm.require((s->'inventory'->>'horse')::int>0 and jsonb_typeof(p->'mounted')='boolean'
 and jsonb_array_length(p->'colors')=4 and not exists(select from jsonb_array_elements(p->'colors') v where v::text !~ '^[0-9]$'));
 return s||jsonb_build_object('pet','horse','riding',p->'mounted','tack',p->'colors');
 elsif op='furnish' then
 perform farm.require(room in ('house','barn') and jsonb_typeof(objects)='object' and pg_column_size(objects)<4096);
 perform farm.require(not exists(select from jsonb_each(objects)
 where not(c->'rooms'->room ? key) or value::text !~ '^\[[0-5], [0-4], [0-3]\]$')
 and not exists(select from jsonb_each(objects) group by value->0,value->1 having count(*)>1));
 return s||jsonb_build_object('rooms',coalesce(s->'rooms','{}')||jsonb_build_object(room,objects));
 elsif op='rest' then
 perform farm.require((house is null or house ? 'bed') and ms>=coalesce((s->>'restUntil')::bigint,0) and jsonb_array_length(s->'tasks')=0);
 return s||jsonb_build_object('energy',s->'energyMax','energyUpdatedAt',ms,'restUntil',ms+1800000,
 'tiles',farm.rest_cycle(s->'tiles',ms),'objects',farm.rest_cycle(s->'objects',ms));
 else
 add_energy:=(c->'recipes'->>(p->>'crop'))::int;
 perform farm.require(add_energy>0 and (house is null or house ? 'stove') and (s->>'energy')::int<(s->>'energyMax')::int);
 k:='product:'||(p->>'crop');
 if coalesce((s->'inventory'->>k)::int,0)=0 then k:=k||':watered';end if;
 s:=farm.bump(farm.bump(s,'inventory',k,-1),'counters','cook',1);
 return s||jsonb_build_object('energy',least((s->>'energyMax')::int,(s->>'energy')::int+add_energy));
 end if;
end $$;
revoke all on function farm.apply(jsonb,jsonb,bigint,jsonb),farm.rest_cycle(jsonb,bigint) from public,anon,authenticated;
