import { test, expect } from '@playwright/test';
import { lessons } from '../../src/content/guide';
test('guia acessível, índice, nome e retorno à fazenda', async ({ page }) => {
  test.setTimeout(75000);
  await page.goto('/?preview=1');
  const guide = page.getByRole('dialog', { name: 'Tutorial' });
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  await expect(guide).toBeVisible();
  await expect(page.locator('.summary')).toHaveCount(1);
  await expect(guide.locator('.farmHud')).toHaveAttribute('inert', '');
  await expect(guide.locator('.signOut')).toHaveCount(0);
  await guide.getByLabel('Nome da fazenda').fill('Sítio dos Ipês');
  await expect(guide.locator('.farmerTag strong')).toHaveText('Sítio dos Ipês');
  const index = guide.getByLabel('Ir para uma lição');
  for (const [width, height] of [
    [1280, 790],
    [390, 844],
    [320, 600],
    [720, 365],
  ] as const) {
    await page.setViewportSize({ width, height });
    await index.selectOption('0');
    await expect(guide.locator('.guideScene img')).toBeVisible();
    await expect(guide.locator('.guideNav')).toBeInViewport({ ratio: 1 });
    await expect(button('Pular tutorial')).toBeInViewport({ ratio: 1 });
    await expect(guide.locator('.guideBody')).toBeVisible();
    expect(await guide.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
    await page.waitForTimeout(360);
    await page.screenshot({
      path: test.info().outputPath('guia' + width + '.png'),
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await index.selectOption('8');
  await expect(guide.locator('h2')).toHaveText(lessons[8]![0]);
  await button('Voltar').click();
  await expect(guide.locator('h2')).toHaveText(lessons[7]![0]);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(450);
  await page.screenshot({ path: test.info().outputPath('pesca-guia.png') });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(guide.locator('.guideScene>canvas')).toBeVisible();
  await expect(guide.locator('.guideScene>img')).toBeHidden();
  await expect
    .poll(() =>
      guide
        .locator('.guideScene>canvas')
        .evaluate(
          (el: HTMLCanvasElement) =>
            el.getContext('2d')!.getImageData(200, 140, 1, 1).data[3],
        ),
    )
    .toBe(255);
  await button('Ativar animações').click();
  await expect(guide.locator('.guideScene>img')).toBeVisible();
  await button('Pular tutorial').click();
  await expect(guide).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.farmerTag strong')).toHaveText('Sítio dos Ipês');
  await expect(guide).toHaveCount(0);
  await button('Casa').click();
  await button('Tutorial').click();
  await expect(guide.getByLabel('Nome da fazenda')).toHaveCount(0);
  await index.selectOption(String(lessons.length - 1));
  await button('Concluir').click();
  await expect(guide).toHaveCount(0);
});
