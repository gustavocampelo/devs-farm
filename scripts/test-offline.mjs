import { lessons } from '../src/content/guide.ts';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';
const server = await preview({
  base: '/devs-farm/',
  preview: { port: 4287, host: '127.0.0.1', strictPort: true },
});
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext(),
    p = await ctx.newPage();
  await p.goto('http://127.0.0.1:4287/devs-farm/');
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload();
  await p.waitForFunction(
    () => navigator.serviceWorker.controller !== null,
    {},
    { timeout: 5000 },
  );
  console.log(
    await p.evaluate(async () => [
      location.href,
      await caches.keys(),
      navigator.serviceWorker.controller.scriptURL,
    ]),
  );
  await ctx.setOffline(true);
  await p.reload();
  await p
    .getByRole('button', { name: /Entrar com o Google/ })
    .waitFor({ timeout: 5000 });
  const files = await p.evaluate(
    async (movies) =>
      Promise.all(
        [
          'valley/harvest.png',
          'valley/stable.webp',
          'valley/habitats.webp',
          'valley/shoal.webp',
          'valley/kit.webp',
          'valley/lagoon.webp',
          ...['grove', 'grounds', 'land', 'produce', 'sprouts', 'finishes'].map(
            (n) => 'valley/' + n + '.webp',
          ),
          'valley/hayloft.webp',
          'valley/decor.png',
          'assets/font.xml',
          'assets/pet-0.png',
          ...movies,
          'assets/barn.png',
        ].map(async (file) => (await fetch('./' + file)).status),
      ),
    lessons.map((_, i) => 'valley/guide' + i + '.gif'),
  );
  assert.ok(files.every((status) => status === 200));
  console.log('Offline shell OK', files.length);
} finally {
  await browser.close();
  server.httpServer.close();
}
