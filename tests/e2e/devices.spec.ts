import { test, expect, type Page } from '@playwright/test';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
test('dois navegadores alternam o controle da fazenda e preservam o tutorial', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(100000);
  const user = crypto.randomUUID();
  const db = new PGlite();
  const desktop = await browser.newContext({
    viewport: { width: 1120, height: 850 },
  });
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    await db.exec(
      `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values('${user}');create function auth.uid() returns uuid language sql as $$ select '${user}'::uuid $$;`,
    );
    await db.exec(readFileSync('scripts/test-auth.sql', 'utf8'));
    for (const f of readdirSync('supabase/migrations').sort())
      await db.exec(readFileSync('supabase/migrations/' + f, 'utf8'));
    await db.exec(
      'insert into farm.owner_account(user_id,google_subject) select id,id::text from auth.users; set role authenticated',
    );
    const enter = async (page: Page) => {
      // Substitute just the login adapter. Both clients use the real local queue
      // and the same PostgreSQL procedures in a disposable test database.
      await page.route('**/services/auth.ts*', (route) =>
        route.fulfill({
          contentType: 'text/javascript',
          body: `export const mock=false,currentUser=async()=>'${user}',login=async()=>{},logout=async()=>{},supabase={auth:{getSession:async()=>({data:{session:{user:{id:'${user}'}}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},rpc:(name,args)=>{const task=fetch('/rpc/'+name,{method:'POST',body:JSON.stringify(args)}).then(r=>r.json()).then(data=>({data}));task.abortSignal=()=>task;return task}}`,
        }),
      );
      await page.route('**/rpc/*', async (route) => {
        const args = JSON.parse(route.request().postData()!);
        const method = route.request().url().split('/').pop()!;
        const admin: Record<string, string[]> = {
          farm_presence: [],
          farm_square: ['p_event', 'p_code', 'p_data'],
          farm_admin_directory: ['p_query', 'p_offset', 'p_online'],
          farm_admin_history: ['p_player', 'p_before'],
          farm_admin_allowed: [],
          farm_admin_search: ['p_query', 'p_offset'],
          farm_admin_save: [
            'p_player',
            'p_revision',
            'p_coins',
            'p_crystals',
            'p_level',
            'p_xp',
          ],
        };
        const names = admin[method];
        if (names) {
          const params = names.map((k) =>
            k === 'p_data' ? JSON.stringify(args[k]) : args[k],
          );
          const res = await db.query<{ reply: object }>(
            'select public.' +
              method +
              '(' +
              names.map((_, i) => '$' + (i + 1)).join(',') +
              ') as reply',
            params,
          );
          await route.fulfill({ json: res.rows[0]!.reply });
          return;
        }
        const bootstrap = route.request().url().endsWith('/bootstrap');
        const query = bootstrap
          ? 'select public.bootstrap($1,$2) as reply'
          : 'select public.sync_commands($1,$2,$3) as reply';
        const params = [args.p_device, args.p_epoch];
        if (!bootstrap) params.push(JSON.stringify(args.p_commands));
        const r = await db.query<{ reply: object }>(query, params);
        await route.fulfill({ json: r.rows[0]!.reply });
      });
      await page.goto(baseURL!);
    };
    const btn = (p: Page, name: string) =>
      p.getByRole('button', { name, exact: true });
    const pc = await desktop.newPage(),
      mobile = await phone.newPage();
    await enter(pc);
    await btn(pc, 'Pular tutorial').click();
    await btn(pc, 'Loja').click();
    await btn(pc, 'Comprar 1 · 5 moedas').click();
    await expect(pc.locator('.summary')).toContainText('245 moedas');
    await btn(pc, 'Fechar').click();
    const sync = async (p: Page) => {
      await btn(p, 'Opções').click();
      const done = p.waitForResponse((r) =>
        r.url().endsWith('/rpc/sync_commands'),
      );
      await btn(p, 'Sincronizar').click();
      await done;
      await expect(btn(p, 'Sincronizar')).toBeEnabled();
      await btn(p, 'Fechar').click();
    };
    await sync(pc);
    await enter(mobile);
    await expect(mobile.locator('.summary')).toContainText('245 moedas');
    await expect(mobile.getByRole('dialog')).toHaveCount(0);
    await btn(mobile, 'Visual').click();
    await btn(mobile, 'Tom 4').click();
    await expect(btn(mobile, 'Tom 4')).toHaveAttribute('aria-pressed', 'true');
    await btn(mobile, 'Fechar').click();
    await sync(mobile);
    await sync(pc);
    await pc.getByText(/Retomar aqui/).click();
    await btn(pc, 'Visual').click();
    await expect(btn(pc, 'Tom 4')).toHaveAttribute('aria-pressed', 'true');
    await expect(pc.locator('.summary')).toContainText('245 moedas');
    await btn(pc, 'Fechar').click();
    for (const p of [pc, mobile]) {
      p.setDefaultTimeout(10000);
      await btn(p, 'Opções').click();
      await p.getByRole('button', { name: /Administração/ }).click();
      await expect(p.locator('.ledgerRow')).toContainText('Último acesso');
      await expect(p.locator('.isHere')).toHaveText('Online');
      await p.locator('#lookup').fill('owner@example.invalid');
      await btn(p, 'Buscar').click();
      await p.locator('.ledgerRow').click();
      const fields = p.locator('.ledgerGrid input');
      await expect(fields.first()).toHaveValue(p === pc ? '245' : '321');
      if (p === mobile)
        await expect(p.locator('.editLog')).toContainText('245 → 321');
      if (p === pc) {
        await fields.first().fill('321');
        await fields.nth(2).fill('2');
        await expect(fields.last()).toHaveValue('100');
        await btn(p, 'Revisar alterações').click();
        await btn(p, 'Confirmar alterações').click();
        await expect(p.locator('.adminLedger')).toContainText(
          'Alterações salvas',
        );
        await expect(p.locator('.summary')).toContainText('321 moedas');
      }
      expect(
        await p
          .locator('.adminLedger')
          .evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
    }
    // Simulate a saved, energy-starved queue with no tab running. Only
    // the database knows it exists when the second device reconnects.
    await pc.close();
    await mobile.close();
    const past = Date.now() - 90000;
    await db.exec('reset role');
    await db.query(
      "update farm.player_state set state=state||jsonb_build_object('energy',0,'lastClock',$1::bigint,'energyUpdatedAt',$1::bigint)",
      [past],
    );
    for (const payload of [
      { type: 'manage', action: 'dig', id: 'tile', x: 8, y: 8 },
      ...['plow', 'plant', 'water'].map((action) => ({
        type: 'enqueue',
        id: action,
        action,
        target: 'tile',
        cropId: action === 'plant' ? 'radish' : undefined,
      })),
    ])
      await db.query(
        'update farm.player_state set state=farm.apply(state,$1::jsonb,$2::bigint,farm.content())',
        [JSON.stringify(payload), past],
      );
    await db.exec('set role authenticated');
    const reopened = await phone.newPage();
    await enter(reopened);
    await expect(
      reopened.getByRole('dialog', { name: 'Enquanto você esteve fora' }),
    ).toContainText('3 tarefas concluídas', { timeout: 10000 });
    await reopened.close();
    await db.exec('reset role');
    const saved = await db.query(
      "select state->'tasks' as queue, state->'tiles'->0->'watered' as watered,state->'inventory'->'seed:radish' as seeds from farm.player_state",
    );
    expect(saved.rows[0]).toMatchObject({
      queue: [],
      watered: true,
      seeds: 12,
    });
  } finally {
    await desktop.close();
    await phone.close();
    await db.close();
  }
});
