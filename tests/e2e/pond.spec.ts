import { expect, test } from '@playwright/test';

test('o lago anima a água, bloqueia o segundo arremesso e registra uma única captura', async ({
  page,
}) => {
  test.setTimeout(45000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.setViewportSize({ width: 1120, height: 836 });
  await page.route('**/domain/engine.ts*', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      /objects:\s*\[\]/,
      'objects:[{id:"fishpond",itemId:"lake",rotation:0,x:8,y:8}]',
    );
    await route.fulfill({ response, body });
  });
  const button = (name: string | RegExp) =>
    page.getByRole('button', { name, exact: typeof name === 'string' }).last();
  await page.goto('/?preview=1');
  await button('Pular tutorial').click();
  const field = page.locator('.field canvas');
  await expect(field).toHaveAttribute('aria-busy', 'false', { timeout: 10000 });
  await field.dblclick({ position: { x: 551, y: 512 } });
  const pond = page.getByLabel('Pesca no lago');
  const sample = () =>
    pond.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  const frame = await sample();
  await expect.poll(sample).not.toBe(frame);
  await button(/Pescar · 5/).click();
  await expect(button(/Pescar ·/)).toBeDisabled();
  await expect(button(/Girar ·/)).toBeDisabled();
  await expect(page.locator('.pier')).toContainText('Lambari', {
    timeout: 12500,
  });
  await expect(button(/Pescar · 4/)).toBeEnabled();
  await button('Fechar').click();
  await button('Casa').click();
  await button('Álbum').click();
  await expect(page.locator('.catchTotal')).toContainText('1 de 6 espécies');
  await expect(page.locator('.catchTotal')).toContainText('5 moedas');
  await expect(page.locator('.anglerBook article')).toHaveCount(6);
  expect(errors).toEqual([]);
});
test('posturas mudam com a mobília, o preparo e a volta ao chão', async ({
  page,
}) => {
  test.setTimeout(45000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/domain/engine.ts*', async (route) => {
    const response = await route.fetch();
    const body = (await response.text())
      .replace(/inventory:\s*\{/, 'inventory:{"product:radish":2,')
      .replace('energy: 100', 'energy: 70');
    await route.fulfill({ response, body });
  });
  const click = (name: string | RegExp) =>
    page
      .getByRole('button', { name, exact: typeof name === 'string' })
      .last()
      .click({ timeout: 8500 });
  const select = (name: string) =>
    page.locator('.pieces').getByText(name, { exact: true }).click();
  const actor = page.locator('.resident');
  await page.goto('/?preview=1');
  await click('Pular tutorial');
  await click('Casa');
  await click('Entrar na casa');
  await select('Sofá');
  await click('Sentar');
  await expect(actor).toHaveAttribute('data-pose', 'sit');
  await click('Levantar');
  await expect(actor).toHaveAttribute('data-pose', 'idle');
  await select('Cama');
  await click('Deitar');
  await expect(actor).toHaveAttribute('data-pose', 'sleep');
  await expect(page.locator('.quilt')).toBeVisible();
  await click('Levantar');
  await select('Fogão');
  await click(/Rabanete assado/);
  await expect(actor).toHaveAttribute('data-pose', 'cook');
  await expect(actor).toHaveAttribute('data-pose', 'taste');
  await expect(page.getByText(/Rabanete assado · 1 na mochila/)).toBeVisible();
  await select('Estante');
  await click('Ler diário da fazenda');
  await expect(actor).toHaveAttribute('data-pose', 'read');
  await click('Editar');
  await expect(actor).toHaveAttribute('data-pose', 'idle');
  expect(errors).toEqual([]);
});
