import { test, expect } from '@playwright/test';
test('fechar a aba, reabrir e conferir o relatório sem gastar sementes em dobro', async ({
  page,
  context,
}) => {
  test.setTimeout(50000);
  await page.clock.install({ time: new Date('2026-12-16T15:00:00Z') });
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/?preview=1');
  await page.getByText('Pular tutorial').click();
  await page.getByText('Casa', { exact: true }).click();
  await page.getByText('Canteiro · 1 × 1').click();
  await expect(page.locator('.field canvas')).toHaveAttribute(
    'aria-busy',
    'false',
  );
  await page.mouse.click(168, 371);
  await page.getByRole('button', { name: 'Concluir' }).click();
  await page.getByText('Mapa', { exact: true }).click();
  const plot = page.locator('article').filter({ hasText: 'Canteiro 1 ·' });
  for (const name of ['Arar', 'Plantar', 'Regar'])
    await plot.getByText(name, { exact: true }).click();
  await expect(page.getByText('Fila 3', { exact: true })).toHaveCount(1);
  const time = await page.evaluate(() => Date.now());
  await page.close();
  const back = await context.newPage();
  await back.setViewportSize({ width: 360, height: 740 });
  await back.clock.setFixedTime(time + 350000);
  await back.goto('/?preview=1');
  const card = back.getByRole('dialog', { name: 'Enquanto você esteve fora' });
  await expect(card).toContainText('3 tarefas concluídas');
  await expect(card).toContainText('1 para colher');
  await card.getByText('Voltar à fazenda').click();
  await back.getByRole('button', { name: 'Missões', exact: true }).click();
  await expect(back.getByText('Missões diárias · 0/3')).toBeVisible();
  await expect(back.locator('article').first()).toContainText('1/5');
  await expect(back.getByText('Missões permanentes')).toHaveCount(1);
  await back.reload();
  await expect(
    back.getByRole('button', { name: 'Fila 0', exact: true }),
  ).toBeVisible();
  await expect(back.getByRole('dialog')).toHaveCount(0);
  const result = await back.evaluate(async () => {
    const path = '/src/sync/runtime.ts';
    const { gameDB }: typeof import('../../src/sync/runtime') = await import(
      path
    );
    const world = await gameDB.worlds.toCollection().first();
    return [
      world?.state.inventory['seed:radish'],
      world?.state.tiles[0]?.watered,
      world?.state.counters.plant,
    ];
  });
  expect(result).toEqual([11, true, 1]);
});
