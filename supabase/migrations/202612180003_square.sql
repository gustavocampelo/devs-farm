-- Opaque codes are not auth identifiers. The private schema is never exposed.
create table farm.neighbors (
 player uuid primary key references farm.player_state on delete cascade,
 code text not null unique default upper(left(replace(gen_random_uuid()::text,'-',''),12)),
 since_ms bigint not null default 0, calls int not null default 0,
 heartbeat bigint, elapsed int not null default 0, invite int, known int[] not null default '{}', guests jsonb not null default '{}'
);
create table farm.bonds (
 a uuid references farm.neighbors on delete cascade, b uuid references farm.neighbors on delete cascade,
 sender uuid not null, accepted boolean not null default false,
 primary key(a,b),check(a<b and sender in (a,b))
);
create index bonds_other on farm.bonds(b);
create table farm.bans (
 blocker uuid references farm.neighbors on delete cascade, target uuid references farm.neighbors on delete cascade,
 primary key(blocker,target),check(blocker<>target)
);
create table farm.door (
 player uuid primary key references farm.neighbors on delete cascade, host uuid not null references farm.neighbors on delete cascade,
 seen bigint not null, position jsonb not null, gesture text, acted bigint
);
create index door_host on farm.door(host,seen);
alter table farm.neighbors enable row level security;
alter table farm.bonds enable row level security;
alter table farm.bans enable row level security;
alter table farm.door enable row level security;
revoke all on farm.neighbors,farm.bonds,farm.bans,farm.door from public,anon,authenticated;
create function farm.welcome() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into farm.neighbors(player) values(new.user_id) on conflict(player) do nothing;
 return new;
end $$;
create trigger create_code after insert on farm.player_state for each row execute function farm.welcome();
insert into farm.neighbors(player) select user_id from farm.player_state on conflict do nothing;

create function farm.profile(s jsonb, code text) returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('code',code,'name',s->'name','farmName',s->'farmName','appearance',s->'appearance','level',s->'level')
$$;

create function public.farm_square(p_event text,p_code text default '',p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); v uuid; missing boolean:=false; lo uuid; hi uuid; admin boolean:=false;
 ms bigint:=farm.millis(); m farm.neighbors; n farm.neighbors; link farm.bonds;
 host jsonb; own jsonb; t jsonb; idx int; audience jsonb; contacts jsonb; pos jsonb;
 id int; old jsonb;
 x int;y int; kind text; device uuid; c jsonb;
