import { expect, test } from '@playwright/test';
test('nove abrigos e interações com o rebanho em tela estreita', async ({
  page,
}) => {
  test.setTimeout(140000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/domain/engine.ts*', async (route) => {
    const response = await route.fetch();
    const objects = [
      'pen',
      'coop',
      'barn-production',
      'donkey',
      'aviary',
      'cattle',
      'duck',
      'goat',
      'rabbit',
    ].map((itemId, i) => ({
      id: 'farm' + i,
      itemId,
      x: 8 + 4 * (i % 3),
      y: 8 + 4 * Math.floor(i / 3),
      rotation: 0,
      male: 1,
      female: 2,
    }));
    const body = (await response.text())
      .replace(
        /objects:\s*\[\]/,
        'objects:' +
          JSON.stringify(objects).replaceAll(
            '"rotation":0',
            '"rotation":0,"fed":Date.now()-3600000',
          ),
      )
      .replace('...starter', '...starter,feed:10');
    await route.fulfill({ response, body });
  });
  const click = async (name: string) =>
    page
      .getByRole('button', { name, exact: true })
      .last()
      .click({ timeout: 7500 });
  await page.goto('/?preview=1');
  await click('Pular tutorial');
  await page.waitForSelector('.field canvas[aria-busy=false]', {
    timeout: 9500,
  });
  const enter = async (i: number) => {
    await click('Mapa');
    await page.getByLabel('Localizar no lote').selectOption('farm' + i);
    await click('Editar');
  };
  for (let i = 0; i < 9; i++) {
    await enter(i);
    const viewer = page.locator('.pastureWindow canvas');
    await expect(viewer).toBeVisible();
    await expect
      .poll(() =>
        viewer.evaluate(
          (c: HTMLCanvasElement) =>
            c.getContext('2d')!.getImageData(300, 315, 1, 1).data[3],
        ),
      )
      .toBeGreaterThan(0);
    await click('Próximo animal');
    await expect(page.locator('.herdPicker')).toContainText('2 de 3');
    await click('Chamar grupo');
    await expect(page.locator('.penCare')).toContainText('O grupo ouviu');
    await click('Fazer carinho');
    await expect(page.locator('.penCare')).toContainText('Carinho recebido', {
      timeout: 15000,
    });
    await click('Alimentar · 1 ração (' + (10 - i) + ')');
    await expect(
      page.getByRole('button', { name: 'Comendo…', exact: true }),
    ).toBeDisabled();
    await click('Fechar');
  }
  await page.reload();
  await enter(0);
  await expect(page.locator('.penCare')).toContainText('1 ração (1)', {
    timeout: 10000,
  });
  await click('Ampliar vista');
  await expect(page.locator('.penCare')).toHaveClass(/near/);
  expect(errors).toEqual([]);
});
