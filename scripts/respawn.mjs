import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export async function rescueCases(db, admin) {
  const owner = randomUUID(),
    device = randomUUID();
  const sql = async (q, args = []) => (await db.query(q, args)).rows[0].v;
  const use = async (id) => {
    await db.query('reset role');
    await db.query("select set_config('test.uid',$1,true)", [id]);
    await db.query('set local role authenticated');
  };
  const boot = () => sql('select public.bootstrap($1,0) v', [device]);
  const square = (event, code = '', args = {}) =>
    sql('select public.farm_square($1,$2,$3) v', [
      event,
      code,
      JSON.stringify({ device, epoch: 1, ...args }),
    ]);
  await db.query('reset role');
  await db.query(
    'insert into farm.owner_account(user_id,google_subject) values($1,$1::uuid::text)',
    [admin],
  );
  await db.query('insert into auth.users(id) values($1)', [owner]);
  await use(owner);
  const base = (await boot()).state;
  const code = (await square('list')).code;
  await db.query('savepoint denied');
  await assert.rejects(
    square('respawn', code, { confirmed: true, clearBeds: true }),
    { code: '42501' },
  );
  await db.query('rollback to savepoint denied');
  await db.query('reset role');
  const ms = Number(await sql('select farm.millis() v'));
  const tile = {
    id: 'patch',
    state: 'planted',
    cropId: 'radish',
    watered: false,
    x: 11,
    y: 12,
    readyAt: ms + 100000,
    plantedAt: ms - 1000,
    rotation: 1,
    tended: ms,
    delay: 1000,
  };
  const task = {
    action: 'water',
    status: 'executing',
    id: 'loop',
    target: 'patch',
    startedAt: ms - 150000,
    cost: 1,
    reserved: true,
    dependencies: [],
  };
  const shifted = {
    id: randomUUID(),
    since: ms - 5000,
    active: true,
    next: ms + 60000,
    level: 2,
    seed: 'radish',
    point: { x: 11, y: 12 },
    bond: 2,
  };
  const extra = {
    tiles: [
      tile,
      { id: 'soil', state: 'plowed', watered: false, x: 12, y: 12 },
    ],
    crew: { grow: shifted },
    labor: {},
    tasks: [
      task,
      { ...task, id: 'later', status: 'pending', dependencies: ['loop'] },
    ],
    paused: true,
    position: { x: 10, y: 12 },
  };
  await db.query(
    'update farm.player_state set state=state||$1::jsonb where user_id=$2',
    [JSON.stringify(extra), owner],
  );
  const stale = await sql(
    'select farm.apply(state||\'{"tiles":[]}\', $1, farm.millis(),farm.content()) v from farm.player_state where user_id=$2',
    [JSON.stringify({ type: 'cancel', id: 'loop' }), owner],
  );
  assert.deepEqual(stale.tasks, []);
  assert.equal(stale.energy, base.energy);
  await use(admin);
  await boot();
  const reset = (version, clearBeds, other = {}) =>
    square('respawn', code, { version, clearBeds, confirmed: true, ...other });
  assert((await reset('0/0/0', true)).error);
  const start = await square('visit', owner);
  assert.deepEqual(start.rescue, {
    tasks: 2,
    auto: true,
    plots: 2,
    planted: 1,
  });
  assert((await reset(start.version, true, { device: randomUUID() })).error);
  assert((await reset('not-current', true)).error);
  const first = await reset(start.version, false);
  assert.equal(first.respawn.tasks, 2);
  assert.equal(first.farm.tiles[0].cropId, 'radish');
  assert(!first.farm.staff.grow.point);
  assert((await reset(start.version, true)).error);
  const final = await reset(first.version, true);
  assert.equal(final.respawn.seeds, 1);
  assert.equal(final.respawn.pausedGrow, true);
  assert((await reset(first.version, true)).error);
  const log = await sql('select public.farm_admin_history($1) v', [owner]);
  assert.equal(log.length, 2);
  assert.equal(log[0].updated.respawn.cleared, true);
  await use(owner);
  const { state: s } = await boot();
  assert.equal(s.tasks.length, 0);
  assert.equal(s.paused, false);
  assert.equal(s.adminRevision, 2);
  assert.equal(s.respawnRevision, s.revision);
  assert.equal(s.crew.grow.bond, 2);
  assert.equal(s.crew.grow.active, false);
  assert.deepEqual(s.position, { x: 7, y: 8 });
  assert.equal(s.tiles[0].rotation, 1);
  assert(
    s.tiles.every(
      (t) =>
        t.state === 'virgin' &&
        !t.watered &&
        !t.cropId &&
        !t.tended &&
        !t.delay &&
        !t.readyAt &&
        !t.plantedAt,
    ),
  );
  assert.deepEqual(s.inventory, {
    ...base.inventory,
    'seed:radish': base.inventory['seed:radish'] + 1,
  });
  for (const k of ['coins', 'crystals', 'level', 'xp', 'energy', 'objects'])
    assert.deepEqual(s[k], base[k]);
  const sync = await sql('select public.sync_commands($1,1,$2) v', [
    device,
    JSON.stringify([
      {
        id: randomUUID(),
        adminRevision: 0,
        epoch: 1,
        deviceId: device,
        revision: 0,
        sequence: 1,
        protocolVersion: 1,
        contentVersion: 2,
        payload: { type: 'complete', id: 'loop' },
      },
    ]),
  ]);
  assert(sync.conflict);
  assert.deepEqual(sync.state.tasks, []);
  await db.query('reset role');
  console.log(
    'Respawn restrito, reembolso, confirmação, registro e bloqueio de fila antiga OK',
  );
}
