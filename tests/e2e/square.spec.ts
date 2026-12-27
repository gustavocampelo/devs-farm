import { test, expect, type Page } from '@playwright/test';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';

test('vizinhos com contas distintas, equipe, visita e revogação', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(150000);
  const db = new PGlite();
  const errors: string[] = [];
  const first = crypto.randomUUID(),
    second = crypto.randomUUID();
  const pc = await browser.newPage(),
    phone = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
  try {
    await db.exec(
      `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid',true)::uuid $$;`,
    );
    await db.exec(readFileSync('scripts/test-auth.sql', 'utf8'));
    for (const name of readdirSync('supabase/migrations').sort())
      await db.exec(readFileSync('supabase/migrations/' + name, 'utf8'));
    await db.query('insert into auth.users(id) values($1),($2)', [
      first,
      second,
    ]);
    // Only replace the identity adapter. Each call runs the production SQL as the matching role.
    const join = async (page: Page, id: string) => {
      page.on('pageerror', (err) => errors.push(err.message));
      await page.exposeFunction(
        'cloud',
        async (method: string, args: Record<string, unknown>) => {
          const params: Record<string, string[]> = {
            farm_square: ['p_event', 'p_code', 'p_data'],
            bootstrap: ['p_device', 'p_epoch'],
            sync_commands: ['p_device', 'p_epoch', 'p_commands'],
            farm_presence: [],
          };
          if (!Object.hasOwn(params, method)) throw Error('RPC inesperada');
          const values = params[method]!.map((key) =>
            typeof args[key] === 'object'
              ? JSON.stringify(args[key])
              : args[key],
          );
          return db.transaction(async (tx) => {
            await tx.query("select set_config('test.uid',$1,true)", [id]);
            await tx.exec('set local role authenticated');
            return (
              await tx.query<{ data: object }>(
                'select public.' +
                  method +
                  '(' +
                  values.map((_, i) => '$' + (i + 1)).join(',') +
                  ') data',
                values,
              )
            ).rows[0];
          });
        },
      );
      await page.route('**/services/auth.ts*', (route) =>
        route.fulfill({
          contentType: 'text/javascript',
          body: `export const mock=false,currentUser=async()=>'${id}',login=async()=>{},logout=async()=>{},supabase={rpc:(name,args)=>{const result=window.cloud(name,args);result.abortSignal=()=>result;return result}}`,
        }),
      );
      await page.goto(baseURL!);
      await click(page, 'Pular tutorial');
      await click(page, 'Vizinhança');
      await expect(page.locator('.ownCode b')).toBeVisible();
    };
    const click = (p: Page, name: string) =>
      p
        .getByRole('button', { name, exact: true })
        .last()
        .click({ timeout: 12000 });
    await join(pc, first);
    const code = await pc.locator('.ownCode b').innerText();
    await click(pc, 'Equipe');
    await click(pc, 'Contratar · 250 moedas');
    await click(pc, 'Confirmar · 250 moedas');
    await expect(pc.getByText('Equipe atualizada.')).toBeVisible();
    await pc.screenshot({
      animations: 'disabled',
      path: test.info().outputPath('equipe.png'),
    });
    await pc
      .locator('.callingCard')
      .filter({ hasText: 'Giovanni' })
      .getByRole('button', { name: 'Conversar' })
      .click();
    await click(pc, 'Abraçar');
    await expect(pc.locator('.talking')).toContainText('3 / 100');
    await pc.waitForTimeout(1600);
    await click(pc, 'Brincar');
    await expect(pc.locator('.talking')).toContainText('5 / 100');
    await pc.screenshot({ path: test.info().outputPath('giovanni.png') });
    await click(pc, 'Abrir presente · 5 ♥');
    await expect(pc.locator('.receipt')).toContainText(
      '1 × Remédio para plantas na mochila',
    );
    await expect(pc.locator('.unwrap')).toHaveCount(0);
    await pc.screenshot({ path: test.info().outputPath('presente.png') });
    await click(pc, 'Fazer uma pausa');
    await expect(pc.locator('.talkPortrait')).toContainText('Energia cheia');
    await db.query(
      'update farm.neighbors set hearts=hearts||\'{"keep":55}\' where player=$1',
      [first],
    );
    await click(pc, 'Fechar');
    await click(pc, 'Vizinhança');
    await click(pc, 'Equipe');
    await pc
      .locator('.callingCard')
      .filter({ hasText: 'Bento' })
      .getByRole('button', { name: 'Conversar' })
      .click();
    await click(pc, 'Abrir presente · 5 ♥');
    await expect(pc.locator('.receipt')).toContainText('Rabanete assado');
    await expect(pc.locator('.talking')).toContainText(
      'Intervalo entre tarefas 5% menor',
    );
    await pc.screenshot({ path: test.info().outputPath('bento.png') });
    await click(pc, 'Fechar');
    await join(phone, second);
    await click(phone, 'Equipe');
    await phone
      .locator('.callingCard')
      .filter({ hasText: 'Giovanni' })
      .getByRole('button', { name: 'Conversar' })
      .click();
    await click(phone, 'Conversar');
    await expect(phone.locator('.talking')).toContainText('poncho');
    await phone.screenshot({ path: test.info().outputPath('carinho.png') });
    await click(phone, 'Fechar');
    await click(phone, 'Vizinhança');
    await phone.getByPlaceholder('Código de amizade').fill(code);
    await click(phone, 'Buscar');
    await expect(
      phone.getByRole('button', { name: 'Enviar convite' }),
    ).toBeVisible();
    await click(phone, 'Visitar fazenda aleatória');
    await expect(phone.locator('.awayHead')).toContainText('Visitando', {
      timeout: 18000,
    });
    await click(phone, 'Adicionar fazendeiro');
    await expect(phone.locator('.awayHead')).toContainText('Convite enviado!');
    await click(phone, 'Voltar à minha fazenda');
    await click(phone, 'Vizinhança');
    await click(pc, 'Vizinhança');
    await click(pc, 'Aceitar');
    await expect(
      pc.getByRole('button', { name: 'Visitar', exact: true }),
    ).toBeVisible();
    await click(phone, 'Fechar');
    await click(phone, 'Vizinhança');
    await expect(
      phone.getByRole('button', { name: 'Visitar', exact: true }),
    ).toBeVisible();
    await phone.screenshot({
      animations: 'disabled',
      path: test.info().outputPath('amizade.png'),
    });
    const now = Date.now();
    const crop = {
      state: 'planted',
      watered: false,
      cropId: 'radish',
      x: 9,
      y: 9,
      id: 'fresh',
      plantedAt: now,
      readyAt: now + 300000,
    };
    await db.query(
      "update farm.player_state set state=jsonb_set(state,'{tiles}',$1::jsonb) where user_id=$2",
      [
        JSON.stringify([
          crop,
          { ...crop, id: 'old', x: 10, plantedAt: 1, readyAt: 300001 },
        ]),
        first,
      ],
    );
    await db.query(
      "update farm.player_state set state=jsonb_set(state,'{inventory,medicine}','2') where user_id=$1",
      [second],
    );
    await click(phone, 'Visitar');
    await expect(phone.locator('.awayField canvas')).toHaveAttribute(
      'data-landscape',
      'ready',
      { timeout: 15000 },
    );
    await expect(phone.locator('.awayHead')).toContainText('Visitando');
    await expect(phone.locator('.rescueButton')).toHaveCount(0);
    const floor = phone.locator('.awayField canvas');
    await expect(floor).toHaveAttribute('aria-busy', 'false', {
      timeout: 10000,
    });
    await floor.tap({ position: { x: 183, y: 463 } });
    await phone.screenshot({
      animations: 'disabled',
      path: test.info().outputPath('regar.png'),
    });
    await expect(phone.locator('.visitCrop')).toContainText('Precisa de água');
    await phone
      .locator('.visitCrop')
      .getByRole('button', { name: 'Regar' })
      .click();
    await expect(phone.getByText('Rega concluída!')).toBeVisible();
    await floor.tap({ position: { x: 223, y: 483 } });
    await click(phone, 'Usar meu remédio · 2');
    await expect(phone.getByText(/Planta recuperada/)).toBeVisible();
    await floor.tap({ position: { x: 102, y: 523 } });
    await expect
      .poll(
        async () =>
          (
            await db.query<{ position: { x: number; y: number } }>(
              'select position from farm.door where player=$1',
              [second],
            )
          ).rows[0]?.position,
        // Allow a full walk and several 2.3 s presence updates on software renderers.
        { timeout: 16000 },
      )
      .toEqual({ x: 9, y: 12 });
    await phone.screenshot({
      animations: 'disabled',
      path: test.info().outputPath('visita.png'),
    });
    // Local identity adapter only. Exercise the same permission check and visit as production.
    await db.query(
      'update auth.users set email_confirmed_at=now() where id=$1',
      [second],
    );
    await db.query(
      "insert into auth.identities values($1,'google',$1::uuid::text)",
      [second],
    );
    await db.query('insert into auth.sessions values(gen_random_uuid(),$1)', [
      second,
    ]);
    await db.query(
      'insert into farm.owner_account(user_id,google_subject) values($1,$1::uuid::text)',
      [second],
    );
    await db.query(
      "select set_config('test.claims',jsonb_build_object('session_id',id,'app_metadata',jsonb_build_object('provider','google'),'amr',jsonb_build_array(jsonb_build_object('method','oauth')))::text,false) from auth.sessions where user_id=$1",
      [second],
    );
    await click(phone, 'Respawn');
    await expect(phone.locator('.rescue')).toContainText('2 de 2 plantados');
    await click(phone, 'Cancelar');
    await click(phone, 'Respawn');
    await phone.getByText('Zerar os canteiros', { exact: true }).click();
    await phone.screenshot({ path: test.info().outputPath('respawn.png') });
    await click(phone, 'Confirmar e zerar canteiros');
    await expect(phone.locator('.awayTools')).toContainText(
      'Sementes devolvidas · 2',
      { timeout: 8000 },
    );
    await expect(
      pc
        .getByText('Respawn da administração concluído. A fila foi liberada.')
        .last(),
    ).toBeVisible({ timeout: 20000 });
    await db.query('delete from farm.owner_account where user_id=$1', [second]);
    await click(pc, 'Bloquear');
    await expect(phone.locator('.awayField')).toHaveCount(0, { timeout: 9000 });
    await pc.reload();
    await expect(pc.locator('.logPages')).toContainText('regou', {
      timeout: 20000,
    });
    await expect(pc.locator('.logPages')).toContainText('recuperou');
    await click(pc, 'Fechar');
    await click(pc, 'Opções');
    await click(pc, 'Respawn');
    await expect(pc.getByText('Zerar os canteiros')).toHaveCount(0);
    await click(pc, 'Confirmar respawn');
    await expect(pc.locator('.belt')).toContainText('plantação preservada');
    expect(
      (
        await db.query<{ ok: boolean }>(
          "select state->>'ownRespawn'=state->>'respawnRevision' as ok from farm.player_state where user_id=$1",
          [first],
        )
      ).rows[0]?.ok,
    ).toBe(true);
    expect(errors).toEqual([]);
  } finally {
    await pc.close();
    await phone.close();
    await db.close();
  }
});
