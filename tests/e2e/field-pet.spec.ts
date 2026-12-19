import { test, expect } from '@playwright/test';
test('o pet explora o campo, volta para a bola e respeita a preferência de movimento', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/domain/engine.ts*', async (route) => {
    const response = await route.fetch();
    const body = (await response.text())
      .replace(/inventory:\s*\{/, "inventory:{'pet-0':1,")
      .replace(/pet:\s*['"]['"]/, "pet:'pet-0'");
    await route.fulfill({ response, body });
  });
  await page.goto('/?preview=1');
  await page.getByRole('button', { name: 'Pular tutorial' }).click();
  const game = page.locator('.field canvas');
  await expect(game).toHaveAttribute('data-companion', /walk|butterfly/, {
    timeout: 12000,
  });
  await page.getByRole('button', { name: 'Brincar com o pet' }).click();
  await expect(game).toHaveAttribute('data-companion', 'ball', {
    timeout: 8000,
  });
  await page.screenshot({ path: test.info().outputPath('campo.png') });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(game).toHaveAttribute('data-companion', 'idle', {
    timeout: 7500,
  });
  expect(errors).toEqual([]);
});
test('privacidade, autoria e termos são acessíveis sem login', async ({
  page,
}) => {
  await page.goto('/');
  const terms = page.getByRole('link', { name: 'termos de uso' });
  await expect(terms).toHaveAttribute('href', '/privacidade.html#termos');
  await page.goto('/privacidade.html');
  await expect(page.getByRole('main')).toContainText('Gustavo Campelo');
  await expect(page.locator('#direitos')).toContainText('exclusão');
  await expect(page.locator('#termos')).toHaveText('Termos de uso');
});
