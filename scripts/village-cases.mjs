import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
export async function cases(db, live = false) {
  const sql = async (q, args = []) => (await db.query(q, args)).rows[0]?.r;
  const a = randomUUID(),
    b = randomUUID(),
    d = randomUUID();
  const use = async (id) => {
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
  const now = Number(await sql('select farm.millis() r'));
  await db.query('insert into auth.users(id) values ($1),($2)', [a, b]);
  const square = (event, code = '', params = {}) =>
    sql('select public.farm_square($1,$2,$3::jsonb) r', [
      event,
      code,
      JSON.stringify({ device: d, epoch: 1, ...params }),
    ]);
  const boot = () => sql('select public.bootstrap($1,0) r', [d]);
  const seed = async (id, patch) => {
    await db.query('reset role');
    await db.query(
      'update farm.player_state set state=state||$2::jsonb where user_id=$1',
      [id, JSON.stringify(patch)],
    );
    await use(id);
  };
  const send = async (p, prev, cmdId = randomUUID()) =>
    sql('select public.sync_commands($1,1,$2::jsonb) r', [
      d,
      JSON.stringify([
        {
          payload: p,
          sequence: prev.sequence + 1,
          revision: prev.revision,
          adminRevision: prev.adminRevision,
          epoch: 1,
          deviceId: d,
          protocolVersion: 1,
          contentVersion: 2,
          at: prev.lastClock,
          id: cmdId,
        },
      ]),
    ]);
  await use(a);
  let s = (await boot()).state;
  const A = (await square('list')).code;
  assert.equal(s.inventory.plot, 3);
  const id = randomUUID(),
    buy = { type: 'buy', id: 'plot', quantity: 1 };
  const first = await send(buy, s, id);
  s = (await send(buy, s, id)).state;
  assert.equal(s.coins, 248);
  assert.equal(first.state.inventory.plot, 4);
  assert.equal(
    (await send({ type: 'manage', action: 'dig', x: 0, y: 0, id: 'a' }, s))
      .state.inventory.plot,
    4,
  );
  s = (await send({ type: 'manage', action: 'dig', x: 10, y: 10, id: 'a' }, s))
    .state;
  assert.equal(s.inventory.plot, 3);
  const planted = {
    id: 'a',
    x: 10,
    y: 10,
    state: 'planted',
    cropId: 'radish',
    plantedAt: now - 400000000,
    readyAt: now - 355000000,
    watered: false,
  };
  const fresh = {
    ...planted,
    id: 'b',
    x: 11,
    plantedAt: now - 200,
    readyAt: now + 300000,
  };
  await seed(a, { tiles: [planted, fresh] });
  await use(b);
  let guest = (await boot()).state;
  const B = (await square('list')).code;
  guest = (await send({ type: 'buy', id: 'medicine', quantity: 2 }, guest))
    .state;
  assert.equal(guest.coins, 240);
  assert.equal((await square('visit', A)).revoked, true);
  assert(!(await square('find', A)).email);
  assert((await square('send', A)).ok);
  assert((await square('send', A)).error);
  await use(a);
  assert((await square('send', B)).error);
  assert((await square('accept', B)).ok);
  await use(b);
  const visit = await square('visit', A);
  assert.equal(visit.farm.tiles.length, 2);
  assert.equal(visit.farm.inventory, undefined);
  assert.equal(visit.canHelp, true);
  assert.equal(
    (await square('visit', A, { version: visit.version })).farm,
    null,
  );
  assert((await square('send', B)).error);
  assert((await square('heal', A, fresh)).error);
  assert((await square('water', A, fresh)).farm.tiles[1].watered);
  assert((await square('water', A, fresh)).error);
  assert.equal((await square('heal', A, planted)).medicine, 1);
  assert((await square('heal', A, planted)).error);
  assert.equal((await boot()).state.inventory.medicine, 1);
  await use(a);
  s = (await boot()).state;
  assert.equal(s.inventory.medicine, undefined);
  assert.equal(s.coins, 248);
  assert((await square('remove', B)).ok);
  await use(b);
  assert((await square('visit', A)).revoked);
  await square('send', A);
  await use(a);
  await square('accept', B);
  await square('block', B);
  await use(b);
  assert((await square('visit', A)).revoked);
  assert((await square('send', A)).error);
  await db.query('reset role');
  await db.query(
    'update farm.neighbors set elapsed=899999,heartbeat=farm.millis()-500 where player=$1',
    [a],
  );
  await use(a);
  const request = (await square('home')).invite;
  assert.equal(typeof request, 'number');
  assert.equal((await square('home')).invite, request);
  const stay = (await square('admit', '', { id: request })).guests[request];
  assert(
    stay.until - stay.start >= 300000 && stay.until - stay.start <= 1800000,
  );
  await db.query('reset role');
  await db.query(
    "update farm.neighbors set guests=jsonb_set(guests,array[$2,'until'],'1') where player=$1",
    [a, String(request)],
  );
  await use(a);
  assert.deepEqual((await square('home')).guests, {});
  assert((await square('invite', '', { id: request })).guests[request]);
  const objects = [
    { id: 'pond', itemId: 'lake', x: 13, y: 12, rotation: 0 },
    {
      id: 'pen',
      itemId: 'coop',
      x: 14,
      y: 8,
      rotation: 0,
      female: 1,
      fed: now - 86400001,
    },
  ];
  await seed(a, {
    objects,
    tiles: [
      planted,
      fresh,
      { id: 'c', x: 12, y: 10, state: 'virgin', watered: false },
    ],
    coins: 9000,
    crystals: 500,
    inventory: { feed: 2, 'seed:radish': 3, 'product:radish': 2 },
  });
  s = (await boot()).state;
  const job = async (id, action, extra = {}) => {
    const r = await send({ type: 'staff', id, action, ...extra }, s);
    assert.equal(r.rejected.length, 0, id + action);
    s = r.state;
  };
  for (const k of ['fish', 'feed', 'grow', 'keep']) await job(k, 'hire');
  assert(!s.tiles[0].tended);
  assert(s.tiles[1].tended);
  const cash = s.coins;
  await job('grow', 'upgrade', { currency: 'crystals' });
  assert.equal(s.crystals, 0);
  assert.equal(s.coins, cash);
  assert.equal(
    (
      await send(
        { type: 'staff', id: 'grow', action: 'upgrade', currency: 'coins' },
        s,
      )
    ).rejected.length,
    1,
  );
  await job('grow', 'configure', { seed: 'radish', active: true });
  await job('keep', 'configure', {
    recipe: 'radish',
    priority: 'cook',
    duties: ['cook', 'barn'],
    active: true,
  });
  await job('feed', 'upgrade', { currency: 'coins' });
  assert.equal(s.coins, cash - 2000);
  await db.query('reset role');
  assert.equal(
    await sql('select farm.spoiled($1::jsonb,$2::bigint) r', [
      JSON.stringify(planted),
      planted.readyAt + 345600000,
    ]),
    false,
  );
  assert.equal(
    await sql('select farm.spoiled($1::jsonb,$2::bigint) r', [
      JSON.stringify(planted),
      planted.readyAt + 345600001,
    ]),
    true,
  );
  for (const h of Object.values(s.crew)) {
    h.since -= 7500000;
    h.next -= 7500000;
  }
  s.tiles[1].readyAt -= 7500000;
  s.tiles[1].plantedAt -= 7500000;
  s.objects[1].fed -= 7500000;
  const settle = (state) =>
    sql('select farm.work($1::jsonb,$2,farm.content()) r', [
      JSON.stringify(state),
      now,
    ]);
  const after = await settle(s);
  assert.deepEqual(await settle(after), after);
  assert.equal(after.labor.fish, 5);
  assert.equal(after.inventory.feed, 1);
  assert.equal(after.objects[0].stock, 0);
  const paused = structuredClone(after);
  paused.crew.grow.active = false;
  const pausedAt = now + 345600123;
  const release = await sql('select farm.protect($1::jsonb,$2) r', [
    JSON.stringify(paused),
    pausedAt,
  ]);
  assert(!release.tiles[0].tended);
  assert.equal(release.tiles[0].delay, undefined);
  const empty = structuredClone(s);
  empty.objects = [];
  empty.inventory = {};
  empty.tiles = [s.tiles[2]];
  const blocked = await settle(empty);
  assert(
    !blocked.labor.fish &&
      !blocked.labor.cook &&
      !blocked.labor.feed &&
      !blocked.labor.plant,
  );
  assert.equal(blocked.crew.fish.status, 'Sem lago acessível');
  assert.equal(after.inventory['seed:radish'], 0);
  assert.equal(after.labor.harvest, 4);
  assert(after.inventory['meal:radish'] >= 1);
  assert.equal(after.tiles[0].readyAt, planted.readyAt);
  console.log('Vizinhança, canteiros, visitas, relógio e equipe OK');
}
