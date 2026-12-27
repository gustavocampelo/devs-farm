-- A player's recovery is a regular authenticated command, scoped to the
-- locked save in sync_commands. No target, crop policy or client state input.
alter function farm.apply(jsonb,jsonb,bigint,jsonb) rename to apply_before_self_respawn;
create function farm.apply(s jsonb,p jsonb,ms bigint,c jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare restored jsonb; tick bigint;
begin
 if p->>'type'='unstick' then
   perform farm.require(p='{"type":"unstick"}'::jsonb);
   tick:=greatest(farm.millis(),(s->>'lastClock')::bigint);
   restored:=farm.respawn(s,false,tick);
   -- farm.respawn advances the revision. Keep the admin counter unchanged.
   return restored||jsonb_build_object('adminRevision',s->'adminRevision',
     'sequence',(s->>'sequence')::bigint+1,'lastClock',tick,
     'ownRespawn',restored->'revision');
 end if;
 return farm.apply_before_self_respawn(s,p,ms,c);
end $$;
revoke all on function farm.apply(jsonb,jsonb,bigint,jsonb),
 farm.apply_before_self_respawn(jsonb,jsonb,bigint,jsonb),
 farm.respawn(jsonb,boolean,bigint) from public,anon,authenticated;
