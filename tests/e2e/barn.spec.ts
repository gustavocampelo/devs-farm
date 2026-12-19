import { test, expect } from '@playwright/test';
test('baias, carinho, escovação e ração do viveiro persistem sem duplicar animais', async ({
  page,
}) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/domain/engine.ts*', async (route) => {
    const response = await route.fetch();
    const body = (await response.text())
      .replace(
        /objects:\s*\[\]/,
        'objects:[{id:"stable",itemId:"decor-9-0",x:11,y:8,rotation:0},{id:"cows",itemId:"cattle",x:3,y:12,rotation:0,male:1,female:1,fed:Date.now()-36000000},{id:"sheep",itemId:"pen",x:16,y:3,rotation:0,female:1,fed:Date.now()}]',
      )
      .replace(/inventory:\s*\{/, 'inventory:{horse:1,');
    await route.fulfill({ response, body });
  });
  const click = async (name: string) =>
    page
      .getByRole('button', { name, exact: true })
      .last()
      .click({ timeout: 15000 });
  await page.goto('/?preview=1');
  await click('Pular tutorial');
  await page.waitForSelector('.field canvas[aria-busy=false]');
  await click('Casa');
  await click('Celeiro');
  await click('Baia de Cavalo');
  await click('Escovar');
  await expect(page.locator('.affection')).toBeVisible();
  await click('Baia de Vaca');
  await click('Fazer carinho');
  await expect(page.locator('.affection')).toBeVisible();
  await click('Alimentar viveiro · 1 ração (5)');
  await expect(page.getByRole('status')).toContainText('Viveiro alimentado');
  await expect(page.locator('.roomAction')).toContainText('72 h');
  await click('Baias 1/2 →');
  await click('Baia de Boi');
  await expect(page.locator('.roomAction')).toContainText('72 h');
  await click('Editar');
  await expect(page.getByRole('button', { name: 'Baia de Boi' })).toHaveCount(
    0,
  );
  await click('Cancelar');
  await page.reload();
  await click('Casa');
  await click('Celeiro');
  await click('Baia de Vaca');
  await expect(page.locator('.roomAction')).toContainText('1 ração (4)');
  await expect(page.locator('.roomAction')).toContainText('72 h');
  await click('Pássaro na janela');
  await click('Assobiar');
  await expect(page.locator('.affection')).toBeVisible();
  expect(errors).toEqual([]);
});
