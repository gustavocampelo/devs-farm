import { test, expect } from '@playwright/test';

for (const width of [360, 390, 430, 768, 1024, 1280, 1920, 2560]) {
  test(`fundação responsiva em ${width}px`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Devs Farm',
    );
    await expect(
      page.getByRole('button', { name: 'Entrar com o Google' }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    expect(errors).toEqual([]);
  });
}

test('abertura animada com pausa, privacidade e movimento reduzido', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const sky = page.locator('.horizon');
  await expect(sky.locator('img')).toHaveJSProperty('naturalWidth', 1672);
  await expect(sky).toHaveCSS('animation-play-state', 'running');
  await page.getByRole('button', { name: 'Pausar animação' }).click();
  await expect(sky).toHaveCSS('animation-play-state', 'paused');
  await page.getByRole('button', { name: 'Privacidade e informações' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Voltar' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.getByRole('button', { name: 'Retomar animação' }).click();
  await expect(sky).toHaveCSS('animation-play-state', 'running');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(sky).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.pauseSky')).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Entrar com o Google' }),
  ).toBeInViewport();
});
