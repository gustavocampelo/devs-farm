import { test, expect } from '@playwright/test';

test('Natal · compra, mochila, colocação e degelo preservam a peça', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 850 });
  await page.clock.setFixedTime(new Date('2027-01-01T17:00:00-03:00'));
  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).last().click();
  await page.goto('/?preview=1');
  await click('Pular tutorial');
  const field = page.locator('.field canvas');
  await expect(field).toHaveAttribute('data-ground', 'snow', {
    timeout: 10000,
  });
  await click('Loja');
  await click('Natal');
  await expect(page.locator('.slot')).toHaveCount(12);
  await page.locator('.slot').filter({ hasText: 'Boneco de neve' }).click();
  await click('Comprar 1 · 35 moedas');
  await expect(page.getByRole('dialog').getByRole('status')).toContainText(
    'Comprou',
  );
  await click('Mochila');
  await click('Colocar no campo');
  await page.mouse.click(530, 425 + 32 * 18 - 510);
  await expect(page.locator('.hint')).toContainText('Toque no destino');
  await page.clock.setFixedTime(new Date('2027-01-02T00:05:00-03:00'));
  await page.reload();
  await expect(field).toHaveAttribute('data-ground', 'meadow', {
    timeout: 10000,
  });
  await click('Fechar');
  await click('Mapa');
  await expect(page.locator('.registry')).toContainText('Boneco de neve');
});
