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
  console.log(
    'Offline shell OK',
    await p.evaluate(async () => (await fetch('./valley/harvest.png')).status),
  );
} finally {
  await browser.close();
  server.httpServer.close();
}
