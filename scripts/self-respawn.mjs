import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export async function selfRespawn(db, live = false) {
  const owner = randomUUID(),
    device = randomUUID();
  const sql = async (q, args = []) => (await db.query(q, args)).rows[0].v;
  await db.query('reset role');
  await db.query('insert into auth.users(id) values($1)', [owner]);
  const at = Number(await sql('select farm.millis() v'));
  const use = async () => {
    await db.query(
      "select set_config($1,$2,true),set_config('request.jwt.claims',$3,true)",
      [
        live ? 'request.jwt.claim.sub' : 'test.uid',
        owner,
        JSON.stringify({ sub: owner, role: 'authenticated' }),
      ],
    );
    await db.query('set local role authenticated');
  };
  await use();
  const { state, epoch } = await sql('select public.bootstrap($1,0) v', [
    device,
  ]);
  const tile = {
    id: 'plot1',
    state: 'planted',
    cropId: 'radish',
    readyAt: at + 60000,
    plantedAt: at - 20000,
    watered: true,
    x: 10,
    y: 11,
    rotation: 1,
  };
  const job = {
    id: 'job',
    level: 1,
    since: at - 5000,
    next: at + 65000,
    active: true,
    bond: 2,
    point: { x: 10, y: 11 },
    seed: '',
  };
  const task = {
    id: 'stuck',
    action: 'water',
    target: tile.id,
    startedAt: at - 5000,
    status: 'executing',
    reserved: true,
    cost: 1,
    dependencies: [],
  };
  const update = {
    tiles: [
      tile,
      { id: 'plot2', x: 11, y: 11, state: 'plowed', watered: false },
    ],
    crew: { grow: job },
    tasks: [task],
    position: { x: 10, y: 10 },
    paused: true,
  };
  await db.query('reset role');
  await db.query(
    'update farm.player_state set state=state||$1::jsonb where user_id=$2',
    [JSON.stringify(update), owner],
  );
  assert.equal(
    await sql(
      "select has_function_privilege('authenticated','farm.respawn(jsonb,boolean,bigint)','execute') v",
    ),
    false,
  );
  await use();
  const cmd = {
    id: randomUUID(),
    revision: state.revision,
    sequence: state.sequence + 1,
    protocolVersion: 1,
    contentVersion: 2,
    at,
    epoch,
    deviceId: device,
    adminRevision: state.adminRevision,
    payload: { type: 'unstick' },
  };
  const send = async (c = cmd) =>
    sql('select public.sync_commands($1,$2,$3) v', [
      device,
      epoch,
      JSON.stringify([c]),
    ]);
  for (const params of [{ clearBeds: true }, { player: randomUUID() }]) {
    const invalid = await send({
      ...cmd,
      payload: { ...cmd.payload, ...params },
    });
    assert.equal(invalid.rejected.length, 1);
    assert.equal(invalid.state.tasks.length, 1);
  }
  const result = await send();
  assert.deepEqual(result.accepted, [cmd.id]);
  const s = result.state;
  assert.equal(s.ownRespawn, s.respawnRevision);
  assert.equal(s.revision, state.revision + 1);
  assert.equal(s.sequence, state.sequence + 1);
  assert.equal(s.adminRevision, state.adminRevision);
  assert.deepEqual(s.tasks, []);
  assert.equal(s.paused, false);
  assert.deepEqual(s.position, { x: 7, y: 8 });
  for (const [i, t] of update.tiles.entries())
    for (const k in t) assert.deepEqual(s.tiles[i][k], t[k]);
  for (const k of ['level', 'xp', 'coins', 'crystals', 'inventory', 'energy'])
    assert.deepEqual(s[k], state[k]);
  assert.equal(s.crew.grow.bond, 2);
  assert.equal(s.crew.grow.active, true);
  assert(!s.crew.grow.point);
  assert.deepEqual((await send()).state, s);
  await db.query('reset role');
  console.log(
    'Respawn pessoal, isolamento da conta, preservação e repetição OK',
  );
}
