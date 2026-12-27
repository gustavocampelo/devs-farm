import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
export async function visits(db, live = false) {
  const ids = [randomUUID(), randomUUID(), randomUUID()],
    device = randomUUID();
  const sql = async (q, args = []) => (await db.query(q, args)).rows[0]?.val;
  const use = async (i) => {
    await db.query('reset role');
    await db.query(
      "select set_config($1,$2,true),set_config('request.jwt.claims',$3,true)",
      [
        live ? 'request.jwt.claim.sub' : 'test.uid',
        ids[i],
        JSON.stringify({ sub: ids[i], role: 'authenticated' }),
      ],
    );
    await db.query('set local role authenticated');
  };
  await db.query('reset role');
  const now = Number(await sql('select farm.millis() val'));
  const crop = {
    id: 'bed',
    state: 'planted',
    cropId: 'radish',
    watered: true,
    x: 8,
    y: 11,
    readyAt: now - 1000,
    plantedAt: now - 500000,
  };
  const call = (action, code = '', data = {}) =>
    sql('select public.farm_square($1,$2,$3) val', [
      action,
      code,
      JSON.stringify({ device, epoch: 1, ...data }),
    ]);
  const boot = () => sql('select public.bootstrap($1,0) val', [device]);
  for (const uid of ids)
    await db.query('insert into auth.users(id) values($1)', [uid]);
  if (!live) {
    await db.query(
      'alter table auth.identities add column if not exists identity_data jsonb',
    );
    await db.query(
      "insert into auth.identities(user_id,provider,provider_id,identity_data) values($1::uuid,'google',$1::uuid::text,$2)",
      [ids[0], JSON.stringify({ full_name: 'Rosa da Serra' })],
    );
  }
  for (let i = 0; i < 3; i++) {
    await use(i);
    const world = await boot();
    if (!live && !i) assert.equal(world.state.name, 'Rosa da Serra');
  }
  await db.query('reset role');
  await db.query(
    'update farm.player_state set state=state||$1::jsonb where user_id=$2',
    [JSON.stringify({ tutorial: 10, tiles: [crop] }), ids[0]],
  );
  await use(0);
  const host = (await call('list')).code;
  assert.equal(
    (await call('memory', '', { person: 'giovanni', action: 'hug' })).hearts,
    3,
  );
  assert.equal((await call('home')).hearts.giovanni, 3);
  await use(1);
  assert((await call('visit', host)).revoked);
  if (!live) assert.equal((await call('find', host)).name, 'Rosa');
  const tour = async (i) => {
    await use(i);
    if (live) {
      await db.query('reset role');
      await db.query(
        'update farm.neighbors set outing=$1,through_ms=farm.millis()+60000 where player=$2',
        [ids[0], ids[i]],
      );
      await use(i);
    } else assert.equal((await call('random')).code, host);
    const view = await call('visit', host);
    assert(view.outing && view.canSteal && !view.canHelp);
    assert((await call('water', host, crop)).error);
  };
  await tour(1);
  assert((await call('send', host)).ok);
  assert((await call('steal', host, { ...crop, readyAt: 1 })).error);
  assert((await call('steal', host, crop)).revoked);
  assert((await call('visit', host)).revoked);
  await tour(2);
  const theft = await call('steal', host, crop);
  assert.equal(theft.farm.tiles[0].state, 'virgin');
  assert((await call('steal', host, crop)).error);
  assert.equal((await boot()).state.inventory['product:radish:watered'], 1);
  await use(0);
  const visit = await call('home');
  assert(visit.guarded);
  assert.deepEqual(
    visit.history.map((x) => x.event),
    ['steal', 'visit', 'caught', 'visit'],
  );
  await call('read', '', { last: visit.history[0].id });
  assert.deepEqual((await call('home')).history, []);
  assert.equal((await call('list')).history.length, 4);
  await call('privacy', '', { open: false });
  await use(2);
  assert((await call('visit', host)).revoked);
  await db.query('reset role');
  await db.query(
    'update farm.guestbook set day_key=day_key-1 where host_id=$1',
    [ids[0]],
  );
  await use(0);
  assert.equal((await call('home')).guarded, false);
  await db.query('reset role');
  console.log(
    'Livro de visitas, identidade, passe, carinho, colheita e guarda OK',
  );
}
