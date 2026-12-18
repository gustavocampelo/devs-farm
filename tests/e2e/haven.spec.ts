import { test, expect } from '@playwright/test';
test('casa, edição no celeiro e passeio com o cavalo', async ({ page }) => {
  // This tour waits for several animated room changes and a full reload.
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?preview=1');
  const click = async (name: string) =>
    page
      .getByRole('button', { name, exact: true })
      .filter({ visible: true })
      .last()
      .click({ timeout: 6500 });
  await click('Pular tutorial');
  await click('Casa');
  await click('Entrar na casa');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const actor = page.locator('.resident');
  await expect(actor).toHaveAttribute('data-cell', '5,4');
  await page.getByRole('button', { name: 'Espaço 5 5', exact: true }).click();
  await expect(actor).toHaveAttribute('data-cell', '4,4');
  await expect(actor).toHaveAttribute('data-walking', 'false');
  await page.keyboard.press('ArrowLeft');
  await expect(actor).toHaveAttribute('data-cell', '3,4');
  await page.locator('polygon[aria-label="Cama"]').press('Enter');
  await expect(actor).toHaveAttribute('data-walking', 'true');
  await expect(page.getByRole('button', { name: 'Dormir' })).toHaveCount(0);
  await expect(actor).toHaveAttribute('data-walking', 'false');
  await expect(actor).toHaveAttribute('data-cell', /^(0,1|1,0)$/);

  await click('Dormir');
  await expect(page.getByRole('status')).toContainText('Bom dia');
  await page.locator('.pieces').getByText('Fogão').click();
  await expect(page.getByText(/Rabanete assado/)).toBeDisabled();
  await click('Casa');
  await click('Celeiro');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.locator('.pieces').getByText('Luminária').click();
  await click('Apagar luz');
  await expect(page.locator('.room')).toHaveClass(/night/);
  await click('Acender luz');
  await click('Editar');
  await page.locator('.pieces').getByText('Feno').click();
  await click('Girar à direita');
  await click('Direita');
  await click('Confirmar');
  await expect(page.getByRole('status')).toContainText('Decoração salva');
  await click('Casa');
  await click('Montaria');
  const preview = page.locator('.stud canvas');
  for (const [index, label] of [
    'Respirar',
    'Trotar',
    'Pastar',
    'Pata',
    'Cabeça',
  ].entries()) {
    await click(label);
    await expect
      .poll(async () =>
        Math.floor(Number(await preview.getAttribute('data-frame')) / 12),
      )
      .toBe(index);
  }
  await click('Crina 5');
  await click('Comprar e acompanhar · 100 moedas');
  await click('Montar');
  await expect(page.locator('.stud')).toContainText('Montado');
  await click('Fechar');
  await page.mouse.click(232, 451);
  await page.waitForTimeout(900);
  await click('Desmontar');
  await expect(
    page.getByRole('button', { name: 'Montar', exact: true }),
  ).toBeVisible();
  await page.reload();
  await click('Casa');
  await click('Celeiro');
  const hay = page.locator('polygon[aria-label="Feno"]');
  await expect(hay).toHaveAttribute('data-cell', '1,0');
  await expect(hay).toHaveAttribute('data-turn', '1');
  await click('Casa');
  await click('Montaria');
  await expect(page.getByRole('button', { name: 'Crina 5' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('.stud')).toContainText('Acompanhando');
  expect(errors).toEqual([]);
});
