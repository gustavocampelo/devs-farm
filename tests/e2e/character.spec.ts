import { expect, test } from '@playwright/test';
test('mudar de destino enquanto caminha persiste a última célula', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 850 });
  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).click();
  await page.goto('/?preview=1');
  await click('Pular tutorial');
  await page.locator('.field canvas').waitFor();
  await page.waitForTimeout(1300);
  const cell = (x: number, y: number) =>
    page.mouse.click(492 + 64 * (x - y), 425 + 32 * (x + y) - 510);
  await cell(11, 8);
  await page.waitForTimeout(175);
  await cell(9, 10);
  await click('Mapa');
  const marker = page.locator('.atlas svg circle').first();
  await expect(marker).toHaveAttribute('cx', '47.5', { timeout: 8000 });
  await expect(marker).toHaveAttribute('cy', '52.5');
  await page.reload();
  await click('Mapa');
  await expect(marker).toHaveAttribute('cx', '47.5');
  await expect(marker).toHaveAttribute('cy', '52.5');
});
test('provador em tela estreita gira, filtra e desfaz', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/?preview=1');
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  await button('Pular tutorial').click();
  await button('Visual').click();
  await button('Girar para a direita').click();
  await expect(page.locator('.turntable')).toContainText('Direita');
  await button('Só minhas peças').click();
  await expect(page.locator('.outfits .slot')).toHaveCount(2);
  await page.getByText('Longo', { exact: true }).click();
  const item = page.locator('.outfits .slot').last();
  await expect(item).toHaveAttribute('aria-pressed', 'true');
  await button('Desfazer').click();
  await expect(item).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.studio')).toBeInViewport();
});
