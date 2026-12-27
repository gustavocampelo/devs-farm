-- Friendship progress lives beside the existing hearts, never in client commands.
alter table farm.neighbors
 add column parcels jsonb not null default '{}',
 add column tea_day bigint,
 add column patrol_day bigint;

create function farm.friend_rank(points int) returns int language sql immutable set search_path='' as $$
 select case when points>=100 then 4 when points>=50 then 3 when points>=20 then 2 when points>=5 then 1 else 0 end
$$;
create function farm.friend_clock(job text,lv int,h jsonb) returns bigint language sql immutable set search_path='' as $$
 select farm.job_clock(job,lv)*(100-5*coalesce((h->>'bond')::int,0))/100
$$;
-- Only swap the clock in the two existing scheduling sites. Fail closed on
-- schema drift instead of replacing unrelated versions of the offline engine.
do $$
declare fn text; anchor text; src text;
begin
 for fn,anchor in values
  ('farm.work(jsonb,bigint,jsonb)','farm.job_clock(job,lv)'),
  ('farm.apply_before_visits(jsonb,jsonb,bigint,jsonb)','farm.job_clock(k,(h->>''level'')::int)')
 loop
  src:=pg_get_functiondef(fn::regprocedure);
  if array_length(string_to_array(src,anchor),1) is distinct from 2 then
    raise exception 'Unexpected work clock in %',fn;
  end if;
  execute replace(src,anchor,replace(left(anchor,-1),'job_clock','friend_clock')||',h)');
 end loop;
end $$;

-- Server-owned assortment, ordered by friendship rank. The seven visitor
-- families match the stable personality index in src/content/friendship.ts.
create function farm.parcel(person text,stage int) returns text language sql immutable set search_path='' as $$
 select (case person
   when 'grow' then array['seed:radish','plot','medicine','meal:lettuce']
   when 'fish' then array['meal:radish','plot','meal:carrot','meal:wheat']
   when 'feed' then array['feed','feed','meal:egg','meal:milk']
   when 'keep' then array['meal:radish','meal:lettuce','meal:wheat','meal:milk']
   when 'giovanni' then array['medicine','meal:carrot','meal:wheat','meal:egg']
   else case substring(person from 5)::int%7
    when 0 then array['seed:radish','plot','medicine','meal:lettuce']
    when 1 then array['plot','feed','meal:carrot','meal:egg']
    when 2 then array['meal:radish','meal:lettuce','meal:carrot','meal:wheat']
    when 3 then array['medicine','seed:radish','plot','meal:milk']
    when 4 then array['feed','meal:radish','feed','meal:egg']
    when 5 then array['plot','medicine','meal:wheat','meal:carrot']
    else array['seed:radish','meal:lettuce','meal:egg','meal:milk'] end
   end)[stage]
$$;

alter function public.farm_square(text,text,jsonb) set schema farm;
create function public.farm_square(p_event text,p_code text default '',p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); who text:=p_data->>'person'; ms bigint; today bigint;
 outbox jsonb; n farm.neighbors; s jsonb; device_id uuid; worker boolean;
 amount int; earned int; opened int; stage int; item text; old_interval bigint; regenerated bigint; last_ms bigint;
