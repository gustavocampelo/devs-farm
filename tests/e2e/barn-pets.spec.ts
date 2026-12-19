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
  await expect(page.locator('.floorPet')).toHaveCount(pets.length);
  for (const item of pets)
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
  await click('Brincar de bola');
  await expect(page.locator('.resident')).toHaveAttribute('data-pose', 'play');
  await expect(page.locator('.petBall[data-player="true"]')).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator('.petBall[data-player="true"]')
        .evaluate((el) =>
          el.getAnimations().some((a) => a.playState === 'running'),
        ),
    )
    .toBe(true);
  await page.screenshot({ path: test.info().outputPath('bola.png') });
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
  const moving = page.locator('.floorPet[data-mood="walk"]');
  await expect(moving.first()).toBeVisible({ timeout: 8000 });
  await expect(
    page.locator('.petBall[data-player="false"]').first(),
  ).toBeVisible({ timeout: 30000 });
  await page.screenshot({ path: test.info().outputPath('dupla.png') });
  const sleeping = page.locator('.floorPet[data-mood="sleep"]').first();
  await expect(sleeping).toBeVisible({ timeout: 30000 });
  await expect(sleeping.locator('.napMarks')).toBeVisible();
  const pet = await sleeping.getAttribute('data-pet');
  await page.screenshot({ path: test.info().outputPath('soneca.png') });
  await page.locator('.petRow [data-id="' + pet + '"]').click();
  const called = page.locator('.floorPet[data-pet="' + pet + '"]');
  await expect(called).toHaveAttribute('aria-pressed', 'true');
  await expect(called).toHaveAttribute('data-mood', 'idle');
  await expect(called.locator('.napMarks')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('as poses de soneca dos nove pets cabem dentro dos quadros do celeiro', async ({
  page,
}) => {
  await page.goto('/');
  const clipped = await page.evaluate(async () => {
    const source = '/src/game/';
    const { drawHorse } = await import(source + 'horse.ts');
    const { drawAnimal } = await import(source + 'companion.ts');
    const { defaultTack } = await import('/src/' + 'domain/haven.ts');
    const { frameSize: w } = await import(source + 'animals.ts');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = w;
    const c = canvas.getContext('2d', { willReadFrequently: true })!;
    const bad: string[] = [];
    for (const kind of [
      'dog',
      'cat',
      'frog',
      'rabbit',
      'pig',
      'chick',
      'duck',
      'goat',
      'horse',
    ]) {
      for (let frame = 60; frame < 96; frame++) {
        c.clearRect(0, 0, w, w);
        c.save();
        c.translate(w / 2, Math.round(w * 0.92));
        if (kind === 'horse') drawHorse(c, frame, defaultTack);
        else drawAnimal(c, kind, frame);
        c.restore();
        const data = c.getImageData(0, 0, w, w).data;
        const alpha = (x: number, y: number) => data[(x + y * w) * 4 + 3];
        for (let i = 0; i < w; i++)
          if (
            alpha(0, i) ||
            alpha(i, 0) ||
            alpha(w - 1, i) ||
            alpha(i, w - 1)
          ) {
            bad.push(kind + ' ' + frame);
            break;
          }
      }
    }
    return bad;
  });
  expect(clipped).toEqual([]);
});
