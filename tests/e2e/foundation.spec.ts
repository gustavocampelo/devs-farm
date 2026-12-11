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
