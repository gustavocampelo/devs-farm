import { test, expect } from '@playwright/test';
for (const width of [360, 1024]) {
  test(
    'compra em lote, filtro, troca de menu e plantio em ' + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 760 });
      await page.goto('/?preview=1');
      await page.getByText('Pular tutorial').click();
      const dialog = page.getByRole('dialog');
      const btn = (name: string) =>
        dialog.getByRole('button', { name, exact: true });
      await page.getByRole('button', { name: 'Loja', exact: true }).click();
      await dialog.getByLabel('Quantidade', { exact: true }).fill('3');
      await btn('Comprar 3 · 15 moedas').click();
      await expect(dialog.getByRole('status')).toContainText('Comprou 3');
      await btn('Mochila').click();
      await expect(dialog).toContainText('15 na mochila');

      await dialog.getByLabel('Buscar itens').fill('racao');
      await expect(dialog.locator('.slot')).toHaveCount(1);
      await expect(dialog).toContainText('Ração de campo');
      await dialog.getByLabel('Buscar itens').fill('xpto');
      await btn('Limpar filtros').click();
      await dialog.getByLabel('Buscar itens').fill('rabanete');
      await btn('Plantar Rabanete').click();
      await expect(dialog).toHaveCount(0);
      await expect(page.locator('.hint')).toContainText('15 sementes');
      await page.reload();
      await expect(page.locator('.summary')).toContainText('235 moedas');
    },
  );
}
test('visual, loja, mochila e equipamento preservam a peça selecionada', async ({
  page,
}) => {
  await page.goto('/?preview=1');
  await page.getByText('Pular tutorial').click();
  await page.getByRole('button', { name: 'Visual', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Tom 3', exact: true }).click();
  await expect(
    dialog.getByRole('button', { name: 'Tom 3', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await dialog.getByText('Trança', { exact: true }).click();
  await expect(dialog.locator('h2')).toHaveText('Trança');
  await dialog.getByText('Comprar 1 · 90 moedas').click();
  await dialog.getByRole('button', { name: 'Mochila', exact: true }).click();
  await dialog.getByText('Vestir', { exact: true }).click();
  await expect(dialog.getByText('Em uso')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

for (const width of [320, 1024]) {
  test(
    'sair pelo topo e manter a sessão encerrada em ' + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 740 });
      await page.goto('/');
      const button = (name: string) =>
        page.getByRole('button', { name, exact: true });
      await button('Entrar com o Google').click();
      await button('Pular tutorial').click();
      await expect(button('Sair')).toBeInViewport({ ratio: 1 });
      await button('Sair').click();
      await button('Cancelar').click();
      await button('Opções').click();
      await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Sair', exact: true })
        .click();
      await button('Cancelar').click();
      await expect(page.getByRole('dialog', { name: 'Opções' })).toBeVisible();
      await button('Fechar').click();
      await button('Sair').click();
      await button('Confirmar saída').click();
      await expect(button('Entrar com o Google')).toBeVisible();
      await page.reload();
      await expect(button('Entrar com o Google')).toBeVisible();
    },
  );
}

test('ferramentas e menus têm arte própria e a loja respeita movimento reduzido', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 660 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?preview=1');
  await page.getByText('Pular tutorial').click();
  const belt = page.locator('.belt .tools button, .belt nav button');
  await expect(belt).toHaveCount(13);
  const atlas = await belt
    .locator('.kitIcon')
    .evaluateAll((icons) =>
      icons.map((icon) => getComputedStyle(icon).backgroundPosition),
    );
  expect(new Set(atlas).size).toBe(13);
  for (const name of ['Arar', 'Plantar', 'Regar', 'Colher', 'Andar']) {
    const button = page.getByRole('button', { name, exact: true });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(button.locator('.kitIcon')).toHaveCSS(
      'animation-name',
      'none',
    );
  }
  await page.getByRole('button', { name: 'Loja', exact: true }).click();
  await expect(page.locator('.stock .filters [data-icon]')).toHaveCount(9);
  await expect(page.locator('.slot [data-icon=lock]').first()).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Comprar 1 · 5 moedas' }),
  ).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.stock .itemView > .pixel')).toHaveCSS(
    'animation-name',
    'none',
  );
  expect(
    await page
      .locator('.ledger')
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
});

test('categorias por toque, rotação da tela e provador sem sobreposição', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?preview=1');
  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).last().click();
  await click('Pular tutorial');
  await click('Loja');
  const strip = page.getByRole('group', { name: 'Categorias' });
  await click('Próximos · Categorias');
  await expect(strip.locator('.filters')).not.toHaveJSProperty('scrollLeft', 0);
  await click('Anteriores · Categorias');
  await expect(strip.locator('.filters')).toHaveJSProperty('scrollLeft', 0);
  await page.setViewportSize({ width: 720, height: 365 });
  await expect(
    page.getByRole('button', { name: 'Comprar 1 · 5 moedas' }),
  ).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 1280, height: 790 });
  await expect(strip.locator('.pageStrip:visible')).toHaveCount(0);
  await click('Fechar');
  await click('Visual');
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 780 });
    const portrait = await page.locator('.dressing .portrait').boundingBox();
    const motion = await page
      .getByRole('group', { name: 'Movimento do fazendeiro' })
      .boundingBox();
    expect(
      portrait!.x + portrait!.width <= motion!.x ||
        portrait!.y + portrait!.height <= motion!.y,
    ).toBe(true);
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.veil>[data-menu]')).toHaveCSS(
    'transition-duration',
    '0s',
  );
});
