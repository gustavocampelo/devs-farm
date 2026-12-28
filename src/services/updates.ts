// Only compare the document served by the active worker. A network deploy can
// become visible before all its sprites and scripts have finished installing.
const interval = 180_000;
const stamp = /<meta name="farm-release" content="(\d+)"/;
const release = Number(
  document.querySelector<HTMLMetaElement>('meta[name="farm-release"]')?.content,
);

export const nextRelease = new Promise<void>((ready) => {
  if (!import.meta.env.PROD || !release) return;
  const scope = new URL(import.meta.env.BASE_URL, location.origin);
  const workers = navigator.serviceWorker;
  let registered = false,
    done = false,
    checking = false,
    lastCheck = 0;
  async function compare() {
    if (done) return;
    const active = workers?.controller;
    if (workers && !active) return;
    if (active && active.state !== 'activated') {
      if (active.state === 'activating')
        active.addEventListener('statechange', compare, { once: true });
      return;
    }
    try {
      const response = await fetch(new URL('index.html', scope), {
        cache: 'no-store',
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) return;
      const installed = Number(stamp.exec(await response.text())?.[1]);
      if (installed > release && active === workers?.controller && !done) {
        done = true;
        clearInterval(timer);
        workers?.removeEventListener('controllerchange', compare);
        window.removeEventListener('pageshow', check);
        window.removeEventListener('focus', check);
        window.removeEventListener('online', reconnect);
        document.removeEventListener('visibilitychange', check);
        ready();
      }
    } catch {
      /* The current version remains playable while offline. */
    }
  }
  async function check() {
    if (
      done ||
      checking ||
      document.hidden ||
      !navigator.onLine ||
      Date.now() - lastCheck < 15000
    )
      return;
    checking = true;
    lastCheck = Date.now();
    try {
      if (workers) {
        const registration = registered
          ? await workers.getRegistration(scope.href)
          : undefined;
        if (!registration || registration.scope !== scope.href) {
          await workers.register(new URL('sw.js', scope), {
            scope: scope.href,
            updateViaCache: 'none',
          });
          registered = true;
        } else if (!registration.installing) {
          await registration.update();
        }
      }
    } catch {
      /* Retry when the connection returns or on the next check. */
    } finally {
      checking = false;
    }
    await compare();
  }
  function reconnect() {
    lastCheck = 0;
    void check();
  }
  const timer = window.setInterval(check, interval);
  workers?.addEventListener('controllerchange', compare);
  window.addEventListener('focus', check);
  window.addEventListener('pageshow', check);
  window.addEventListener('online', reconnect);
  document.addEventListener('visibilitychange', check);
  void check();
});
