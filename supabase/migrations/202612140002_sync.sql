create table if not exists farm.player_state (
 user_id uuid primary key references auth.users(id) on delete cascade,
 device uuid not null, state jsonb not null,
 updated_at timestamptz not null default now(),
 check ((state->>'coins')::bigint>=0 and (state->>'crystals')::bigint>=0 and (state->>'energy')::int>=0)
);
create table if not exists farm.receipts (
 user_id uuid references farm.player_state on delete cascade, id uuid, revision bigint not null,
 kind text not null, coins bigint not null, crystals bigint not null, recorded_at timestamptz default now(),
 primary key(user_id,id)
);
alter table farm.player_state enable row level security;
alter table farm.receipts enable row level security;
revoke all on all tables in schema farm from public,anon,authenticated;
create or replace function farm.require(ok boolean) returns void language plpgsql as $$
begin if ok is not true then raise exception 'Ação inválida para o estado confirmado.'; end if; end $$;
create or replace function farm.bump(s jsonb, bucket text, k text, n int) returns jsonb language plpgsql as $$
declare v bigint:=coalesce((s->bucket->>k)::bigint,0)+n;
begin perform farm.require(v>=0); return jsonb_set(s,array[bucket,k],to_jsonb(v)); end $$;
create or replace function farm.free_cell(s jsonb,x int,y int,c jsonb) returns boolean language plpgsql as $$
declare obj jsonb; item jsonb;
begin
 if x<0 or y<0 or x>=(s->>'size')::int or y>=(s->>'size')::int or c->'blocked' ? (x||','||y) then return false; end if;
 for obj in select value from jsonb_array_elements(s->'objects') loop
 item:=c->'catalog'->(obj->>'itemId');
 if (item->>'solid')::boolean and x-(obj->>'x')::int between 0 and (item->>(case obj->>'rotation' when '0' then 'width' else 'height' end))::int-1
 and y-(obj->>'y')::int between 0 and (item->>(case obj->>'rotation' when '0' then 'height' else 'width' end))::int-1 then return false; end if;
 end loop;
 return true;
