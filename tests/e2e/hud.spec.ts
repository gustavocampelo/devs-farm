import { test, expect } from '@playwright/test';
test('retrato, barras e respawn seguro pelo menu do jogador', async ({
  page,
}) => {
  test.setTimeout(65000);
  const click = async (name: string) =>
    page.getByRole('button', { name, exact: true }).click();
  await page.goto('/?preview=1');
  await page.getByLabel('Nome da fazenda').fill('Sítio Estrela');
  await click('Pular tutorial');
  await expect(page.locator('.field canvas')).toHaveAttribute(
    'aria-busy',
    'false',
    { timeout: 12000 },
  );
  for (const [width, height] of [
    [1280, 760],
    [390, 844],
    [320, 640],
    [720, 365],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(420);
    await page.screenshot({
      path: test.info().outputPath('hud' + width + '.png'),
    });
    const tag = await page.locator('.farmerTag').boundingBox();
    const vila = await page.locator('.villageLink').boundingBox();
    expect(tag!.y + tag!.height).toBeLessThan(vila!.y);
    for (const sel of [
      '.farmerBadge',
      '.stamina',
      '.xpTrack',
      '.farmHud .signOut',
      '.farmDock nav button:last-child',
      '.fieldZoom button:last-child',
    ]) {
      await expect(page.locator(sel)).toBeInViewport({ ratio: 1 });
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.farmerBadge').click();
  await expect(page.getByRole('dialog', { name: 'Visual' })).toBeVisible();
  await click('Fechar');
  await page.locator('.xpTrack').click();
  await expect(page.getByRole('dialog', { name: 'Missões' })).toBeVisible();
  await click('Fechar');
  await page.locator('.stamina').click();
  await expect(page.locator('.queueEnergy')).toContainText('100 disponíveis');
  await click('Pausar fila');
  await click('Fechar');
  await click('Opções');
  await page.waitForTimeout(250);
  await page.screenshot({ path: test.info().outputPath('settings.png') });
  const help = page.locator('.installHelp');
  await expect(help.locator('p')).toBeHidden();
  await help.locator('summary').click();
  await expect(help.locator('p')).toBeVisible();
  await help.locator('summary').click();
  await click('Meus dados');
  await expect(page.locator('.rights')).toBeVisible();
  await click('Recolher');
  await click('Respawn');
  await expect(page.locator('.playerRescue')).toBeVisible();
  await expect(page.getByText('Zerar os canteiros')).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath('self.png') });
  await click('Cancelar');
  await click('Respawn');
  await click('Confirmar respawn');
  await expect(page.locator('.belt')).toContainText('plantação preservada');
  await page.reload();
  await page.locator('.stamina').click();
  await expect(page.getByRole('button', { name: 'Pausar fila' })).toBeVisible();
});
