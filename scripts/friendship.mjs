import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
export async function friendship(db, live = false) {
  const id = randomUUID(),
    device = randomUUID();
  const sql = async (q, params = []) =>
    (await db.query(q, params)).rows[0]?.val;
  const asPlayer = async () => {
    await db.query('reset role');
    await db.query(
      "select set_config($1,$2,true),set_config('request.jwt.claims',$3,true)",
      [
        live ? 'request.jwt.claim.sub' : 'test.uid',
        id,
        JSON.stringify({ sub: id, role: 'authenticated' }),
      ],
    );
    await db.query('set local role authenticated');
  };
  const call = (event, person, stage, extra = {}) =>
    sql("select public.farm_square($1,'',$2) val", [
      event,
      JSON.stringify({ device, epoch: 1, person, stage, ...extra }),
    ]);
  await db.query('reset role');
  await db.query('insert into auth.users(id) values($1)', [id]);
  await asPlayer();
  await sql('select public.bootstrap($1,0) val', [device]);
  assert((await call('parcel', 'giovanni', 1)).error);
  await db.query('reset role');
  const time = Number(await sql('select farm.millis() val'));
  const crew = {
    grow: {
      id: randomUUID(),
      active: true,
      level: 1,
      since: time,
      next: time + 300000,
      seed: '',
    },
  };
  const guests = {
    7: { until: time + 600000 },
    9: { until: time + 600000 },
    12: { until: time - 1 },
  };
  const hearts = {
    giovanni: 4,
    grow: 100,
    fish: 100,
    'npc-7': 100,
    'npc-9': 20,
    'npc-12': 20,
  };
  await db.query(
    'update farm.neighbors set hearts=$2,guests=$3 where player=$1',
    [id, JSON.stringify(hearts), JSON.stringify(guests)],
  );
  await db.query(
    'update farm.player_state set state=state||$2::jsonb where user_id=$1',
    [
      id,
      JSON.stringify({
        energy: 15,
        energyUpdatedAt: time,
        inventory: { medicine: 9999 },
        crew,
        labor: {},
      }),
    ],
  );
  await asPlayer();
  assert.equal(
    (await call('memory', 'giovanni', 0, { action: 'hug' })).hearts,
    7,
  );
  assert((await call('parcel', 'giovanni', 1)).error.includes('espaço'));
  assert((await call('parcel', 'giovanni', 2)).error);
  assert((await call('parcel', 'fish', 1)).error);
  assert((await call('parcel', 'npc-12', 1)).error);
  assert((await call('parcel', 'npc-7', 1, { epoch: 2 })).error);
  assert((await call('tea', 'giovanni')).error);
  await db.query('reset role');
  await db.query(
    "update farm.player_state set state=jsonb_set(state,'{inventory,medicine}','0') where user_id=$1",
    [id],
  );
  await asPlayer();
  assert.deepEqual(
    await call('parcel', 'giovanni', 1, { item: 'coins', amount: 9999 }),
    { stage: 1, item: 'medicine', amount: 1 },
  );
  assert((await call('parcel', 'giovanni', 1)).error);
  assert.equal((await call('tea', 'giovanni')).energy, 5);
  assert((await call('tea', 'giovanni')).error);
  for (const stage of [1, 2, 3, 4]) {
    assert.equal((await call('parcel', 'grow', stage)).stage, stage);
    assert.equal((await call('parcel', 'npc-7', stage)).stage, stage);
  }
  assert((await call('parcel', 'grow', 5)).error);
  assert((await call('tea', 'grow')).error);
  assert.equal((await call('tea', 'npc-7')).energy, 20);
  assert.equal((await call('parcel', 'npc-9', 1)).stage, 1);
  assert((await call('tea', 'npc-9')).error);
  const p = await call('home');
  assert.equal(p.parcels.grow, 4);
  assert(p.tea && p.patrol);
  assert.equal((await call('list')).parcels.giovanni, 1);
  await db.query('reset role');
  const state = await sql(
    'select state val from farm.player_state where user_id=$1',
    [id],
  );
  assert.equal(state.energy, 40);
  assert.equal(state.inventory.medicine, 7);
  assert.equal(state.crew.grow.bond, 4);
  const tick = state.crew.grow.next;
  assert(tick >= time + 239990 && tick < time + 250000);
  const next = await sql(
    "select farm.work(state,$2,farm.content())#>>'{crew,grow,next}' val from farm.player_state where user_id=$1",
    [id, tick],
  );
  assert.equal(Number(next) - tick, 240000);
  for (const role of ['grow', 'fish', 'keep', 'feed']) {
    for (const level of [1, 2])
      assert(
        await sql(
          'select farm.friend_clock($1,$2,\'{"bond":4}\')*5=farm.job_clock($1,$2)*4 val',
          [role, level],
        ),
      );
  }
  await db.query(
    'update farm.neighbors set patrol_day=patrol_day-1 where player=$1',
    [id],
  );
  await db.query(
    "update farm.player_state set state=state||jsonb_build_object('energy',(state->>'energyMax')::int-1,'energyUpdatedAt',farm.millis()-19000) where user_id=$1",
    [id],
  );
  await asPlayer();
  assert((await call('tea', 'giovanni')).error.includes('cheia'));
  assert.equal((await call('home')).patrol, false);
  await db.query('reset role');
  await db.query(
    "update farm.player_state set state=state||jsonb_build_object('energy',(state->>'energyMax')::int-3,'energyUpdatedAt',farm.millis()-19000) where user_id=$1",
    [id],
  );
  await asPlayer();
  assert.equal((await call('tea', 'giovanni')).energy, 2);
  await db.query('reset role');
  console.log('Amizades, presentes, turnos e pausas diárias OK');
}
