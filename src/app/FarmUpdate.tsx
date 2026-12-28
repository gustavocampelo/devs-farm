import { useEffect, useState, type RefObject } from 'react';
import type { Valley } from '../game/Valley';
import type { Runtime } from '../sync/runtime';
import { nextRelease } from '../services/updates';
import './update.css';

export function FarmUpdate({
  r,
  scene,
  blocked,
}: {
  r?: Runtime;
  scene?: RefObject<Valley | null>;
  blocked: boolean;
}) {
  const [ready, announce] = useState(false);
  const [retry, waiting] = useState(false);
  useEffect(() => {
    let active = true;
    void nextRelease.then(() => {
      if (active) announce(true);
    });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!ready || blocked || r?.switched) return;
    let active = true,
      checking = false,
      timer = 0;
    let lastInput = performance.now();
    const pointers = new Set<number>();
    function idle() {
      const v = scene?.current;
      return (
        active &&
        !document.hidden &&
        !pointers.size &&
        navigator.onLine &&
        performance.now() - lastInput >= 2500 &&
        (!scene ||
          (v &&
            !v.busy &&
            !v.moving &&
            !v.settling &&
            !v.placing &&
            !v.trip &&
            !v.entering &&
            !v.controls.place))
      );
    }
    function touch(event: PointerEvent) {
      if (event.type === 'pointerdown') pointers.add(event.pointerId);
      else pointers.delete(event.pointerId);
      restart();
    }
    function reset() {
      pointers.clear();
      restart();
    }
    function restart() {
      lastInput = performance.now();
    }
    async function apply() {
      if (checking || !idle()) return;
      checking = true;
      try {
        const saved = !r || (await r.readyForUpdate());
        if (!active) return;
        if (saved && idle()) {
          window.clearInterval(timer);
          scene?.current?.scene.pause();
          const app = document.querySelector<HTMLElement>('#app');
          if (app) app.inert = true;
          location.reload();
          return;
        }
        waiting(!saved);
      } catch {
        if (active) waiting(true);
      } finally {
        checking = false;
      }
    }
    const events = ['pointerdown', 'pointerup', 'pointercancel'] as const;
    for (const event of events) window.addEventListener(event, touch, true);
    window.addEventListener('blur', reset);
    window.addEventListener('keydown', restart, true);
    document.addEventListener('visibilitychange', reset);
    timer = window.setInterval(apply, retry ? 10000 : 500);
    return () => {
      active = false;
      window.clearInterval(timer);
      for (const event of events)
        window.removeEventListener(event, touch, true);
      window.removeEventListener('blur', reset);
      window.removeEventListener('keydown', restart, true);
      document.removeEventListener('visibilitychange', reset);
    };
  }, [ready, blocked, r, scene, retry, r?.switched]);
  if (!ready || r?.switched) return null;
  return (
    <div className="farmUpdate" role="status">
      <span aria-hidden>✦</span>
      {blocked
        ? 'Nova versão ao voltar ao campo'
        : retry
          ? 'Aguardando o salvamento para atualizar…'
          : 'Nova versão pronta. Atualizando na próxima pausa…'}
    </div>
  );
}
