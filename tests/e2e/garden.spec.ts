import { expect, test } from '@playwright/test';
test('toque na copa, frutas da safra e acabamentos do terreno', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1320, height: 990 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/domain/engine.ts*', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      /objects:\s*\[\]/,
      'objects:[{id:"cherry",itemId:"cherry",rotation:0,x:6,y:9}]',
    );
    await route.fulfill({ response, body });
  });
  const button = (name: string | RegExp) =>
    page.getByRole('button', { name, exact: typeof name === 'string' }).last();
  await page.goto('/?preview=1');
  await button('Pular tutorial').click();
  const field = page.locator('.field canvas');
  await expect(field).toHaveAttribute('aria-busy', 'false', { timeout: 10000 });
  // Crown, well above the 2 × 2 trunk footprint.
  await field.dblclick({ position: { x: 448, y: 372 } });
  await button(/Chacoalhar/).click({ timeout: 4500 });
  await expect(
    page.getByText(/Frutas colhidas.*60 moedas/).first(),
  ).toBeVisible();
  await button('Loja').click();
  await button('Terreno').click();
  await expect(page.locator('.slot')).toHaveCount(176);
  const atlases = await page
    .locator('.slot .pixel')
    .evaluateAll((icons) =>
      icons.map((el) => getComputedStyle(el).backgroundImage),
    );
  for (const sheet of ['grove', 'finishes', 'land', 'grounds', 'christmas'])
    expect(atlases.some((bg) => bg.includes(sheet + '.webp'))).toBe(true);
  expect(errors).toEqual([]);
});
