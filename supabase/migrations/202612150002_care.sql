create or replace function farm.apply(s jsonb,p jsonb,ms bigint,c jsonb) returns jsonb language plpgsql set search_path='' as $$
declare op text:=p->>'type';a text:=p->>'action';k text:=p->>'id';o jsonb;idx int;kind text;tr int;pen boolean; tier int; saved jsonb;atidx int; x int; y int; w int;h int;item jsonb;next_s jsonb;
 coins bigint:=(s->>'coins')::bigint;gems bigint:=(s->>'crystals')::bigint;luck bigint;f int;stock int;age bigint;birth bigint;m int;female int;n int;cap int;
begin
 select value,ordinality-1 into o,idx from jsonb_array_elements(s->'objects') with ordinality where value->>'id'=k;
 tier:=coalesce((o->>'tier')::int,0);
 if op='complete' and s->'tasks'->0->>'action'='produce' then
 select value into item from jsonb_array_elements(s->'objects') where value->>'id'=s->'tasks'->0->>'target';
 perform farm.require(item->>'itemId'='apiary' or ((coalesce((item->>'male')::int,0)+coalesce((item->>'female')::int,0))>0 and ms<(item->>'fed')::bigint+259200000));
 end if;
 if op='store' then
 perform farm.require(coalesce((o->>'male')::int,0)+coalesce((o->>'female')::int,0)=0);
 return jsonb_set(farm.apply_base(s,p,ms,c),'{stored}',(s->'stored')||o);
 end if;
 if op='place' then
 if o is null then
 select value,ordinality-1 into saved,atidx from jsonb_array_elements(s->'stored') with ordinality where value->>'itemId'=p->>'itemId' order by ordinality limit 1;
 if saved is not null then tier:=coalesce((saved->>'tier')::int,0);s:=jsonb_set(s,'{stored}',(s->'stored')-atidx);end if;
 end if;
 item:=c->'catalog'->(p->>'itemId');
 perform farm.require(item is not null and not exists(select from jsonb_array_elements(s->'tiles') where value->>'id'=k));
 w:=(item->>(case p->>'rotation' when '0' then 'width' else 'height' end))::int+tier;
 h:=(item->>(case p->>'rotation' when '0' then 'height' else 'width' end))::int+tier;
 perform farm.require(farm.clear_area(case when o is null then s else jsonb_set(s,'{objects}',(s->'objects')-idx) end,c,(p->>'x')::int,(p->>'y')::int,w,h));
 next_s:=farm.apply_base(s,p,ms,c);
 o:=coalesce(o,saved);if o is not null then next_s:=jsonb_set(next_s,'{objects,-1}',o||(next_s->'objects'->-1));end if;
 return next_s;
 end if;
 if op not in ('manage','expand') then return farm.apply_base(s,p,ms,c);end if;
 s:=farm.apply_base(s,jsonb_build_object('type','tutorial','step',0),ms,c);
 if op='expand' then
 n:=(s->>'expansion')::int;
 perform farm.require(n<3 and (s->>'level')::int>=30*(n+1));
 return s||jsonb_build_object('size',(s->>'size')::int+500,'expansion',n+1);
 end if;
 perform farm.require(length(k) between 1 and 64);
 if a='dig' then
 x:=(p->>'x')::int;y:=(p->>'y')::int;
 perform farm.require(o is null and jsonb_array_length(s->'tiles')<2000 and not exists(select from jsonb_array_elements(s->'tiles') where value->>'id'=k) and farm.clear_area(s,c,x,y,1,1));
 return jsonb_set(s,'{tiles}',(s->'tiles')||jsonb_build_object('x',x,'y',y,'id',k,'state','virgin','watered',false));
 elsif a in ('movePlot','turnPlot') then
 select value,ordinality-1 into o,idx from jsonb_array_elements(s->'tiles') with ordinality where value->>'id'=k;
 perform farm.require(idx is not null and not exists(select from jsonb_array_elements(s->'tasks') where value->>'target'=k));
 if a='turnPlot' then
 o:=o||jsonb_build_object('rotation',1-coalesce((o->>'rotation')::int,0));
 else
 x:=(p->>'x')::int;y:=(p->>'y')::int;
 perform farm.require(x is not null and y is not null and ((o->>'x')::int=x and (o->>'y')::int=y or farm.clear_area(s,c,x,y,1,1)));
 o:=o||jsonb_build_object('x',x,'y',y);
 end if;
 return jsonb_set(s,array['tiles',idx::text],o);
 elsif a='remove' then
 select ordinality-1 into idx from jsonb_array_elements(s->'tiles') with ordinality where value->>'id'=k and value->>'state'<>'planted';
 perform farm.require(idx is not null and not exists(select from jsonb_array_elements(s->'tasks') where value->>'target'=k));
 return jsonb_set(s,'{tiles}',(s->'tiles')-idx);
 elsif a='house' then
 n:=(s->>'house')::int;
 perform farm.require(n<3 and (s->>'level')::int>=5+n*10 and farm.clear_area(s||'{"house":-8}',c,0,0,9+n,9+n));
 coins:=coins-500*(n+1)*(n+1);perform farm.require(coins>=0);
 return s||jsonb_build_object('coins',coins,'house',n+1);
 elsif a='rain' then
 perform farm.require(ms-(s->>'weather')::bigint>=1800000);
 return s||jsonb_build_object('weather',ms,'rain',ms+120000,'tiles',farm.boost(s->'tiles',ms),'objects',farm.boost(s->'objects',ms));
 end if;
 perform farm.require(o is not null);
 kind:=o->>'itemId';pen:=kind in ('coop','pen','barn-production','duck','rabbit','goat');
 tr:=array_position(array['apple','peach','pear','cherry','star','moon'],kind);
 if a in ('upgrade','premium') then
 perform farm.require((pen or tr is not null) and tier<3);
 n:=(c->'catalog'->kind->>'width')::int+tier+1;
 perform farm.require(farm.clear_area(jsonb_set(s,'{objects}',(s->'objects')-idx),c,(o->>'x')::int,(o->>'y')::int,n,n));
 if a='premium' then gems:=gems-5;else coins:=coins-500*(tier+1)*(tier+1);end if;
 o:=o||jsonb_build_object('tier',tier+1);
 elsif a='shake' then
 perform farm.require(tr is not null and coalesce((o->>'due')::bigint,0)<=ms);
 coins:=coins+(array[2,5,10,20,45,100])[tr]*(3+tier);
 o:=o||jsonb_build_object('due',ms+3600000);
 elsif a in ('fish','breed') then
 perform farm.require(kind='lake');
 stock:=coalesce((o->>'stock')::int,5);
 if (o->>'due')::bigint between 1 and ms then stock:=stock+10;o:=o||jsonb_build_object('stock',stock,'due',0);end if;
 if a='breed' then
 perform farm.require(coalesce((o->>'due')::bigint,0)=0);coins:=coins-25;o:=o||jsonb_build_object('due',ms+600000);
 else
 perform farm.require(stock>0);
 luck:=((s->>'luck')::bigint*48271)%2147483647;
 n:=luck%10000;f:=case when n<7000 then 0 when n<9000 then 1 when n<9650 then 2 when n<9900 then 3 when n<9990 then 4 else 5 end;
 coins:=coins+(array[5,14,35,80,225,750])[f+1];
 s:=farm.bump(s,'fish',f::text,1)||jsonb_build_object('luck',luck);
 o:=o||jsonb_build_object('stock',stock-1);
 end if;
 else
 perform farm.require(pen and a in ('care','male','female','feed'));
 m:=coalesce((o->>'male')::int,0);female:=coalesce((o->>'female')::int,0);
 age:=coalesce((o->>'fed')::bigint,0);birth:=coalesce((o->>'birth')::bigint,0);cap:=5+5*tier;
 if age>0 and ms>=age+259200000 then m:=0;female:=0;birth:=0;age:=0;end if;
 if birth>0 and ms>=birth then if m+female<cap then female:=female+1;end if;birth:=0;end if;
 if a in ('male','female') then
 perform farm.require(m+female<cap);coins:=coins-40;
 if a='male' then m:=m+1;else female:=female+1;end if;
 if age=0 then age:=ms;end if;
 elsif a='feed' then perform farm.require(m+female>0);s:=farm.bump(s,'inventory','feed',-1);age:=ms;
 end if;
 if m>0 and female>0 and birth=0 and m+female<cap then birth:=ms+21600000;end if;
 o:=o||jsonb_build_object('male',m,'female',female,'birth',birth,'fed',age);
 end if;
 perform farm.require(coins>=0 and gems>=0);
 return jsonb_set(s,array['objects',idx::text],o)||jsonb_build_object('coins',coins,'crystals',gems);
end $$;
revoke all on all functions in schema farm from public,anon,authenticated;

