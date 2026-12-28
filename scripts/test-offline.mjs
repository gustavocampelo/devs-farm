import { readFileSync } from 'node:fs';
import { lessons } from '../src/content/guide.ts';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';
// Serve the same production bundle under an older document revision first.
// The real worker must switch both open tabs without manual reloads.
let previous = true;
const server = await preview({
  plugins: [
    {
      name: 'previous-release',
      configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => {
          if (!previous) return next();
          const path = req.url?.split('?')[0];
          if (path === '/devs-farm/sw.js') {
            res.setHeader('Content-Type', 'text/javascript');
            res.end(
              readFileSync('dist/sw.js', 'utf8').replace(
                /"index.html",revision:"[^"]+"/,
                '"index.html",revision:"previous"',
              ),
            );
          } else if (
            path === '/devs-farm/' ||
            path === '/devs-farm/index.html'
          ) {
            res.setHeader('Content-Type', 'text/html');
            res.end(
              readFileSync('dist/index.html', 'utf8').replace(
                /name="farm-release" content="[0-9]+"/,
                'name="farm-release" content="1"',
              ),
            );
          } else next();
        });
      },
    },
  ],
  base: '/devs-farm/',
  preview: { port: 4287, host: '127.0.0.1', strictPort: true },
});
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext(),
    p = await ctx.newPage();
  await p.goto('http://127.0.0.1:4287/devs-farm/');
  await p.evaluate(() => navigator.serviceWorker.ready);
  const other = await ctx.newPage();
  await other.goto(p.url());
  const tabs = [p, other];
  const reloads = [0, 0];
  for (const [i, tab] of tabs.entries()) {
    await tab.getByRole('button', { name: /Entrar com o Google/ }).waitFor();
    assert.equal(
      await tab.locator('meta[name=farm-release]').getAttribute('content'),
      '1',
    );
    tab.on('framenavigated', (frame) => {
      if (frame === tab.mainFrame()) reloads[i]++;
    });
  }
  await ctx.setOffline(true);
  previous = false;
  await ctx.setOffline(false);
  for (const tab of tabs) {
    await tab.waitForFunction(
      () =>
        Number(document.querySelector('meta[name=farm-release]')?.content) > 1,
      null,
      { timeout: 20000 },
    );
    await tab.getByRole('button', { name: /Entrar com o Google/ }).waitFor();
    assert.equal(
      await tab.evaluate(
        async () => !!(await navigator.serviceWorker.ready).waiting,
      ),
      false,
    );
  }
  await p.waitForTimeout(3400);
  assert.deepEqual(reloads, [1, 1]);
  await other.close();
  console.log('Troca automática em duas abas, uma recarga por aba');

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
