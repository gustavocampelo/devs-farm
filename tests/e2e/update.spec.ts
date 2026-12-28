import { test, expect } from '@playwright/test';
test('uma atualização espera o nome, a compra, a gravação e a volta ao campo', async ({
  page,
}) => {
  test.setTimeout(60000);
  // Only the release notification is injected. Keep the actual UI, queue and IndexedDB.
  await page.route('**/services/updates.ts*', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: "export const nextRelease = new Promise(resolve => window.addEventListener('release', resolve, {once:true}));",
    }),
  );
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  await page.goto('/?preview=1');
  await page.getByLabel('Nome da fazenda').fill('Campo dos Lírios');
  await page.evaluate(() => window.dispatchEvent(new Event('release')));
  await expect(page.locator('.farmUpdate')).toContainText('voltar ao campo');
  await page.waitForTimeout(3200);
  await expect(page.getByLabel('Nome da fazenda')).toHaveValue(
    'Campo dos Lírios',
  );
  await button('Pular tutorial').click();
  await button('Loja').click();
  await button('Comprar 1 · 5 moedas').click();
  await expect(page.locator('.summary')).toContainText('245 moedas');
  await page.evaluate(async () => {
    const file = '/src/sync/runtime.ts';
    const { Runtime }: typeof import('../../src/sync/runtime') = await import(
      file
    );
    const sync = Runtime.prototype.sync;
    Runtime.prototype.sync = async () => {};
    Reflect.set(window, 'allowSync', () => {
      Runtime.prototype.sync = sync;
    });
  });
  await button('Fechar').click();
  await expect(page.locator('.farmUpdate')).toContainText(
    'Aguardando o salvamento',
    { timeout: 9000 },
  );
  await page.evaluate(() => Reflect.get(window, 'allowSync')());
  await page.waitForEvent('framenavigated', {
    predicate: (frame) => frame === page.mainFrame(),
    timeout: 20000,
  });
  await expect(page.locator('.summary')).toContainText('Campo dos Lírios');
  await expect(page.locator('.summary')).toContainText('245 moedas');
  await expect(page.locator('.farmUpdate')).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Tutorial' })).toHaveCount(0);
});

test('checkpoints preservam tarefas pausadas e uma aba de leitura não grava sobre a escritora', async ({
  page,
}) => {
  await page.goto('/?preview=1');
  await expect(page.getByLabel('Nome da fazenda')).toBeVisible();
  const result = await page.evaluate(async () => {
    const file = '/src/sync/runtime.ts';
    const { Runtime } = (await import(
      file
    )) as typeof import('../../src/sync/runtime');
    const active = await Runtime.open('update-queue');
    const reader = await Runtime.open('update-queue');
    await active.dispatch({
      type: 'manage',
      action: 'dig',
      id: 'plot',
      x: 8,
      y: 8,
    });
    await active.dispatch({
      type: 'enqueue',
      action: 'plow',
      target: 'plot',
      id: 'plow',
    });
    const action = active.dispatch({ type: 'pause', paused: true });
    const during = await active.readyForUpdate();
    await action;
    const saved = await active.readyForUpdate();
    const other = await reader.readyForUpdate();
    reader.dispose();
    active.dispose();
    const reloaded = await Runtime.open('update-queue');
    const state = reloaded.state;
    reloaded.dispose();
    return {
      during,
      saved,
      other,
      plot: state.tiles.length,
      paused: state.paused,
      queue: state.tasks.map((t) => t.id),
    };
  });
  expect(result).toEqual({
    during: false,
    saved: true,
    other: true,
    plot: 1,
    paused: true,
    queue: ['plow'],
  });
});

test('a área da fazenda pode encolher e voltar sem invalidar o quadro WebGL', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto('/?preview=1');
  await page.getByText('Pular tutorial').click();
  const field = page.locator('.field');
  const canvas = field.locator('canvas');
  await expect(canvas).toHaveAttribute('aria-busy', 'false', {
    timeout: 15000,
  });
  const width = await canvas.getAttribute('width');
  await field.evaluate((el) => {
    el.style.display = 'none';
    window.dispatchEvent(new Event('resize'));
  });
  await page.waitForTimeout(900);
  const hiddenWidth = await canvas.getAttribute('width');
  await field.evaluate((el) => {
    el.style.removeProperty('display');
    window.dispatchEvent(new Event('resize'));
  });
  await page.waitForTimeout(650);
  expect(errors).toEqual([]);
  expect(Number(hiddenWidth)).toBeGreaterThan(0);
  await expect(canvas).toHaveAttribute('width', width!);
});
