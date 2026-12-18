import { test, expect } from '@playwright/test';
test('Horta vende canteiros e remédios, mochila recupera uma vez', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/domain/engine.ts*', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      /tiles:\s*\[\]/,
      "tiles:[{id:'old',state:'planted',cropId:'radish',x:9,y:9,watered:false,plantedAt:1,readyAt:300001}]",
    );
    await route.fulfill({ response, body });
  });
  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).last().click();
  await page.goto('/?preview=1');
  await click('Pular tutorial');
  await click('Loja');
  await click('Horta');
  await click('Comprar 1 · 2 moedas');
  await expect(page.getByRole('status')).toContainText('Comprou');
  await page.locator('.slot').filter({ hasText: 'Remédio' }).click();
  await click('Comprar 1 · 5 moedas');
  await click('Mochila');
  await page.getByRole('button', { name: /Recuperar · Canteiro/ }).click();
  await expect(page.getByRole('status')).toContainText('recuperado');
  await page.reload();
  await expect(page.locator('.summary')).toContainText('243 moedas');
  await click('Mochila');
  await click('Horta');
  await expect(page.locator('.slot')).toHaveCount(1);
  await expect(page.locator('.slot b')).toHaveText('4');
});
