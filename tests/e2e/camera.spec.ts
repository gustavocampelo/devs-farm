import { test, expect } from '@playwright/test';
for (const touch of [true, false]) {
  test(
    'arrastar não executa ações e o piso é destino · ' +
      (touch ? 'toque' : 'mouse'),
    async ({ browser, baseURL }) => {
      const page = await browser.newPage({
        viewport: { width: 1100, height: 850 },
        hasTouch: touch,
      });
      try {
        const click = (name: string) =>
          page.getByRole('button', { name, exact: true }).last().click();
        await page.goto(baseURL + '/?preview=1');
        await page.getByLabel('Nome da fazenda').fill('Sítio Estrela');
        await click('Pular tutorial');
        const field = page.locator('.field canvas');
        await expect(field).toHaveAttribute('aria-busy', 'false', {
          timeout: 12000,
        });
        await expect(page.locator('.summary')).toContainText('Sítio Estrela');
        await expect(
          page.getByRole('button', { name: 'Mover mapa' }),
        ).toHaveCount(0);
        await click('Loja');
        await click('Terreno');
        await page
          .locator('.slot')
          .filter({ hasText: 'Caminho' })
          .first()
          .click();
        await click('Colocar no campo · 10');
        if (touch) {
          const session = await page.context().newCDPSession(page);
          for (const [type, x] of [
            ['touchStart', 530],
            ['touchMove', 560],
            ['touchMove', 626],
            ['touchEnd', 0],
          ] as const) {
            await session.send('Input.dispatchTouchEvent', {
              type,
              touchPoints: x ? [{ x, y: 427 }] : [],
            });
          }
        } else {
          await page.mouse.move(530, 427);
          await page.mouse.down();
          await page.mouse.move(626, 427, { steps: 6 });
          await page.mouse.up();
        }
        await expect(page.locator('.hint')).toContainText('× 10');
        const tap = () =>
          touch ? page.touchscreen.tap(626, 427) : page.mouse.click(626, 427);
        await tap();
        await expect(page.locator('.hint')).toContainText('× 9');
        await click('Concluir');
        await tap();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await click('Mapa');
        const pin = page.locator('.atlas svg circle').first();
        await expect(pin).toHaveAttribute('cx', '42.5', { timeout: 8000 });
        await expect(pin).toHaveAttribute('cy', '42.5');
        await click('Fechar');
        await tap();
        await tap();
        await expect(
          page.getByRole('button', { name: 'Girar · A' }),
        ).toBeVisible();
        await page.reload();
        await expect(page.locator('.summary')).toContainText('Sítio Estrela');
      } finally {
        await page.close();
      }
    },
  );
}
