import { lessons } from '../../src/content/guide';
import { test, expect } from '@playwright/test';
test('a fila planta e rega, a mochila vende após a colheita', async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/?preview=1');
  await page.getByText('Pular tutorial').click();
  await page.getByText('Casa', { exact: true }).click();
  await page.getByText('Canteiro · 1 × 1').click();
  await page.locator('.field canvas').waitFor();
  await page.waitForTimeout(1250);
  const box = page.viewportSize()!;
  await page.mouse.click(box.width / 2 - 12, box.height / 2 + 1);
  await page.getByRole('button', { name: 'Concluir' }).click();
  await page.getByText('Toque ou arraste sobre os canteiros').waitFor();
  await page.locator('.field canvas').waitFor();
  await page.getByText('Mapa', { exact: true }).click();
  const plot = page.locator('article').filter({ hasText: 'Canteiro 1 ·' });
  for (const name of ['Arar', 'Plantar', 'Regar'])
    await plot.getByText(name, { exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByText('Fila 0', { exact: true })).toBeVisible({
    timeout: 20000,
  });
  await page.clock.install();
  await page.reload();
  await page.getByText('Mapa', { exact: true }).click();
  await expect(plot).toContainText(/\d+s/);
  await expect(page.locator('.summary')).toContainText('97 / 100');
  await page.clock.fastForward(301000);
  await plot.getByText('Colher', { exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByText('Fila 0', { exact: true })).toBeVisible({
    timeout: 10000,
  });
  await page.getByText('Mochila', { exact: true }).click();
  await page.getByRole('button', { name: 'Colheita', exact: true }).click();
  await page.getByText('Vender 1 · 9 moedas').click();
  await expect(page.getByRole('dialog').getByRole('status')).toContainText(
    'Vendeu 1',
  );
  await page.keyboard.press('Escape');
  await expect(page.locator('.summary')).toContainText('259 moedas');
});
test('toque isométrico seleciona o lote sob o dedo', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?preview=1');
  await page.getByText('Pular tutorial').click();
  await page.getByText('Casa', { exact: true }).click();
  await page.getByText('Canteiro · 1 × 1').click();
  await page.locator('.field canvas').waitFor();
  await page.waitForTimeout(1250);
  const box = page.viewportSize()!;
  await page.mouse.click(box.width / 2 - 12, box.height / 2 + 1);
  await page.getByRole('button', { name: 'Concluir' }).click();
  await page.getByText('Toque ou arraste sobre os canteiros').waitFor();
  await page.locator('.field canvas').waitFor();
  await page.waitForTimeout(1500);
  await page.mouse.click(183, 423);
  await expect(page.getByText('Fila 1', { exact: true })).toBeVisible({
    timeout: 2500,
  });
  await page.getByText('Fila 1', { exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Arar');
});
test('guia, construção do lago, álbum e reabertura do tutorial', async ({
  page,
}) => {
  await page.setViewportSize({ width: 420, height: 860 });
  await page.goto('/?preview=1');
  const click = (text: string) => page.getByText(text, { exact: true }).click();
  for (let i = 0; i < lessons.length; i++) {
    await expect(page.getByRole('dialog').locator('img')).toHaveJSProperty(
      'complete',
      true,
    );
    await expect
      .poll(() =>
        page
          .getByRole('dialog')
          .locator('img')
          .evaluate((el) => (el as HTMLImageElement).naturalWidth),
      )
      .toBe(560);
    await expect(page.locator('.lesson h2')).toHaveText(lessons[i]![0]);
    await click(i === lessons.length - 1 ? 'Começar' : 'Próximo');
  }
  await click('Casa');
  await click('Lago · 4 × 4 (1)');
  await expect(page.locator('.field canvas')).toHaveAttribute(
    'aria-busy',
    'false',
    { timeout: 10000 },
  );
  await page.mouse.click(246, 505);
  await expect(page.getByText('Escolha o local', { exact: false })).toHaveCount(
    0,
  );
  await click('Mapa');
  await click('Pescar · 5 peixes');
  // Wait for the walk to the pier, cast and saved catch, as in pond.spec.ts.
  await expect(page.getByText('Pescar · 4 peixes')).toBeEnabled({
    timeout: 12500,
  });
  await click('Fechar ×');
  await click('Casa');
  await click('Álbum');
  await expect(page.getByText(/moedas por peixe/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await click('Casa');
  await click('Tutorial');
  await click('Pular tutorial');
  await click('Visual');
  await expect(page.locator('aside canvas')).toBeVisible();
});
