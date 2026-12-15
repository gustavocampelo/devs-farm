import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

async function plot(page: Page) {
  const point = await page.evaluate(() => window.__DEVS_TEST!.point(400, 336));
  await page.mouse.click(point.x, point.y);
}
test('login local, personagem, fila, maturidade, colheita e retomada', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto('/?legacy=1');
  await page.getByRole('button', { name: 'Entrar com o Google' }).click();
  await page.getByLabel('Nome do personagem').fill('Ari');
  await page.getByLabel('Nome da fazenda').fill('Sítio do Sol');
  await page.getByRole('button', { name: 'Começar minha fazenda' }).click();
  await page.getByRole('button', { name: 'Vamos cultivar' }).click();
  await expect
    .poll(() => page.evaluate(() => window.__DEVS_TEST?.ready()))
    .toBe(true);
  await page.getByRole('button', { name: 'Arar', exact: true }).click();
  await plot(page);
  await page.getByRole('button', { name: 'Plantar', exact: true }).click();
  await plot(page);
  await page.getByRole('button', { name: 'Regar', exact: true }).click();
  await plot(page);
  await expect
    .poll(() =>
      page.evaluate(() => window.__DEVS_TEST!.snapshot().tasks.length),
    )
    .toBe(3);
  await expect
    .poll(() => page.evaluate(() => window.__DEVS_TEST!.snapshot().energy))
    .toBe(17);
  await expect
    .poll(
      () => page.evaluate(() => window.__DEVS_TEST!.snapshot().tasks.length),
      { timeout: 25_000 },
    )
    .toBe(0);
  await page.getByRole('button', { name: 'Colher', exact: true }).click();
  await plot(page);
  await expect(page.getByText(/Ainda não está pronta/)).toBeVisible();
  await page.clock.install();
  await page.clock.setSystemTime(Date.now() + 301_000);
  await plot(page);
  await expect
    .poll(
      () =>
        page.evaluate(
          () => window.__DEVS_TEST!.snapshot().inventory['product:crop-0'] ?? 0,
        ),
      { timeout: 10_000 },
    )
    .toBeGreaterThan(0);
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => window.__DEVS_TEST?.ready()))
    .toBe(true);
  expect(
    await page.evaluate(() => window.__DEVS_TEST!.snapshot().farmName),
  ).toBe('Sítio do Sol');
  expect(errors).toEqual([]);
});
