import { test, expect } from '@playwright/test';
import { catalog } from '../../src/content/catalog';

test('o celeiro mostra a coleção toda e troca o acompanhante sem gastar itens', async ({
  page,
}) => {
  test.setTimeout(80000);
  const pets = catalog.filter((item) => item.category === 'pet');
  const inventory = Object.fromEntries(pets.map(({ id }) => [id, 1]));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/domain/engine.ts*', async (route) => {
    const response = await route.fetch();
    const body = (await response.text())
      .replace(
        /inventory:\s*\{/,
        'inventory:{...' + JSON.stringify(inventory) + ',',
      )
      .replace(/pet:\s*['"]['"]/, 'pet:"horse",riding:true')
      .replace(
        /objects:\s*\[\]/,
        'objects:[{id:"cows",itemId:"cattle",x:3,y:12,rotation:0,male:1,female:1,fed:Date.now()}]',
      );
    await route.fulfill({ response, body });
  });
  const click = (name: string) =>
    page
      .getByRole('button', { name, exact: true })
      .last()
      .click({ timeout: 9000 });
  const enter = async () => {
    await click('Casa');
    await click('Celeiro');
    await expect(page.locator('.petRow button')).toHaveCount(pets.length, {
      timeout: 10000,
    });
  };
  const current = page.locator('.petRow [data-following="true"]');
  await page.goto('/?preview=1');
  await click('Pular tutorial');
  await enter();
  await expect(current).toHaveText('Cavalo');
  await expect(page.locator('.floorPet')).toHaveCount(pets.length - 1);
  for (const item of pets.filter((p) => p.id !== 'horse'))
    await expect(
      page.locator('[data-pet="' + item.id + '"] image'),
    ).toHaveAttribute('href', /^data:image/);
  await page.screenshot({
    animations: 'disabled',
    path: test.info().outputPath('celeiro.png'),
  });
  await click('Pet Cachorro Pipoco');
  await click('Acompanhar');
  await expect(current).toHaveText('Pipoco');
  await page.screenshot({
    animations: 'disabled',
    path: test.info().outputPath('amigo.png'),
  });
  await click('Gato Novelo');
  await click('Acompanhar');
  await expect(current).toHaveText('Novelo');
  await click('Voltar ao campo');
  await expect(
    page.getByRole('button', { name: 'Montar', exact: true }),
  ).toHaveCount(0);
  await page.reload();
  await enter();
  await expect(current).toHaveText('Novelo');
  await click('Baias 1/2 →');
  await expect(page.locator('.floorPet')).toHaveCount(pets.length);
  await click('Baia de Boi');
  await expect(page.locator('.roomAction')).toContainText('Viveiro');
  await expect(page.locator('.followPet')).toHaveCount(0);
  await click('Pet Cavalo');
  await click('Acompanhar');
  await expect(current).toHaveText('Cavalo');
  await click('Descansar no celeiro');
  await expect(current).toHaveCount(0);
  await click('Editar');
  await expect(page.locator('.floorPet')).toHaveCount(0);
  await click('Cancelar');
  await expect(page.locator('.floorPet')).toHaveCount(pets.length);
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.screenshot({
    animations: 'disabled',
    path: test.info().outputPath('celeiro-pc.png'),
  });
  expect(errors).toEqual([]);
});
