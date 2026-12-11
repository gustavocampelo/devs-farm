import type { Save } from './types';

export class Store {
  save: Save;
  private listeners = new Set<() => void>();
  constructor(save: Save) {
    this.save = save;
  }
  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  changed() {
    for (const listener of this.listeners) listener();
  }
}