begin
 if u is null or octet_length(p_data::text)>1500 or length(p_code)>64 then raise exception 'Sessão inválida';end if;
 perform farm.require(p_event in ('home','list','find','send','accept','decline','cancel','remove','block','unblock','visit','water','heal','admit','refuse','invite','leave'));
 if p_event in ('home','list','admit','refuse','invite','leave') then v:=u;
 else
  select player into v from farm.neighbors where code=upper(trim(p_code));
  if v is null and length(p_code)=36 and public.farm_admin_allowed() then
   select player into v from farm.neighbors where player::text=p_code;
  end if;
  if v is null then missing:=true;v:=u;end if;
 end if;
 lo:=least(u,v);hi:=greatest(u,v);
 -- All requests (including crossing invitations) acquire these locks in the same order.
 perform 1 from farm.neighbors where player in(u,v) order by player for update;
 select * into m from farm.neighbors where player=u;
 select * into n from farm.neighbors where player=v;
 perform farm.require(m.player is not null and n.player is not null);
 if p_event in ('send','find','invite','block','water','heal') then
  if ms>=m.since_ms+60000 then m.calls:=0;m.since_ms:=ms;end if;
  if m.calls>=20 then return jsonb_build_object('error','Muitos pedidos. Aguarde um minuto.');end if;
  update farm.neighbors set since_ms=m.since_ms,calls=m.calls+1 where player=u;
 end if;
 if missing then return jsonb_build_object('error','Código não encontrado.');end if;
 if v=u and p_event not in ('home','list','admit','refuse','invite','leave') then return jsonb_build_object('error','Esse é seu próprio código.');end if;
 if v<>u then
  select * into link from farm.bonds where a=lo and b=hi;
  if p_event='block' then
   insert into farm.bans values(u,v) on conflict do nothing;
   delete from farm.bonds where a=lo and b=hi;
   delete from farm.door d where (player=u and d.host=v) or (player=v and d.host=u);
   return '{"ok":true}';
  elsif p_event='unblock' then
   delete from farm.bans where blocker=u and target=v;
   return '{"ok":true}';
  end if;
  admin:=p_event='visit' and public.farm_admin_allowed();
  if not admin and exists(select from farm.bans where (blocker=u and target=v) or (target=u and blocker=v)) then
   return '{"error":"Visita ou solicitação indisponível.","revoked":true}';
  end if;
  if p_event='find' then
   return (select farm.profile(state,n.code) from farm.player_state where user_id=v)||jsonb_build_object('relation',case when link.accepted then 'friend' when link.sender=u then 'sent' when link.sender=v then 'received' else 'new' end);
  elsif p_event='send' then
   if link.a is not null then return '{"error":"Já existe uma amizade ou convite pendente. Confira sua lista."}';end if;
   insert into farm.bonds(a,b,sender) values(lo,hi,u);
   return '{"ok":true}';
  elsif p_event='accept' then
   update farm.bonds set accepted=true where a=lo and b=hi and sender=v and not accepted;
   if not found then return '{"error":"Este convite não está mais disponível."}';end if;
   return '{"ok":true}';
  elsif p_event in ('decline','cancel','remove') then
   delete from farm.bonds where a=lo and b=hi and
    ((p_event='remove' and accepted) or (not accepted and sender=case p_event when 'decline' then v when 'cancel' then u end));
   if not found then return '{"error":"Essa solicitação já mudou."}';end if;
   delete from farm.door d where (player=u and d.host=v) or (player=v and d.host=u);
   return '{"ok":true}';
  elsif admin is not true and link.accepted is not true then
   delete from farm.door d where player=u and d.host=v;
   return '{"error":"A visita terminou. A amizade não está mais ativa.","revoked":true}';
  end if;
 end if;
 if p_event='list' then
  select coalesce(jsonb_agg(farm.profile(p.state,b.code)||jsonb_build_object('relation',rel) order by b.code),'[]') into contacts
  from (
    select case when a=u then b else a end as who,case when accepted then 'friend' when sender=u then 'sent' else 'received' end rel from farm.bonds where a=u or b=u
    union all select target,'blocked' from farm.bans where blocker=u
  ) e join farm.neighbors b on b.player=e.who join farm.player_state p on p.user_id=b.player;
  return jsonb_build_object('code',m.code,'contacts',contacts,'rates',farm.rates(),'known',m.known,'guests',m.guests,'invite',m.invite,'serverTime',ms);
 end if;
 if p_event='leave' then delete from farm.door d where player=u;return '{"ok":true}';end if;
 perform 1 from farm.player_state where user_id in (u,v) order by user_id for update;
 select state,player_state.device into own,device from farm.player_state where user_id=u;
 if (device::text=p_data->>'device' and own->>'deviceEpoch'=p_data->>'epoch') is not true then
  return '{"error":"Reabra o jogo no dispositivo ativo.","revoked":true}';
 end if;
 ms:=farm.millis();
 select coalesce(jsonb_object_agg(key,value),'{}') into m.guests from jsonb_each(m.guests) where (value->>'until')::bigint>ms;
 if p_event in ('home','admit','refuse','invite') then
  if p_event='home' then
   -- Credit only short intervals between foreground pulses. No offline catch-up.
   if ms-m.heartbeat between 0 and 30000 and m.invite is null then m.elapsed:=m.elapsed+least(ms-m.heartbeat,greatest(0,coalesce((p_data->>'elapsed')::int,30000)));end if;
   m.heartbeat:=ms;
   if m.elapsed>=900000 and m.invite is null then
    m.elapsed:=m.elapsed-900000;
    id:=floor(random()*1000000)::int;
    while m.guests ? id::text loop id:=id+1;end loop;
    m.invite:=id;
   end if;
  else
   id:=(p_data->>'id')::int;
   if p_event='invite' then perform farm.require(id=any(m.known) and id is distinct from m.invite);
   else
    perform farm.require(m.invite=id);
    m.invite:=null;m.heartbeat:=ms;
    if not(id=any(m.known)) then m.known:=array_append(m.known,id);end if;
   end if;
   if p_event<>'refuse' then
    if m.guests ? id::text then raise exception 'Essa visita já está na fazenda.';end if;
    m.guests:=m.guests||jsonb_build_object(id::text,jsonb_build_object('start',ms,'until',ms+300000+floor(random()*1500001)::int));
   end if;
  end if;
  update farm.neighbors set heartbeat=m.heartbeat,elapsed=m.elapsed,invite=m.invite,guests=m.guests,known=m.known where player=u;
 end if;
 select state into host from farm.player_state where user_id=v;
 if u<>v then
  c:=farm.content();old:=host;
  host:=farm.work(host,ms,c);
  if p_event in ('water','heal') then
   if not exists(select from farm.door d where player=u and d.host=v and seen>ms-30000) then return '{"error":"Entre novamente na fazenda.","revoked":true}';end if;
   select value,ordinality-1 into t,idx from jsonb_array_elements(host->'tiles') with ordinality where value->>'id'=p_data->>'id';
   if (t->>'state'='planted' and t->>'plantedAt'=p_data->>'plantedAt' and t->>'readyAt'=p_data->>'readyAt') is not true then return '{"error":"O canteiro mudou. Atualize a visita."}';end if;
   if p_event='water' then
    if (t->>'watered')::boolean or farm.spoiled(t,ms) or exists(select from jsonb_array_elements(host->'tasks') q where q->>'target'=t->>'id' and q->>'action'='water') then return '{"error":"Esta planta não precisa de rega ou já está na fila."}';end if;
    t:=t||'{"watered":true}';
   else
    if not farm.spoiled(t,ms) then return '{"error":"Esta planta já está saudável."}';end if;
    if coalesce((own->'inventory'->>'medicine')::int,0)<1 then return '{"error":"Você não tem remédio na mochila."}';end if;
    own:=farm.bump(own,'inventory','medicine',-1);
    update farm.player_state set state=own,updated_at=now() where user_id=u;
    t:=(t-'delay')||jsonb_build_object('readyAt',ms);
   end if;
   host:=farm.protect(jsonb_set(host,array['tiles',idx::text],t),ms);
   host:=host||jsonb_build_object('shared',coalesce((host->>'shared')::bigint,0)+1);
  end if;
  if old<>host then update farm.player_state set state=host,updated_at=now() where user_id=v;end if;
 end if;
 pos:=p_data->'position';x:=(pos->>'x')::int;y:=(pos->>'y')::int;
 if x is null or y is null or not farm.free_cell(host,x,y,coalesce(c,farm.content())) then pos:=host->'position';else pos:=jsonb_build_object('x',x,'y',y);end if;
 if p_event='visit' and x is null then
   -- Start next to the farmer, on a walkable cell of the same component.
   x:=(pos->>'x')::int;y:=(pos->>'y')::int;
   select coalesce((select jsonb_build_object('x',a,'y',b) from (values(x+1,y),(x,y+1),(x-1,y),(x,y-1)) q(a,b)
       where farm.free_cell(host,a,b,c) limit 1),pos) into pos;
 end if;
 kind:=case when p_event in ('water','heal') then p_event when p_data->>'pose' in ('walk','plow','plant','water','harvest','fish','collect','produce') then p_data->>'pose' end;
 insert into farm.door as d values(u,v,ms,pos,kind,case when kind is not null then ms end)
 on conflict(player) do update set host=v,seen=ms,position=pos,
 gesture=case when kind is not null or d.host<>v then kind else d.gesture end,
 acted=case when kind is not null then ms when d.host=v then d.acted end;
 select coalesce(jsonb_agg(farm.profile(p.state,b.code)||jsonb_build_object('position',d.position,'pose',case when d.acted>ms-3600 then d.gesture end,'owner',d.player=v)),'[]') into audience
 from farm.door d join farm.neighbors b on b.player=d.player join farm.player_state p on p.user_id=d.player
 where d.host=v and d.player<>u and d.seen>ms-26000 and not exists(select from farm.bans z where (blocker=u and target=d.player) or (target=u and blocker=d.player));
 if u=v then
 return jsonb_build_object('code',m.code,'people',audience,'guests',m.guests,'invite',m.invite,'shared',own->'shared','serverTime',ms,
 'requests',(select count(*) from farm.bonds where (a=u or b=u) and sender<>u and not accepted));
 end if;
 return jsonb_build_object('people',audience,'canHelp',coalesce(link.accepted,false),'guests',n.guests,'serverTime',ms,'position',pos,'medicine',coalesce((own->'inventory'->>'medicine')::int,0),
 'version',concat_ws('/',host->>'revision',coalesce(host->>'shared','0'),coalesce(host->>'workTime','0')),'farm',case when p_event='visit' and p_data->>'version'=concat_ws('/',host->>'revision',coalesce(host->>'shared','0'),coalesce(host->>'workTime','0')) then null else farm.profile(host,n.code)||jsonb_build_object('tiles',host->'tiles','objects',host->'objects','house',host->'house','size',host->'size','rain',host->'rain','revision',host->'revision','shared',host->'shared','workTime',host->'workTime','staff',(select coalesce(jsonb_object_agg(key,jsonb_build_object('id',value->'id','active',true,'point',value->'point')),'{}') from jsonb_each(host->'crew') where (value->>'active')::boolean)) end);
end $$;
revoke all on function public.farm_square(text,text,jsonb) from public,anon;
grant execute on function public.farm_square(text,text,jsonb) to authenticated;
revoke all on all functions in schema farm from public,anon,authenticated;
