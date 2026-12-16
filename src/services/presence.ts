import { mock, supabase } from './auth';

export function trackPresence() {
  const client = supabase;
  if (mock || !client) return;
  let pending = false;
  let last = 0;
  async function ping() {
    if (
      document.hidden ||
      !navigator.onLine ||
      pending ||
      Date.now() - last < 30000
    )
      return;
    pending = true;
    try {
      const { error } = await client!.rpc('farm_presence', {});
      if (!error) last = Date.now();
    } catch {
      // Presence is optional. Never queue a signal for later playback.
    } finally {
      pending = false;
    }
  }
  void ping();
  const timer = window.setInterval(ping, 60000);
  document.addEventListener('visibilitychange', ping);
  window.addEventListener('online', ping);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', ping);
    window.removeEventListener('online', ping);
  };
}
