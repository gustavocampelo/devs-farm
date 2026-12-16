import { apply, energy, interactionPath, reserved } from './engine';
import type { State, Payload } from './state';

export const actionMs = 3000;
export const walkSpeed = (mounted: boolean) => (mounted ? 0.218 : 0.156);
export const stepDistance = Math.hypot(32, 16);
export type Progress = { id: string; remaining: number };
// Replay only queued work, with its original order and the same validations
// as foreground commands. Wall time is supplied by the synchronized clock.
export function advanceQueue(
  start: State,
  from: number,
  until: number,
  progress?: Progress,
) {
  let state = start,
    at = Math.max(from, start.lastClock);
  const commands: { at: number; payload: Payload }[] = [];
  const speed = walkSpeed(state.pet === 'horse' && !!state.riding);
  while (
    !state.paused &&
    state.tasks.length &&
    at <= until &&
    commands.length < 100
  ) {
    const task = state.tasks[0]!;
    const current = progress?.id === task.id ? progress : undefined;
    let payload: Payload;
    if (task.status === 'executing') {
      at = Math.max(
        at,
        (task.startedAt ?? at) + actionMs,
        current ? from + current.remaining : 0,
      );
      payload = { type: 'complete', id: task.id };
    } else {
      const path = interactionPath(state, task);
      const position = path.at(-1);
      if (!position) break;
      const walking =
        current?.remaining ??
        Math.ceil(((path.length - 1) * stepDistance) / speed);
      at = Math.max(at, task.queuedAt) + walking;
      if (!task.reserved) {
        const en = energy(state, at),
          missing = reserved(state) + task.cost - en.value;
        if (missing > 0) at = en.updatedAt + missing * 18000;
      }
      payload = { type: 'begin', id: task.id, position };
    }
    if (at > until) break;
    try {
      state = apply(state, payload, at);
    } catch {
      break;
    } // A blocked or invalid task needs the normal foreground handling.
    commands.push({ at, payload });
    progress = undefined;
  }
  return { state, commands };
}
