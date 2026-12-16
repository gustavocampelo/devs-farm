import { test, expect } from '@playwright/test';
test('uma aba suspensa atualiza a fila e salva sem tocar em Sincronizar', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/?preview=1');
  await page.getByText('Pular tutorial').click();
  await page.evaluate(async () => {
    const file = '/src/sync/runtime.ts';
    const { Runtime, gameDB }: typeof import('../../src/sync/runtime') =
      await import(file);
    const r = await Runtime.open('background-test');
    await r.dispatch({ type: 'manage', action: 'dig', id: 'plot', x: 8, y: 8 });
    for (const action of ['plow', 'plant', 'water'] as const)
      await r.dispatch({
        type: 'enqueue',
        id: action,
        action,
        target: 'plot',
        cropId: action === 'plant' ? 'radish' : undefined,
      });
    // Simulate a fully suspended tab: no timer runs until visibility returns.
    const interval = window.setInterval;
    Reflect.set(window, 'setInterval', () => 0);
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event('visibilitychange'));

    window.setInterval = interval;
    Object.assign(window, {
      result: async () => {
        const world = await gameDB.worlds.get('background-test');
        return [
          world?.state.tasks.length,
          world?.state.tiles[0]?.watered,
          world?.state.inventory['seed:radish'],
          (await r.pending()).length,
        ];
      },
    });
  });
  await page.clock.fastForward(20000);
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'hidden');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect
    .poll(() => page.evaluate(() => Reflect.get(window, 'result')()))
    .toEqual([0, true, 11, 0]);
});

test('conferência de três minutos envia pendências antes do próximo envio normal', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/?preview=1');
  await page.getByText('Pular tutorial').click();
  await page.evaluate(async () => {
    const file = '/src/sync/runtime.ts';
    const { Runtime }: typeof import('../../src/sync/runtime') = await import(
      file
    );
    const r = await Runtime.open('autosave-test');
    Object.assign(window, {
      queue: () => r.dispatch({ type: 'tutorial', step: 1 }),
      count: async () => (await r.pending()).length,
    });
  });
  await page.clock.fastForward(176000);
  await page.evaluate(() => Reflect.get(window, 'queue')());
  const pending = () => page.evaluate(() => Reflect.get(window, 'count')());
  expect(await pending()).toBe(1);
  await page.clock.fastForward(4500);
  await expect.poll(pending).toBe(0);
});