begin
 if p_event not in ('parcel','tea') then
   outbox:=farm.farm_square(p_event,p_code,p_data);
   if p_event not in ('list','home','memory') or outbox ? 'error' then return outbox;end if;
   select * into n from farm.neighbors where player=u;
   today:=(farm.millis()-10800000)/86400000;
   return outbox||jsonb_build_object('parcels',n.parcels,'tea',coalesce(n.tea_day=today,false),'patrol',coalesce(n.patrol_day=today,false));
 end if;
 perform farm.require(u is not null and octet_length(p_data::text)<1500 and length(who) between 1 and 32);
 select * into strict n from farm.neighbors where player=u for update;
 select state,device into strict s,device_id from farm.player_state where user_id=u for update;
 if (device_id::text=p_data->>'device' and s->>'deviceEpoch'=p_data->>'epoch') is not true then
   return '{"error":"Reabra o jogo no dispositivo ativo."}';end if;
 ms:=farm.millis();today:=(ms-10800000)/86400000;
 worker:=who in ('grow','fish','feed','keep');
 if (who='giovanni' or (worker and (s->'crew'->who->>'active')::boolean) or
   (who ~ '^npc-[0-9]{1,8}$' and (n.guests->substring(who from 5)->>'until')::bigint>ms)) is not true
 then return '{"error":"Converse quando essa pessoa voltar à fazenda."}';end if;
 earned:=farm.friend_rank((n.hearts->>who)::int);
 opened:=coalesce((n.parcels->>who)::int,0);
 if p_event='parcel' then
   stage:=opened+1;
   if stage>earned or (p_data->'stage') is distinct from to_jsonb(stage) then
     return '{"error":"Confira o próximo presente na Vila."}';end if;
   item:=farm.parcel(who,stage);
   amount:=case when item like 'seed:%' then 3+stage when item in ('feed','plot') then stage+1
                when item='medicine' then stage else 1+stage/3 end;
   s:=farm.work(s,ms,farm.content());
   if exists(select from jsonb_each(s->'crew') e where (value->>'active')::boolean and (value->>'next')::bigint<=ms) then
     return '{"error":"Sincronize o trabalho da equipe e tente de novo."}';end if;
   if coalesce((s->'inventory'->>item)::int,0)+amount>9999 then
     return '{"error":"Libere espaço na mochila. Guardei o presente para você."}';end if;
   s:=farm.bump(s,'inventory',item,amount);
   if worker then
     -- Preserve the fraction of the current shift that has already elapsed.
     old_interval:=farm.friend_clock(who,(s->'crew'->who->>'level')::int,s->'crew'->who);
     s:=jsonb_set(s,array['crew',who,'bond'],to_jsonb(stage));
     s:=jsonb_set(s,array['crew',who,'next'],to_jsonb(ms+
       ((s->'crew'->who->>'next')::bigint-ms)*farm.friend_clock(who,(s->'crew'->who->>'level')::int,s->'crew'->who)/old_interval));
   end if;
   update farm.neighbors set parcels=jsonb_set(parcels,array[who],to_jsonb(stage)) where player=u;
   outbox:=jsonb_build_object('stage',stage,'item',item,'amount',amount);
 else
   if worker or opened<1 or opened>earned then return '{"error":"Abra o primeiro presente antes da pausa."}';end if;
   if (case when who='giovanni' then n.patrol_day else n.tea_day end)=today then
     return '{"error":"Já fizemos uma pausa hoje. Até amanhã!"}';end if;
   -- Regen also runs between commands. Leave fractional ticks intact.
   last_ms:=(s->>'energyUpdatedAt')::bigint;
   regenerated:=greatest(0,ms-last_ms)/18000;
   amount:=least(5*opened,(s->>'energyMax')::int-(s->>'energy')::int-regenerated);
   if amount<=0 then return '{"error":"Energia cheia! Vamos guardar a pausa para depois."}';end if;
   s:=s||jsonb_build_object('energy',(s->>'energy')::int+regenerated+amount,
      'energyUpdatedAt',last_ms+regenerated*18000);
   if who='giovanni' then update farm.neighbors set patrol_day=today where player=u;
   else update farm.neighbors set tea_day=today where player=u;end if;
   outbox:=jsonb_build_object('energy',amount);
 end if;
 s:=s||jsonb_build_object('shared',coalesce((s->>'shared')::bigint,0)+1);
 update farm.player_state set state=s,updated_at=now() where user_id=u;
 return outbox;
end $$;
revoke all on function public.farm_square(text,text,jsonb) from public,anon;
grant execute on function public.farm_square(text,text,jsonb) to authenticated;
revoke all on all functions in schema farm from public,anon,authenticated;
