-- All social data stays in the private schema. A random visit grants one
-- short renewable pass; knowing a code alone never opens a stranger's gate.
alter table farm.neighbors add column discoverable boolean not null default true,
 add column outing uuid references farm.neighbors(player) on delete set null,
 add column through_ms bigint, add column last_read bigint not null default 0,
 add column hearts jsonb not null default '{}', add column last_chat bigint;
create table farm.guestbook (
 entry bigint generated always as identity primary key,
 host_id uuid not null references farm.neighbors on delete cascade,
 visitor_id uuid references farm.neighbors on delete set null,
 event text not null check(event in ('visit','water','heal','caught','steal')),
 stamp bigint not null, day_key bigint not null, crop text
);
alter table farm.guestbook enable row level security;
revoke all on farm.guestbook from public,anon,authenticated;
create index recent_guests on farm.guestbook(host_id,entry desc);
create unique index daily_guard on farm.guestbook(host_id,day_key) where event='caught';
create unique index daily_pick on farm.guestbook(host_id,visitor_id,day_key) where event in ('caught','steal');
create index old_visits on farm.guestbook(stamp);

create function farm.journal(who uuid,ms bigint) returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',e.entry,'at',e.stamp,'event',e.event,'crop',e.crop,
 'name',case when s.state->>'name' not like '%@%' then split_part(s.state->>'name',' ',1) else 'Visitante' end,'code',n.code) order by e.entry desc),'[]')
 from (select * from farm.guestbook where host_id=who and stamp>ms-2592000000 order by entry desc limit 100) e
 left join farm.neighbors n on n.player=e.visitor_id left join farm.player_state s on s.user_id=n.player
$$;

-- Use provider identity, never an email or a field in a client command.
create function farm.google_name(who uuid) returns text language sql stable set search_path='' as $$
 select left(trim(regexp_replace(v,'[[:space:][:cntrl:]]+',' ','g')),30) from
 (select coalesce(nullif(to_jsonb(i)->'identity_data'->>'full_name',''),to_jsonb(i)->'identity_data'->>'name') v
 from auth.identities i where i.provider='google' and i.user_id=who) q
 where v not like '%@%' and trim(v)<>'' limit 1
