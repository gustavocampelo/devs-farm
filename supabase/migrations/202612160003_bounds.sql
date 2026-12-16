-- Read the same tier sizes from content on every expansion.
do $$
declare
  sizes jsonb:='[{"level":30,"price":0,"size":50},{"level":60,"price":0,"size":80},{"level":90,"price":0,"size":120}]';
  body text:=pg_get_functiondef('farm.apply_field(jsonb,jsonb,bigint,jsonb)'::regprocedure);
  data jsonb:=jsonb_set(farm.content(),'{expansions}',sizes);
  player record; edge int; s jsonb; next_pos jsonb;
begin
  if strpos(body,'(s->>''size'')::int+500')=0 then raise exception 'Unexpected field rules'; end if;
  execute replace(body,'(s->>''size'')::int+500','(c->''expansions''->n->>''size'')::int');
  execute format('create or replace function farm.content() returns jsonb language sql immutable set search_path='''' as %L',
    format('select %L::jsonb',data::text));

  -- Stop the transaction if a smaller fence would strand any crops or buildings.
  for player in select user_id,state from farm.player_state where (state->>'expansion')::int>0 for update loop
    s:=player.state;
    edge:=(sizes->((s->>'expansion')::int-1)->>'size')::int;
    if edge is null or exists(
      select from jsonb_array_elements(s->'tiles') t where greatest((t->>'x')::int,(t->>'y')::int)>=edge
    ) or exists(
      select from jsonb_array_elements(s->'objects') o
      where greatest((o->>'x')::int,(o->>'y')::int)+coalesce((o->>'tier')::int,0)
        +greatest((data->'catalog'->(o->>'itemId')->>'width')::int,(data->'catalog'->(o->>'itemId')->>'height')::int)>edge
    ) then raise exception 'Layout review required'; end if;
    s:=jsonb_set(s,'{size}',to_jsonb(edge));
    if greatest((s->'position'->>'x')::int,(s->'position'->>'y')::int)>=edge then
      select jsonb_build_object('x',x,'y',y) into next_pos
        from generate_series(0,edge-1) x cross join generate_series(0,edge-1) y
        where farm.clear_area(s,data,x,y,1,1) order by abs(x-7)+abs(y-10) limit 1;
      if next_pos is null then raise exception 'No safe spawn'; end if;
      s:=jsonb_set(s,'{position}',next_pos);
    end if;
    update farm.player_state set state=s where user_id=player.user_id;
  end loop;
end $$;
