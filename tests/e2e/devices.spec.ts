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
    for (const f of readdirSync('supabase/migrations').sort())
      await db.exec(readFileSync('supabase/migrations/' + f, 'utf8'));
    await db.exec('set role authenticated');
    const enter = async (page: Page) => {
      // Substitute just the login adapter. Both clients use the real local queue
      // and the same PostgreSQL procedures in a disposable test database.
      await page.route('**/services/auth.ts*', (route) =>
        route.fulfill({
          contentType: 'text/javascript',
          body: `export const mock=false,currentUser=async()=>'${user}',login=async()=>{},logout=async()=>{},supabase={rpc:async(name,args)=>({data:await fetch('/rpc/'+name,{method:'POST',body:JSON.stringify(args)}).then(r=>r.json())})}`,
        }),
      );
      await page.route('**/rpc/*', async (route) => {
        const args = JSON.parse(route.request().postData()!);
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
  } finally {
    await desktop.close();
    await phone.close();
    await db.close();
  }
});
