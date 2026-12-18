import { expect, test } from '@playwright/test';
test('fachada, compra de decoração, persistência e transferência para o celeiro', async ({
  page,
}) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.setViewportSize({ width: 1060, height: 980 });
  // Start the local preview with a built barn. All commands use the actual runtime.
  await page.route('**/domain/engine.ts*', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      /objects:\s*\[\]/,
      'objects:[{id:"stable",itemId:"decor-9-0",x:11,y:8,rotation:0}]',
    );
    await route.fulfill({ response, body });
  });
  const fieldReady = async () => {
    await expect(page.locator('.field canvas')).toHaveAttribute(
      'aria-busy',
      'false',
      { timeout: 10000 },
    );
  };
  const click = async (name: string) =>
    page
      .getByRole('button', { name, exact: true })
      .last()
      .click({ timeout: 7000 });
  await page.goto('/?preview=1');
  await click('Pular tutorial');
  await page.waitForSelector('.field canvas');
  await fieldReady();
  await page.locator('.field canvas').click({ position: { x: 470, y: 278 } });
  await expect(page.getByText('Dentro de casa')).toBeVisible({
    timeout: 10000,
  });
  await click('Voltar ao campo');
  await fieldReady();
  await click('Loja');
  await click('Decoração');
  await expect(page.locator('.slot')).toHaveCount(60);
  await click('Comprar 1 · 35 moedas');
  await click('Mobiliar casa');
  await click('Editar');
  await page
    .locator('.pieces')
    .getByText(/Banqueta/)
    .click();
  await page.locator('polygon[aria-label="Espaço 4 3"]').press('Enter');
  await click('Confirmar');
  await expect(page.getByText('Decoração salva.')).toBeVisible();
  await page.reload();
  await click('Casa');
  await click('Entrar na casa');
  await expect(
    page.locator('polygon[aria-label="Banqueta de couro"]'),
  ).toHaveCount(1);
  await click('Editar');
  await page
    .locator('.pieces')
    .getByText(/Banqueta/)
    .click();
  await click('Guardar');
  await click('Confirmar');
  await expect(page.getByText('Decoração salva.')).toBeVisible();
  await click('Voltar ao campo');
  await fieldReady();
  // Camera centered on the doorstep (−32, 182), 2x. Barn centered at (96, 416).
  await page.locator('.field canvas').click({ position: { x: 786, y: 680 } });
  await expect(page.getByLabel('Interior do celeiro')).toBeVisible({
    timeout: 14500,
  });
  await click('Editar');
  await page
    .locator('.pieces')
    .getByText(/Banqueta/)
    .click();
  await page.locator('polygon[aria-label="Espaço 4 3"]').press('Enter');
  await click('Girar à direita');
  await click('Confirmar');
  await expect(page.getByText('Decoração salva.')).toBeVisible();
  await click('Voltar ao campo');
  await fieldReady();
  expect(errors).toEqual([]);
});

test('animais inteiros, com cauda, patas e orelhas dentro de cada quadro de animação', async ({
  page,
}) => {
  await page.goto('/?preview=1');
  const cropped = await page.evaluate(async () => {
    const modulePath = '/src/game/animals.ts';
    const {
      animalSheet,
      frameSize: w,
    }: typeof import('../../src/game/animals') = await import(modulePath);
    const clipped: string[] = [];
    for (const species of [
      'horse',
      'donkey',
      'ox',
      'coop',
      'rooster',
      'aviary',
      'bee',
      'barn-production',
      ...Array.from({ length: 10 }, (_, i) => 'pet-' + i),
    ]) {
      const atlas = animalSheet(species);
      if (atlas.width !== 12 * w || atlas.height !== 5 * w)
        clipped.push(species + ' incompleto');
      const ctx = atlas.getContext('2d')!;
      for (let row = 0; row < atlas.height / w; row++)
        for (let column = 0; column < atlas.width / w; column++) {
          const { data } = ctx.getImageData(column * w, row * w, w, w);
          const alpha = (x: number, y: number) => data[(x + y * w) * 4 + 3];
          let painted = false;
          for (let n = 0; n < w; n++) {
            if (
              alpha(n, 0) ||
              alpha(n, w - 1) ||
              alpha(0, n) ||
              alpha(w - 1, n)
            ) {
              clipped.push([species, row, column].join('-'));
              break;
            }
            if (alpha(n, Math.floor(w * 0.7))) painted = true;
          }
          if (!painted) clipped.push(species + ' sem corpo');
        }
    }
    return clipped;
  });
  expect(cropped).toEqual([]);
});
