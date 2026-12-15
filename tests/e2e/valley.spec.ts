import { test, expect } from '@playwright/test';
test('a fila planta e rega antes de recarregar a fazenda', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/?preview=1');
  await page.locator('.field canvas').waitFor();
  await page.getByText('Mapa', { exact: true }).click();
  const plot = page.locator('article').filter({ hasText: 'Canteiro 1 ·' });
  for (const name of ['Arar', 'Plantar', 'Regar'])
    await plot.getByText(name, { exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByText('Fila 0', { exact: true })).toBeVisible({
    timeout: 20000,
  });
  await page.reload();
  await page.getByText('Mapa', { exact: true }).click();
  await expect(plot).toContainText(/\d+s/);
  await expect(page.locator('.summary')).toContainText('97 / 100');
});
test('toque isométrico seleciona o lote sob o dedo', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?preview=1');
  await page.locator('.field canvas').waitFor();
  await page.waitForTimeout(1500);
  await page.mouse.click(183, 423);
  await expect(page.getByText('Fila 1', { exact: true })).toBeVisible({
    timeout: 2500,
  });
  await page.getByText('Fila 1', { exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Arar');
});
