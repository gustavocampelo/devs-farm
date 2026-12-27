import { test, expect } from '@playwright/test';
test('montagem em série, painel e mapa mantêm a orientação e o estoque', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 850 });
  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).click();
  await page.goto('/?preview=1');
  await click('Pular tutorial');
  await page.waitForTimeout(1250);
  await click('Loja');
  await click('Terreno');
  await page.locator('.slot').filter({ hasText: 'Caminho' }).first().click();
  await click('Colocar no campo · 10');
  const cell = (x: number, y: number) =>
    page.mouse.click(530 + 64 * (x - y), 425 + 32 * (x + y) - 510);
  await cell(8, 8);
  await expect(page.locator('.hint')).toContainText('× 9');
  await cell(8, 9);
  await expect(page.locator('.hint')).toContainText('× 8');
  await click('Concluir');
  await page.mouse.dblclick(530, 427);
  await click('Girar · A');
  await expect(page.getByText('Girar · B')).toBeVisible();
  await click('Mover');
  await cell(9, 9);
  await expect(page.locator('.hint')).toContainText('Toque no destino');
  await page.mouse.dblclick(530, 491);
  await click('Remover e guardar');
  await click('Mapa');
  await expect(page.locator('.registry option')).toHaveCount(1);
  await click('Fechar');
  await click('Mochila');
  await page.getByLabel('Buscar itens').fill('Caminho');
  await expect(page.getByRole('dialog')).toContainText('9 na mochila');
});
