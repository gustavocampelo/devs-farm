import { test, expect } from '@playwright/test';
test('provador anima as ações com a roupa equipada e preserva a escolha', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?preview=1');
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true }).last();
  await button('Pular tutorial').click();
  await button('Visual').click();
  const dialog = page.getByRole('dialog');
  const canvas = dialog.locator('.portrait canvas');
  for (const [action, n] of [
    ['Andar', 1],
    ['Plantar', 3],
    ['Regar', 4],
    ['Colher', 5],
    ['Pescar', 8],
    ['Cavalgar', 9],
  ] as const) {
    await dialog.getByRole('button', { name: action, exact: true }).click();
    await expect(canvas).toHaveAttribute('data-motion', String(n));
    const frame = () =>
      canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
    const first = await frame();
    await expect.poll(frame).not.toBe(first);
  }
  await button('Visual clássico').click();
  await button('Acessório').click();
  await expect(
    dialog.locator('.slot').filter({ hasText: 'Óculos' }),
  ).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});
test('todas as folhas de móveis têm frente e verso carregáveis na PWA', async ({
  page,
}) => {
  await page.goto('/?preview=1');
  const bad = await page.evaluate(async () => {
    const missing: string[] = [];
    for (const name of ['heirloom', 'oak', 'garden', 'craft'])
      for (const side of ['', '-rear']) {
        const atlas = new Image();
        atlas.src = '/valley/' + name + side + '.webp';
        await atlas.decode();
        const board = document.createElement('canvas');
        board.width = atlas.width;
        board.height = atlas.height;
        const ctx = board.getContext('2d', { willReadFrequently: true })!;
        ctx.drawImage(atlas, 0, 0);
        for (let y = 0; y < 4; y++)
          for (let x = 0; x < (name === 'heirloom' ? 4 : 5); x++) {
            const pixels = ctx.getImageData(x * 160, y * 160, 160, 160).data;
            let opaque = 0;
            for (let n = 3; n < pixels.length; n += 4)
              if (pixels[n]! > 128) opaque++;
            if (opaque < 500 || opaque > 24000)
              missing.push(name + side + x + ',' + y);
          }
      }
    return missing;
  });
  expect(bad).toEqual([]);
});
