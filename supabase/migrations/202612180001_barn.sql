-- Enlarge all five barns atomically. Never clear a crop, move another object
-- or consume inventory to make space. Prefer the old anchor, then nearest fit.
do $$
declare
 data jsonb := farm.content();
 key text; player record; barn record; s jsonb; rest jsonb;
 edge int; dx int; dy int; hx int; hy int; spot record; found_space boolean;
begin
 if data->'catalog'->'decor-9-0'->>'width'='8' then return; end if;
 for i in 0..4 loop
   key:='decor-9-'||i;
   if (data->'catalog'->key->>'width') is distinct from '1' or
      (data->'catalog'->key->>'height') is distinct from '1' then
     raise exception 'Unexpected barn dimensions';
   end if;
   data:=jsonb_set(data,array['catalog',key],(data->'catalog'->key)||'{"width":8,"height":8}'::jsonb);
 end loop;
 for player in select user_id,state from farm.player_state p
   where exists(select from jsonb_array_elements(p.state->'objects') a where a->>'itemId' like 'decor-9-%') for update
 loop
   s:=player.state;
   edge:=(s->>'size')::int;
   for barn in select value as obj,ordinality-1 as idx from jsonb_array_elements(s->'objects') with ordinality
     where value->>'itemId' like 'decor-9-%'
   loop
     rest:=jsonb_set(s,'{objects}',(s->'objects')-barn.idx::int);
     found_space:=false;
     for spot in select x,y from generate_series(0,edge-8) x cross join generate_series(0,edge-8) y
       order by abs(x-(barn.obj->>'x')::int)+abs(y-(barn.obj->>'y')::int),x,y
     loop
       if not farm.clear_area(rest,data,spot.x,spot.y,8,8) then continue; end if;
       hx:=7+(s->>'house')::int; hy:=hx+1;
       if hx between spot.x and spot.x+7 and hy between spot.y and spot.y+7 then continue; end if;
       dx:=case when barn.obj->>'rotation'='1' then 8 else 5 end;
       dy:=13-dx;
       if not farm.free_cell(rest,spot.x+dx,spot.y+dy,data) then continue; end if;
       s:=jsonb_set(s,array['objects',barn.idx::text],barn.obj||jsonb_build_object('x',spot.x,'y',spot.y));
       found_space:=true;
       exit;
     end loop;
     if not found_space then raise exception 'No free 8x8 area with accessible door';end if;
   end loop;
   if s is distinct from player.state then
     update farm.player_state set state=s where user_id=player.user_id;
   end if;
 end loop;
 execute format('create or replace function farm.content() returns jsonb language sql immutable set search_path='''' as %L',
   format('select %L::jsonb',data::text));
end $$;