$$;
create or replace function farm.profile(s jsonb, code text) returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('code',code,'name',case when s->>'name' like '%@%' then 'Fazendeiro' else split_part(s->>'name',' ',1) end,'farmName',s->'farmName','appearance',s->'appearance','level',s->'level')
$$;
alter function public.bootstrap(uuid,bigint) set schema farm;
create function public.bootstrap(p_device uuid,p_epoch bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare res jsonb; nm text;
begin
 res:=farm.bootstrap(p_device,p_epoch);
 nm:=farm.google_name(auth.uid());
 while length(nm)+length(regexp_replace(nm,'[\u0001-\uFFFF]','','g'))>30 loop nm:=left(nm,-1);end loop;
 if nm is not null and nm<>res->'state'->>'name' then
   update farm.player_state set state=jsonb_set(state,'{name}',to_jsonb(nm)) where user_id=auth.uid();
   res:=jsonb_set(res,'{state,name}',to_jsonb(nm));
 end if;
 return res;
end $$;
revoke all on function public.bootstrap(uuid,bigint) from public,anon;
grant execute on function public.bootstrap(uuid,bigint) to authenticated;
alter function farm.apply(jsonb,jsonb,bigint,jsonb) rename to apply_before_visits;
create function farm.apply(s jsonb,p jsonb,ms bigint,c jsonb) returns jsonb language plpgsql set search_path='' as $$
begin
 if p->>'type'='avatar' then
  p:=jsonb_set(p,'{name}',s->'name');
  perform farm.require(length(trim(p->>'farmName')) between 1 and 40);
 end if;
 return farm.apply_before_visits(s,p,ms,c);
end $$;

create or replace function public.farm_square(p_event text,p_code text default '',p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); v uuid; missing boolean:=false; lo uuid; hi uuid; admin boolean:=false;
 ms bigint:=farm.millis(); m farm.neighbors; n farm.neighbors; link farm.bonds;
 host jsonb; own jsonb; t jsonb; idx int; audience jsonb; contacts jsonb; pos jsonb;
 id int; old jsonb;
 day_no bigint; pass boolean:=false; guarded boolean; stolen boolean:=false; first_visit boolean; person text; fond int; prize text;
 x int;y int; kind text; device uuid; c jsonb;
begin
 if u is null or octet_length(p_data::text)>1500 or length(p_code)>64 then raise exception 'Sessão inválida';end if;
 perform farm.require(p_event in ('random','privacy','memory','read','steal','home','list','find','send','accept','decline','cancel','remove','block','unblock','visit','water','heal','admit','refuse','invite','leave'));
 if p_event in ('random','privacy','memory','read','home','list','admit','refuse','invite','leave') then v:=u;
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
 if p_event in ('random','memory','steal','send','find','invite','block','water','heal') then
  if ms>=m.since_ms+60000 then m.calls:=0;m.since_ms:=ms;end if;
  if m.calls>=20 then return jsonb_build_object('error','Muitos pedidos. Aguarde um minuto.');end if;
  update farm.neighbors set since_ms=m.since_ms,calls=m.calls+1 where player=u;
 end if;
 if missing then return jsonb_build_object('error','Código não encontrado.');end if;
 if v=u and p_event not in ('privacy','random','memory','read','home','list','admit','refuse','invite','leave') then return jsonb_build_object('error','Esse é seu próprio código.');end if;
 day_no:=(ms-10800000)/86400000;
 guarded:=exists(select from farm.guestbook where host_id=u and event='caught' and day_key=day_no);
 if v<>u then
  pass:=coalesce(m.outing=v and m.through_ms>ms and n.discoverable,false);
  select * into link from farm.bonds where a=lo and b=hi;
  if p_event='block' then
   insert into farm.bans values(u,v) on conflict do nothing;
   delete from farm.bonds where a=lo and b=hi;
   update farm.neighbors set outing=null,through_ms=null where (player=u and outing=v) or (player=v and outing=u);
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
   update farm.neighbors set outing=null,through_ms=null where (player=u and outing=v) or (player=v and outing=u);
   delete from farm.door d where (player=u and d.host=v) or (player=v and d.host=u);
   return '{"ok":true}';
  elsif not admin and exists(select from farm.guestbook where host_id=v and visitor_id=u and day_key=day_no and event='caught') then
   return '{"error":"Giovanni fechou a porteira para você até amanhã.","revoked":true}';
  elsif admin is not true and link.accepted is not true and not (pass and p_event in ('visit','steal')) then
   if pass and p_event in ('water','heal') then return '{"error":"Somente amigos podem cuidar da horta."}';end if;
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
  return jsonb_build_object('history',farm.journal(u,ms),'guarded',guarded,'hearts',m.hearts,'discoverable',m.discoverable,'code',m.code,'contacts',contacts,'rates',farm.rates(),'known',m.known,'guests',m.guests,'invite',m.invite,'serverTime',ms);
 end if;

 perform 1 from farm.player_state where user_id in (u,v) order by user_id for update;
 select state,player_state.device into own,device from farm.player_state where user_id=u;
 if (device::text=p_data->>'device' and own->>'deviceEpoch'=p_data->>'epoch') is not true then
  return '{"error":"Reabra o jogo no dispositivo ativo.","revoked":true}';
 end if;
 ms:=farm.millis();
 select coalesce(jsonb_object_agg(key,value),'{}') into m.guests from jsonb_each(m.guests) where (value->>'until')::bigint>ms;
 if p_event='leave' then
  update farm.neighbors set outing=null,through_ms=null where player=u;
  delete from farm.door d where player=u;
  return '{"ok":true}';
 end if;
 if p_event='random' then
  select nb.code,nb.player into kind,v from farm.neighbors nb join farm.player_state p on p.user_id=nb.player
   where nb.player<>u and nb.discoverable and (p.state->>'tutorial')::int>0
   and not exists(select from farm.bans z where (z.blocker=u and z.target=nb.player) or (z.target=u and z.blocker=nb.player))
   and not exists(select from farm.guestbook g where host_id=nb.player and visitor_id=u and event='caught' and day_key=day_no)
   order by random() limit 1;
  if v is null then return '{"error":"Nenhuma fazenda disponível agora."}';end if;
  update farm.neighbors set outing=v,through_ms=ms+60000 where player=u;
  return jsonb_build_object('code',kind);
 elsif p_event='privacy' then
  perform farm.require(jsonb_typeof(p_data->'open')='boolean');
  update farm.neighbors set discoverable=(p_data->>'open')::boolean where player=u;
  return '{"ok":true}';
 elsif p_event='read' then
  update farm.neighbors set last_read=greatest(last_read,coalesce((select max(entry) from farm.guestbook where host_id=u and entry<=(p_data->>'last')::bigint),0)) where player=u;
  return '{"ok":true}';
 elsif p_event='memory' then
  person:=p_data->>'person';
  perform farm.require(p_data->>'action' in ('talk','play','hug') and
   (person='giovanni' or (person in ('grow','fish','feed','keep') and (own->'crew'->person->>'active')::boolean)
    or (person like 'npc-%' and m.guests ? substr(person,5))));
  if m.last_chat>ms-1500 then return '{"error":"Espere um instante para continuar."}';end if;
  fond:=least(100,coalesce((m.hearts->>person)::int,0)+case p_data->>'action' when 'hug' then 3 when 'play' then 2 else 1 end);
  update farm.neighbors set last_chat=ms,hearts=jsonb_set(hearts,array[person],to_jsonb(fond)) where player=u;
  return jsonb_build_object('hearts',fond);
 end if;
 if p_event in ('home','admit','refuse','invite') then
  if p_event='home' then
   update farm.neighbors set outing=null,through_ms=null where player=u and outing is not null and through_ms<ms;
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
  first_visit:=not exists(select from farm.door d where player=u and d.host=v and d.seen>ms-30000);
  if pass then update farm.neighbors set through_ms=ms+60000 where player=u;end if;
  if p_event='visit' and first_visit then
   delete from farm.guestbook where stamp<ms-2592000000;
   insert into farm.guestbook(host_id,visitor_id,event,stamp,day_key) values(v,u,'visit',ms,day_no);
  end if;
  c:=farm.content();old:=host;
  host:=farm.work(host,ms,c);
  if p_event in ('steal','water','heal') then
   if not exists(select from farm.door d where player=u and d.host=v and seen>ms-30000) then return '{"error":"Entre novamente na fazenda.","revoked":true}';end if;
   select value,ordinality-1 into t,idx from jsonb_array_elements(host->'tiles') with ordinality where value->>'id'=p_data->>'id';
   if (t->>'state'='planted' and t->>'plantedAt'=p_data->>'plantedAt' and t->>'readyAt'=p_data->>'readyAt') is not true then return '{"error":"O canteiro mudou. Atualize a visita."}';end if;
   if p_event='steal' then
    if (t->>'readyAt')::bigint>ms or farm.spoiled(t,ms) or not (c->'cultures' ? (t->>'cropId')) then return '{"error":"Escolha uma planta madura e saudável."}';end if;
    if exists(select from jsonb_array_elements(host->'tasks') q where q->>'target'=t->>'id') then return '{"error":"Este canteiro já está na fila do dono."}';end if;
    if exists(select from farm.guestbook where host_id=v and visitor_id=u and day_key=day_no and event in ('caught','steal')) then return '{"error":"Você já tentou colher aqui hoje."}';end if;
    if not exists(select from farm.guestbook where host_id=v and day_key=day_no and event='caught') then
     insert into farm.guestbook(host_id,visitor_id,event,crop,stamp,day_key) values(v,u,'caught',t->>'cropId',ms,day_no);
     delete from farm.door where player=u;
     update farm.neighbors set outing=null,through_ms=null where player=u;
     return '{"error":"Giovanni impediu o roubo e expulsou você até amanhã.","revoked":true}';
    end if;
    prize:='product:'||(t->>'cropId')||case when (t->>'watered')::boolean then ':watered' else '' end;
    own:=farm.work(own,ms,c);
    if coalesce((own->'inventory'->>prize)::int,0)>=9999 then return '{"error":"Sem espaço na mochila."}';end if;
    own:=farm.bump(own,'inventory',prize,1);
    update farm.player_state set state=own,updated_at=now() where user_id=u;
    stolen:=true;
   elsif p_event='water' then
    if (t->>'watered')::boolean or farm.spoiled(t,ms) or exists(select from jsonb_array_elements(host->'tasks') q where q->>'target'=t->>'id' and q->>'action'='water') then return '{"error":"Esta planta não precisa de rega ou já está na fila."}';end if;
    t:=t||'{"watered":true}';
   else
    if not farm.spoiled(t,ms) then return '{"error":"Esta planta já está saudável."}';end if;
    if coalesce((own->'inventory'->>'medicine')::int,0)<1 then return '{"error":"Você não tem remédio na mochila."}';end if;
    own:=farm.bump(own,'inventory','medicine',-1);
    update farm.player_state set state=own,updated_at=now() where user_id=u;
    t:=(t-'delay')||jsonb_build_object('readyAt',ms);
   end if;
   insert into farm.guestbook(host_id,visitor_id,event,crop,stamp,day_key) values(v,u,p_event,t->>'cropId',ms,day_no);
   if stolen then t:=(t-'readyAt'-'plantedAt'-'cropId'-'delay'-'tended')||'{"state":"virgin","watered":false}';end if;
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
 return jsonb_build_object('history',case when exists(select from farm.guestbook where host_id=u and entry>m.last_read and stamp>ms-2592000000) then farm.journal(u,ms) else '[]'::jsonb end,
 'lastRead',m.last_read,'guarded',guarded,'hearts',m.hearts,'code',m.code,'people',audience,'guests',m.guests,'invite',m.invite,'shared',own->'shared','serverTime',ms,
 'requests',(select count(*) from farm.bonds where (a=u or b=u) and sender<>u and not accepted));
 end if;
 return jsonb_build_object('relation',case when link.accepted then 'friend' when link.sender=u then 'sent' when link.sender=v then 'received' else 'new' end,
 'canSteal',(pass or coalesce(link.accepted,false)) and not exists(select from farm.guestbook where host_id=v and visitor_id=u and day_key=day_no and event in ('caught','steal')),
 'outing',pass,'people',audience,'canHelp',coalesce(link.accepted,false),'guests',n.guests,'serverTime',ms,'position',pos,'medicine',coalesce((own->'inventory'->>'medicine')::int,0),
 'version',concat_ws('/',host->>'revision',coalesce(host->>'shared','0'),coalesce(host->>'workTime','0')),'farm',case when p_event='visit' and p_data->>'version'=concat_ws('/',host->>'revision',coalesce(host->>'shared','0'),coalesce(host->>'workTime','0')) then null else farm.profile(host,n.code)||jsonb_build_object('tiles',host->'tiles','objects',host->'objects','house',host->'house','size',host->'size','rain',host->'rain','revision',host->'revision','shared',host->'shared','workTime',host->'workTime','staff',(select coalesce(jsonb_object_agg(key,jsonb_build_object('id',value->'id','active',true,'point',value->'point')),'{}') from jsonb_each(host->'crew') where (value->>'active')::boolean)) end);
end $$;
revoke all on function public.farm_square(text,text,jsonb) from public,anon;
grant execute on function public.farm_square(text,text,jsonb) to authenticated;
revoke all on all functions in schema farm from public,anon,authenticated;