end $$;
create or replace function farm.apply(s jsonb,p jsonb,ms bigint,c jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
 op text:=p->>'type'; k text:=p->>'id'; t jsonb:=s->'tasks'->0; a text; b text; target jsonb; idx int;
 item jsonb:=c->'catalog'->k; crop jsonb; inv jsonb:=s->'inventory'; q int:=(p->>'quantity')::int;
 cash bigint:=(s->>'coins')::bigint; gems bigint:=(s->>'crystals')::bigint; diff int:=0;
 lv int:=(s->>'level')::int; points int:=(s->>'xp')::int; event text; times int:=1;
 en int:=(s->>'energy')::int; cap int:=(s->>'energyMax')::int; last_ms bigint:=(s->>'energyUpdatedAt')::bigint;
 held int; cost int; pos jsonb:=p->'position'; x int; y int; w int; h int; rot int; part text; n int; deps jsonb;
begin
 perform farm.require(ms>=(s->>'lastClock')::bigint and ms<=(extract(epoch from clock_timestamp())*1000)::bigint+5000 and octet_length(p::text)<4096);
 en:=least(cap,en+(ms-last_ms)/18000);
 last_ms:=case when en=cap then ms else last_ms+((ms-last_ms)/18000)*18000 end;
 select coalesce(sum((value->>'cost')::int),0) into held from jsonb_array_elements(s->'tasks') where (value->>'reserved')::boolean;
 if op in ('position','begin') then
 x:=(pos->>'x')::int;y:=(pos->>'y')::int;
 perform farm.require(pos=jsonb_build_object('x',x,'y',y) and x is not null and y is not null and farm.free_cell(s,x,y,c));
 s:=s||jsonb_build_object('position',pos);
 end if;
 case op
 when 'position' then event:='walk';
 when 'tutorial' then perform farm.require((p->>'step')::int between 0 and 10);s:=s||jsonb_build_object('tutorial',greatest((s->>'tutorial')::int,(p->>'step')::int));
 when 'pause' then perform farm.require(jsonb_typeof(p->'paused')='boolean');s:=s||jsonb_build_object('paused',p->'paused');
 when 'enqueue' then
 a:=p->>'action'; cost:=case when a in ('produce','collect') then 2 else 1 end;
 perform farm.require(a in ('plow','plant','water','harvest','produce','collect') and length(k) between 1 and 64 and jsonb_array_length(s->'tasks')<2000 and not exists(select from jsonb_array_elements(s->'tasks') where value->>'id'=k));
 b:=case cost when 2 then 'objects' else 'tiles' end;
 perform farm.require(exists(select from jsonb_array_elements(s->b) where value->>'id'=p->>'target'));
 select coalesce(jsonb_agg(value->>'id'),'[]') into deps from jsonb_array_elements(s->'tasks') where value->>'target'=p->>'target';
 if a='plant' then perform farm.require((c->'cultures'->(p->>'cropId')->>'level')::int<=lv);end if;
 t:=jsonb_strip_nulls(jsonb_build_object('action',a,'target',p->>'target','id',k,'cost',cost,'queuedAt',ms,'reserved',en-held>=cost,'sequence',(s->>'sequence')::bigint+1,'status',case when en-held>=cost then 'pending' else 'waiting' end,'dependencies',deps,'cropId',p->>'cropId'));
 s:=jsonb_set(s,'{tasks}',(s->'tasks')||t);
 when 'cancel' then
 perform farm.require(exists(select from jsonb_array_elements(s->'tasks') where value->>'id'=k and value->>'status'<>'executing'));
 s:=jsonb_set(s,'{tasks}',(select coalesce(jsonb_agg(value),'[]') from jsonb_array_elements(s->'tasks') where value->>'id'<>k and not (value->'dependencies' ? k)));
 when 'begin','complete' then
 perform farm.require(t->>'id'=k and not (s->>'paused')::boolean);
 a:=t->>'action';cost:=(t->>'cost')::int;
 b:=case cost when 2 then 'objects' else 'tiles' end;
 select value,ordinality-1 into target,idx from jsonb_array_elements(s->b) with ordinality where value->>'id'=t->>'target';
 perform farm.require(target is not null and en>=cost);
 if op='begin' then
 perform farm.require(t->>'status'<>'executing' and (en-held>=cost or (t->>'reserved')::boolean) and abs(x-(target->>'x')::int)+abs(y-(target->>'y')::int)=1);
 s:=jsonb_set(s,'{tasks,0}',t||jsonb_build_object('startedAt',ms,'status','executing','reserved',true));
 else
 perform farm.require(t->>'status'='executing' and ms-(t->>'startedAt')::bigint>=3000);
 event:=a;en:=en-cost;
 case a
 when 'plow' then perform farm.require(target->>'state'='virgin');target:=target||'{"state":"plowed"}';
 when 'plant' then
 crop:=c->'cultures'->(t->>'cropId');
 perform farm.require(target->>'state'='plowed' and (crop->>'level')::int<=lv);
 s:=farm.bump(s,'inventory','seed:'||(crop->>'id'),-1);
 target:=target||jsonb_build_object('state','planted','cropId',crop->>'id','watered',false,'plantedAt',ms,'readyAt',ms+(crop->>'durationMs')::bigint);
 when 'water' then perform farm.require(target->>'state'='planted' and not (target->>'watered')::boolean);target:=target||'{"watered":true}';
 when 'harvest' then
 perform farm.require(target->>'state'='planted' and (target->>'readyAt')::bigint<=ms);
 crop:=c->'cultures'->(target->>'cropId');diff:=(crop->>'xp')::int;
 s:=farm.bump(s,'inventory','product:'||(crop->>'id')||case when (target->>'watered')::boolean then ':watered' else '' end,1);
 target:=(target-'cropId'-'plantedAt'-'readyAt')||'{"state":"virgin","watered":false}';
 when 'produce','collect' then
 item:=c->'catalog'->(target->>'itemId');perform farm.require(item->>'category'='production');
 if a='produce' then
 perform farm.require(not (target ? 'readyAt'));s:=farm.bump(s,'inventory','feed',-1);target:=target||jsonb_build_object('readyAt',ms+(item->>'duration')::int);
 else
 perform farm.require((target->>'readyAt')::bigint<=ms);target:=target-'readyAt';
 s:=farm.bump(s,'inventory','product:'||(item->>'output'),1);diff:=(c->'productions'->(item->>'output')->>'xp')::int;
 end if;
 end case;
 s:=jsonb_set(jsonb_set(s,array[b,idx::text],target),'{tasks}',(s->'tasks')-0);
 end if;
 when 'buy' then
 perform farm.require((item->>'level')::int<=lv and q between 1 and 99 and (not (item->>'unique')::boolean or (q=1 and coalesce((inv->>k)::int,0)=0)));
 if item->>'currency'='coins' then cash:=cash-q*(item->>'price')::bigint;
 else gems:=gems-q*(item->>'price')::bigint;end if;
 s:=farm.bump(s,'inventory',k,q);
 when 'sell' then
 perform farm.require(q between 1 and 9999 and k like 'product:%');
 a:=split_part(k,':',2);crop:=c->'cultures'->a;
 n:=coalesce(floor((crop->>'salePrice')::numeric*case when split_part(k,':',3)='watered' then 1.1 else 1 end)::int,(c->'productions'->a->>'price')::int);
 perform farm.require(n>0);cash:=cash+q*n;
 s:=farm.bump(s,'inventory',k,-q); event:='sell';times:=q;
 when 'claim' then
 perform farm.require(not (s->'claimed' ? k));
 item:=c->'quests'->k;
 if item is not null then
 perform farm.require((s->'counters'->>(item->>'counter'))::int>=(item->>'target')::int);
 cash:=cash+(item->>'coins')::int;diff:=(item->>'xp')::int;
 else
 a:=split_part(k,':',3);b:=(ms/86400000)||':'||a;
 perform farm.require(k='daily:'||b and a in ('plant','water','harvest') and (s->'daily'->>b)::int>=5);
 cash:=cash+25;diff:=10;
 end if;s:=jsonb_set(s,'{claimed}',(s->'claimed')||to_jsonb(k));

 when 'pet' then
 perform farm.require((k='' or (c->'catalog'->k->>'category'='pet' and (inv->>k)::int>0)) and length(p->>'name')<=30);
 s:=s||jsonb_build_object('pet',k,'petName',p->>'name');
 when 'avatar' then
 perform farm.require(length(p->>'name') between 1 and 30 and length(p->>'farmName') between 1 and 40);
 item:='{}';
 for part,n in select key,value::int from jsonb_each_text('{"body":1,"skin":11,"hair":13,"hairColor":15,"top":9,"bottom":7,"dress":6,"shoes":5,"hat":8,"accessory":5,"primary":15,"secondary":15}') loop
 q:=(p->'appearance'->>part)::int;perform farm.require(q between 0 and n);
 if part in ('hair','top','bottom','dress','shoes','hat','accessory') and q>=2 then perform farm.require((inv->>('cosmetic:'||part||'-'||q))::int>0);end if;
 item:=item||jsonb_build_object(part,q);
 end loop;
 s:=s||jsonb_build_object('name',p->>'name','farmName',p->>'farmName','appearance',item);
 when 'place','store' then
 select value,ordinality-1 into target,idx from jsonb_array_elements(s->'objects') with ordinality where value->>'id'=k;
 if target is not null then
 perform farm.require(not (target ? 'readyAt'));
 s:=jsonb_set(s,'{objects}',(s->'objects')-idx);
 end if;
 if op='store' then perform farm.require(target is not null);s:=farm.bump(s,'inventory',target->>'itemId',1);
 else
 a:=p->>'itemId';item:=c->'catalog'->a;
 rot:=(p->>'rotation')::int;x:=(p->>'x')::int;y:=(p->>'y')::int;
 perform farm.require(length(k) between 1 and 64 and item->>'category' in ('production','decor') and rot in (0,1) and x>=0 and y>=0);
 if target is null then s:=farm.bump(s,'inventory',a,-1);else perform farm.require(target->>'itemId'=a);end if;
 w:=(item->>(case rot when 0 then 'width' else 'height' end))::int;h:=(item->>(case rot when 0 then 'height' else 'width' end))::int;
 for i in x..x+w-1 loop for j in y..y+h-1 loop
 pos:=jsonb_build_object('x',i,'y',j);
 perform farm.require(farm.free_cell(s,i,j,c) and s->'position'<>pos and not (s->'tiles' @> jsonb_build_array(pos)));
 end loop;end loop;
 s:=jsonb_set(s,'{objects}',(s->'objects')||jsonb_build_object('id',k,'itemId',a,'x',x,'y',y,'rotation',rot));
 end if;
 when 'expand' then
 n:=(s->>'expansion')::int;item:=c->'expansions'->n;
 perform farm.require((item->>'level')::int<=lv);
 cash:=cash-(item->>'price')::int;w:=(item->>'size')::int;
 s:=s||jsonb_build_object('size',w,'expansion',n+1);
 for j in 8..w-2 loop for i in 8..w-2 loop
 exit when jsonb_array_length(s->'tiles')>=(item->>'count')::int;
 pos:=jsonb_build_object('x',i,'y',j);
 if farm.free_cell(s,i,j,c) and not (s->'tiles' @> jsonb_build_array(pos)) then
 target:=pos||jsonb_build_object('id','tile-'||jsonb_array_length(s->'tiles'),'state','virgin','watered',false);
 s:=jsonb_set(s,'{tiles}',(s->'tiles')||target);
 end if;
 end loop;end loop;
 else raise exception 'Comando desconhecido';
 end case;
 perform farm.require(cash>=0 and gems>=0);
 if event is not null then s:=farm.bump(farm.bump(s,'counters',event,times),'daily',(ms/86400000)||':'||event,times);end if;
 points:=least(points+diff,(c->'levels'->99->>'xp')::int);
 while lv<100 and (c->'levels'->lv->>'xp')::int<=points loop
 lv:=lv+1;
 if not(s->'rewarded' @> jsonb_build_array(lv)) then gems:=gems+5;s:=jsonb_set(s,'{rewarded}',(s->'rewarded')||to_jsonb(lv));end if;
 end loop;
 return s||jsonb_build_object('coins',cash,'crystals',gems,'xp',points,'level',lv,'energy',en,'energyUpdatedAt',last_ms,'lastClock',ms,'revision',(s->>'revision')::bigint+1,'sequence',(s->>'sequence')::bigint+1);
end $$;
create or replace function public.bootstrap(p_device uuid,p_epoch bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();s jsonb;d uuid;ms bigint:=(extract(epoch from clock_timestamp())*1000)::bigint;epoch bigint;
begin
 perform farm.require(u is not null and p_device is not null);
 insert into farm.player_state(user_id,device,state) values(u,p_device,(farm.content()->'initial')||jsonb_build_object('userId',u,'deviceEpoch',1,'energyUpdatedAt',ms,'lastClock',ms)) on conflict do nothing;
 select state,device into s,d from farm.player_state where user_id=u for update;
 epoch:=(s->>'deviceEpoch')::bigint;
 if d<>p_device then
 epoch:=epoch+1;s:=s||jsonb_build_object('deviceEpoch',epoch);
 update farm.player_state set device=p_device,state=s where user_id=u;
 end if;
 return jsonb_build_object('state',s,'epoch',epoch,'serverTime',ms,'accepted','[]'::jsonb,'conflict',p_epoch<>0 and p_epoch<>epoch);
end $$;
create or replace function public.sync_commands(p_device uuid,p_epoch bigint,p_commands jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();s jsonb;d uuid;epoch bigint;cmd jsonb;c jsonb:=farm.content();accepted jsonb:='[]';rejected jsonb:='[]';conflict boolean;cid uuid;prev jsonb;
begin
 perform farm.require(u is not null and p_device is not null and p_epoch is not null and jsonb_array_length(p_commands)<=100);
 select state,device into s,d from farm.player_state where user_id=u for update;
 perform farm.require(s is not null);
 epoch:=(s->>'deviceEpoch')::bigint;
 conflict:=p_device<>d or p_epoch<>epoch;
 for cmd in select value from jsonb_array_elements(p_commands) loop
 exit when conflict;
 cid:=(cmd->>'id')::uuid;
 if exists(select from farm.receipts where user_id=u and id=cid) then accepted:=accepted||to_jsonb(cid);continue;end if;
 if not coalesce((cmd->>'revision')::bigint=(s->>'revision')::bigint and (cmd->>'sequence')::bigint=(s->>'sequence')::bigint+1 and cmd->>'adminRevision'=s->>'adminRevision' and cmd->>'epoch'=epoch::text and cmd->>'deviceId'=d::text and cmd->>'protocolVersion'='1' and cmd->>'contentVersion'='2',false) then conflict:=true;exit;end if;
 begin
 prev:=s;
 s:=farm.apply(s,cmd->'payload',(cmd->>'at')::bigint,c);
 insert into farm.receipts(user_id,id,revision,kind,coins,crystals) values(u,cid,(s->>'revision')::bigint,cmd->'payload'->>'type',(s->>'coins')::bigint-(prev->>'coins')::bigint,(s->>'crystals')::bigint-(prev->>'crystals')::bigint);
 accepted:=accepted||to_jsonb(cid);
 exception when others then
 s:=prev;rejected:=rejected||jsonb_build_object('id',cid,'reason','Ação inválida para o estado confirmado.');exit;
 end;
 end loop;
 if jsonb_array_length(accepted)>0 then update farm.player_state set state=s,updated_at=now() where user_id=u;end if;
 return jsonb_build_object('state',s,'epoch',epoch,'serverTime',(extract(epoch from clock_timestamp())*1000)::bigint,'accepted',accepted,'rejected',rejected,'conflict',conflict);
end $$;
revoke all on all functions in schema farm from public,anon,authenticated;
revoke all on function public.bootstrap(uuid,bigint),public.sync_commands(uuid,bigint,jsonb) from public,anon;
grant execute on function public.bootstrap(uuid,bigint),public.sync_commands(uuid,bigint,jsonb) to authenticated;

