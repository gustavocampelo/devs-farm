import type { FarmScene } from '../game/FarmScene';
import type { Store } from '../core/store';
import type { Save } from '../core/types';

declare global {
  interface Window {
    __DEVS_TEST?: {
      snapshot: () => Save;
      point: (x: number, y: number) => { x: number; y: number };
      ready: () => boolean;
    };
  }
}
export function installTestHarness(scene: FarmScene, store: Store) {
  window.__DEVS_TEST = {
    snapshot: () => structuredClone(store.save),
    ready: () => Boolean(scene.farmer),
    point: (x, y) => {
      const camera = scene.cameras.main;
      const bounds = scene.game.canvas.getBoundingClientRect();
      return {
        x: bounds.left + (x - camera.worldView.x) * camera.zoom,
        y: bounds.top + (y - camera.worldView.y) * camera.zoom,
      };
    },
  };
}
