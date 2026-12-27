import { selfRespawn } from './self-respawn.mjs';
import { rescueCases } from './respawn.mjs';
import { friendship } from './friendship.mjs';
import { visits } from './visits.mjs';
import { christmas } from '../src/content/christmas.ts';
import { cases } from './village-cases.mjs';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const db = new PGlite();
const user = crypto.randomUUID(),
  device = crypto.randomUUID();
try {
  await db.exec(
    `create role anon; create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values('${user}');create function auth.uid() returns uuid language sql as $$ select coalesce(nullif(current_setting('test.uid',true),'')::uuid,'${user}'::uuid) $$;`,
  );
  await db.exec(readFileSync('scripts/test-auth.sql', 'utf8'));
  for (const file of readdirSync('supabase/migrations').sort()) {
    const migration = readFileSync('supabase/migrations/' + file, 'utf8');
    if (file.endsWith('_bounds.sql')) {
      await db.query(
        "insert into farm.player_state(user_id,device,state) values($1,$2,(farm.content()->'initial')||$3::jsonb)",
        [
          user,
          device,
          JSON.stringify({
            expansion: 1,
            size: 520,
            position: { x: 501, y: 501 },
            tiles: [{ x: 510, y: 14 }],
          }),
        ],
      );
      await assert.rejects(db.exec(migration), /Layout review required/);
      await db.exec(
        "update farm.player_state set state=jsonb_set(state,'{tiles,0,x}','14')",
      );
      await db.exec(migration);
      const { state } = (await db.query('select state from farm.player_state'))
        .rows[0];
      assert.equal(state.size, 50);
      assert.equal(state.tiles[0].x, 14);
      assert.ok(state.position.x < 50 && state.position.y < 50);
      await db.query('delete from farm.player_state where user_id=$1', [user]);
    } else if (file.endsWith('_barn.sql')) {
      const stable = {
        id: 'barn',
        itemId: 'decor-9-2',
        x: 16,
        y: 16,
        rotation: 1,
      };
      const field = {
        objects: [stable],
        tiles: [{ x: 11, y: 11 }],
        position: { x: 7, y: 10 },
        size: 20,
        house: 0,
      };
      await db.query(
        "insert into farm.player_state(user_id,device,state) values($1,$2,(farm.content()->'initial')||$3::jsonb)",
        [user, device, JSON.stringify(field)],
      );
      await db.exec(migration);
      await db.exec(migration);
      const { state, content } = (
        await db.query(
          'select state,farm.content() as content from farm.player_state',
        )
      ).rows[0];
      for (let i = 0; i < 5; i++) {
        const item = content.catalog['decor-9-' + i];
        assert.equal(item.width, 8);
        assert.equal(item.height, 8);
      }
      assert.deepEqual(state.tiles, field.tiles);
      assert.deepEqual(state.objects, [{ ...stable, x: 11, y: 12 }]);
      assert.deepEqual(state.position, field.position);
      await db.query('delete from farm.player_state where user_id=$1', [user]);
    } else await db.exec(migration);
  }
  await db.exec('begin');
  await selfRespawn(db);
  await rescueCases(db, user);
  await db.query('rollback');
  await db.query('begin');
  await visits(db);
  await friendship(db);
  await db.query('rollback');
  await db.query('begin');
  await cases(db);
  await db.exec('rollback');
  const sql = async (query, values = []) =>
    (await db.query('select ' + query + ' as result', values)).rows[0].result;
  const simulate = async (payload, extra = {}) =>
    sql(
      "farm.apply(farm.content()->'initial'||$1::jsonb,$2::jsonb,1000000,farm.content())",
      [JSON.stringify(extra), JSON.stringify(payload)],
    );
  for (const { id, price, width, height } of christmas) {
    const entry = await sql("farm.content()->'catalog'->$1::text", [id]);
    assert.equal(entry.width, width);
    assert.equal(entry.height, height);
    const purchase = await simulate(
      { type: 'buy', id, quantity: 1 },
      { coins: price },
    );
    assert.equal(purchase.coins, 0);
    assert.equal(purchase.inventory[id], 1);
    const placed = await simulate(
      { type: 'place', id: 'festive', itemId: id, x: 12, y: 12, rotation: 1 },
      purchase,
    );
    assert.equal(placed.objects.find((o) => o.id === 'festive').itemId, id);
    assert.equal(
      (await simulate({ type: 'store', id: 'festive' }, placed)).inventory[id],
      1,
    );
  }
  for (const [i, size] of [50, 80, 120].entries()) {
    const expanded = await simulate(
      { type: 'expand' },
      { level: 30 * (i + 1), expansion: i, size: [20, 50, 80][i] },
    );
    assert.equal(expanded.size, size);
    assert.equal(expanded.expansion, i + 1);
  }
  await assert.rejects(
    simulate({ type: 'expand' }, { level: 100, expansion: 3, size: 120 }),
  );
  const ride = { type: 'ride', mounted: true, colors: [1, 2, 3, 4] };
  await assert.rejects(simulate(ride));
  const followDog = { type: 'pet', id: 'pet-0', name: '' };
  await assert.rejects(simulate(followDog));
  const collection = { horse: 1, 'pet-0': 1, 'pet-1': 1 };
  const withDog = await simulate(followDog, {
    inventory: collection,
    pet: 'horse',
    riding: true,
  });
  assert.equal(withDog.riding, false);
  assert.equal(withDog.pet, 'pet-0');
  assert.deepEqual(withDog.inventory, collection);
  assert.equal(
    (await simulate(ride, { inventory: { horse: 1 } })).riding,
    true,
  );
  for (const itemId of ['donkey', 'aviary', 'cattle']) {
    assert.equal(
      (
        await simulate(
          { type: 'manage', id: 'pen', action: 'female' },
          { objects: [{ id: 'pen', itemId }] },
        )
      ).objects[0].female,
      1,
    );
  }
  const cook = await simulate(
    { type: 'cook', crop: 'radish' },
    {
      energy: 50,
      energyUpdatedAt: 1000000,
      inventory: { 'product:radish:watered': 1 },
    },
  );
  assert.equal(cook.energy, 62);
  assert.equal(cook.inventory['product:radish:watered'], 0);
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
  await send({ type: 'furnish', room: 'barn', layout: { stool: [0, 1, 3] } });
  await send(
    {
      type: 'furnish',
      room: 'house',
      layout: { bed: [1, 0, 0], chair: [1, 0, 2] },
    },
    false,
  );
  assert.equal(state.rooms.barn.stool[2], 3);
  await send({ type: 'rest' });
  await send({ type: 'rest' }, false);
  await send({ type: 'manage', action: 'dig', id: 'tile-0', x: 8, y: 8 });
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
  const put = async (itemId, x, y, id = itemId) =>
    send({ type: 'place', itemId, id, x, y, rotation: 0 });
  const act = async (id, action) => send({ type: 'manage', id, action });
  await put('lake', 12, 12);
  await act('lake', 'fish');
  assert.equal(state.objects[0].stock, 4);
  await send({ type: 'store', id: 'lake' });
  await put('lake', 13, 12, 'lagoon');
  assert.equal(state.objects[0].stock, 4);
  await act('lagoon', 'breed');
  await put('pen', 10, 3);
  await act('pen', 'male');
  await act('pen', 'female');
  await act('pen', 'feed');
  assert.ok(state.objects[1].birth > 0);
  await put('apple', 14, 6);
  await act('apple', 'shake');
  await send({ type: 'manage', id: 'apple', action: 'shake' }, false);
  await send({ type: 'manage', id: 'sky', action: 'rain' });
  await send({ type: 'manage', id: 'bad', action: 'dig', x: 15, y: 6 }, false);
  await send({ type: 'tutorial', step: 10 });
  await send({ type: 'manage', action: 'movePlot', id: 'tile-0', x: 9, y: 10 });
  await act('tile-0', 'turnPlot');
  assert.equal(state.tiles[0].rotation, 1);
  await db.exec(
    "reset role;update farm.player_state set state=state||jsonb_build_object('coins', (state->>'coins')::int+70); set role authenticated",
  );
  const furnish = (room, layout, valid = true) =>
    send({ type: 'furnish', room, layout }, valid);
  const pair = { 'furn-00:0': [1, 1, 0], 'furn-00:1': [2, 2, 1] };
  await furnish('barn', pair, false);
  await send({ type: 'buy', id: 'furn-00', quantity: 2 });
  await furnish('barn', pair);
  assert.equal(state.inventory['furn-00'], 0);
  await furnish('house', pair, false);
  await furnish('barn', { 'furn-99:0': [1, 1, 0] }, false);
  await furnish('barn', {});
  assert.equal(state.inventory['furn-00'], 2);
  await furnish('house', pair);
  await send({ type: 'buy', id: 'duck', quantity: 1 });
  await put('duck', 3, 13);
  await act('duck', 'female');
  await act('duck', 'feed');
  const phone = crypto.randomUUID();
  const mobile = await sql('bootstrap($1,0)', [phone]);
  assert.equal(mobile.state.tutorial, 10);
  assert.equal(mobile.state.coins, state.coins);
  assert.equal(mobile.state.objects.at(-1).female, 1);
  const sent = await sql('sync_commands($1,$2,$3)', [
    phone,
    mobile.epoch,
    JSON.stringify([
      {
        id: crypto.randomUUID(),
        deviceId: phone,
        epoch: mobile.epoch,
        sequence: state.sequence + 1,
        revision: state.revision,
        adminRevision: 0,
        protocolVersion: 1,
        contentVersion: 2,
        at: mobile.serverTime,
        payload: { type: 'buy', id: 'trail', quantity: 1 },
      },
    ]),
  ]);
  assert.equal(sent.state.coins, state.coins - 2);
  assert.equal((await sync({})).conflict, true);
  const pc = await sql('bootstrap($1,1)', [device]);
  assert.equal(pc.state.coins, sent.state.coins);
  assert.equal(pc.state.tutorial, 10);
  await db.exec('reset role');
  const balance = readFileSync('docs/ajustar-saldo.sql', 'utf8').split(
    'with pedido(',
  )[1];
  const adjust =
    'with pedido(' +
    balance
      .replace('00000000-0000-0000-0000-000000000000', user)
      .replace('-1::bigint', pc.state.revision + '::bigint');
  assert.equal((await db.query(adjust)).rows.length, 1);
  assert.equal((await db.query(adjust)).rows.length, 0);
  const after = await sql('bootstrap($1,0)', [device]);
  assert.equal(after.state.coins, 1000);
  assert.equal(after.state.crystals, 20);
  assert.equal(after.state.adminRevision, 1);
  const args = [user, after.state.revision, 145, 10, 2, 100];
  const save = () => sql('farm_admin_save($1,$2,$3,$4,$5,$6)', args);
  await db.exec(
    'reset role; insert into farm.owner_account(user_id,google_subject) select id,id::text from auth.users; set role authenticated',
  );
  assert.equal(
    await sql(
      "has_function_privilege('anon','public.farm_admin_save(uuid,bigint,bigint,bigint,int,int)','EXECUTE')",
    ),
    false,
  );
  await db.query("select set_config('test.uid',$1,false)", [
    crypto.randomUUID(),
  ]);
  assert.equal(await sql('farm_admin_allowed()'), false);
  const directory = () => sql('farm_admin_directory()');
  const history = () => sql('farm_admin_history($1)', [user]);
  for (const call of [directory, history, () => sql('farm_presence()'), save])
    await assert.rejects(call, { code: '42501' });
  await assert.rejects(sql('(select count(*) from farm.last_seen)'), {
    code: '42501',
  });
  await assert.rejects(sql("farm_admin_search('owner@example.invalid')"), {
    code: '42501',
  });
  await db.exec('reset test.uid');
  assert.equal(await sql('farm_admin_allowed()'), true);
  await db.exec('begin;reset role');
  const other = crypto.randomUUID();
  await db.query('insert into auth.users(id) values($1)', [other]);
  await db.query(
    "insert into farm.player_state(user_id,device,state) values($1,$2,farm.content()->'initial')",
    [other, device],
  );
  const active = (
    await db.query(
      "select device,state->>'deviceEpoch' as epoch from farm.player_state where user_id=$1",
      [user],
    )
  ).rows[0];
  await db.exec('set local role authenticated');
  const view = await sql("farm_square('visit',$1,$2)", [
    other,
    JSON.stringify(active),
  ]);
  assert.equal(view.canHelp, false);
  assert(view.farm && !view.farm.inventory);
  assert(
    (await sql("farm_square('water',$1,$2)", [other, JSON.stringify(active)]))
      .revoked,
  );
  await db.exec('rollback');

  assert.equal(
    (await sql("farm_admin_search('owner@example.invalid')"))[0].id,
    user,
  );
  assert.equal((await directory()).online, 0);
  await sql('farm_presence()');
  assert.equal((await directory()).online, 1);
  assert.equal((await directory()).players[0].id, user);
  assert.equal((await history()).length, 0);
  args[5] = 99;
  await assert.rejects(save, { code: '22023' });
  args[5] = 100;
  assert.equal((await save()).coins, 145);
  await assert.rejects(save, { code: '40001' });
  await db.exec('reset role');
  assert.equal(
    await sql("(select updated->>'crystals' from farm.player_edits)"),
    '10',
  );
  await db.exec(
    'insert into auth.users(id) select gen_random_uuid() from generate_series(1,11); set role authenticated',
  );
  assert.equal((await directory()).total, 12);
  assert.equal(
    (await sql("farm_admin_directory('',10,false)")).players.length,
    2,
  );
  assert.equal(
    (await sql("farm_admin_directory('',0,true)")).players.length,
    1,
  );
  assert.equal((await history())[0].previous.coins, 1000);
  assert.equal((await history())[0].updated.coins, 145);
  assert.equal(
    (await sql('farm_admin_history($1)', [crypto.randomUUID()])).length,
    0,
  );
  await db.exec(
    "reset role;update farm.last_seen set seen_at=now()-interval '3 minutes';set role authenticated",
  );
  assert.equal((await directory()).online, 0);
  await db.exec('reset role; delete from auth.sessions');
  assert.equal(await sql('farm_admin_allowed()'), false);
  console.log('Postgres OK', state.revision);
} catch (e) {
  console.error(e.message, e.where, e.position);
  process.exitCode = 1;
} finally {
  await db.close();
}
