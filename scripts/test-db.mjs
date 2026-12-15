import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const db = new PGlite();
const user = crypto.randomUUID(),
  device = crypto.randomUUID();
try {
  await db.exec(
    `create role anon; create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values('${user}');create function auth.uid() returns uuid language sql as $$ select '${user}'::uuid $$;`,
  );
  for (const file of readdirSync('supabase/migrations').sort())
    await db.exec(readFileSync('supabase/migrations/' + file, 'utf8'));
  const sql = async (query, values = []) =>
    (await db.query('select ' + query + ' as result', values)).rows[0].result;
  const start = await sql('bootstrap($1,0)', [device]);
  assert.equal(start.state.coins, 250);
  let state = start.state;
  await db.exec('set role authenticated');
  const sync = (cmd) =>
    sql('sync_commands($1,1,$2)', [device, JSON.stringify([cmd])]);
  async function send(payload, valid = true) {
    const cmd = {
      payload,
      id: crypto.randomUUID(),
      at: state.lastClock,
      deviceId: device,
      epoch: 1,
      sequence: state.sequence + 1,
      revision: state.revision,
      adminRevision: 0,
      contentVersion: 2,
      protocolVersion: 1,
    };
    const result = await sync(cmd);
    assert.equal(
      result.accepted.length,
      valid ? 1 : 0,
      JSON.stringify(payload),
    );
    if (valid) assert.deepEqual((await sync(cmd)).state, result.state);
    state = result.state;
  }
  await send({ type: 'buy', id: 'seed:radish', quantity: 2 });
  assert.equal(state.coins, 240);
  await send({ type: 'buy', id: 'pet-0', quantity: 1 }, false);
  await send({ type: 'sell', id: 'product:radish', quantity: 1 }, false);
  await send({ type: 'claim', id: 'quest-0' }, false);
  await assert.rejects(db.query('select * from farm.player_state'));
  await db.exec(
    "reset role; update farm.player_state set state=state||jsonb_build_object('lastClock',(state->>'lastClock')::bigint-500000,'energyUpdatedAt',(state->>'energyUpdatedAt')::bigint-500000)",
  );
  state.lastClock -= 500000;
  for (const action of ['plow', 'plant', 'water', 'harvest']) {
    const id = crypto.randomUUID();
    if (action === 'harvest') state.lastClock += 300000;
    await send({
      type: 'enqueue',
      action,
      id,
      target: 'tile-0',
      cropId: action === 'plant' ? 'radish' : undefined,
    });
    await send({ type: 'begin', id, position: { x: 7, y: 8 } });
    await send({ type: 'complete', id }, false);
    state.lastClock += 3000;
    await send({ type: 'complete', id });
  }
  assert.equal(state.xp, 8);
  await send({ type: 'sell', id: 'product:radish:watered', quantity: 1 });
  assert.equal(state.coins, 249);
  await sql('bootstrap($1,0)', [crypto.randomUUID()]);
  assert.equal((await sync({})).conflict, true);
  console.log('Postgres OK', state.revision);
} catch (e) {
  console.error(e.message, e.where, e.position);
  process.exitCode = 1;
} finally {
  await db.close();
}
