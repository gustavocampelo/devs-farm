export type Energy = {
  value: number;
  maximum: number;
  updatedAt: number;
  reserved: number;
};
export const ENERGY_INTERVAL = 18_000;
export function energyAt(state: Energy, now: number): Energy {
  if (
    !Number.isFinite(now) ||
    !Number.isSafeInteger(state.value) ||
    state.value < 0 ||
    state.maximum < 1 ||
    state.value > state.maximum ||
    state.reserved < 0 ||
    state.reserved > state.value
  )
    throw new Error('Referência de energia inválida.');
  const time = Math.max(state.updatedAt, now);
  if (state.value === state.maximum) return { ...state, updatedAt: time };
  const ticks = Math.floor((time - state.updatedAt) / ENERGY_INTERVAL);
  const value = Math.min(state.maximum, state.value + ticks);
  return {
    ...state,
    value,
    updatedAt:
      value === state.maximum
        ? time
        : state.updatedAt + ticks * ENERGY_INTERVAL,
  };
}
export function reserveEnergy(
  state: Energy,
  cost: number,
  now: number,
): Energy {
  if (!Number.isSafeInteger(cost) || cost < 0)
    throw new Error('Custo inválido.');
  const current = energyAt(state, now);
  if (current.value - current.reserved < cost)
    throw new Error('Aguardando energia.');
  return { ...current, reserved: current.reserved + cost };
}
export function settleEnergy(
  state: Energy,
  cost: number,
  now: number,
  cancel = false,
): Energy {
  if (!Number.isSafeInteger(cost) || cost < 0 || cost > state.reserved)
    throw new Error('Reserva inválida.');
  const current = energyAt(state, now);
  return {
    ...current,
    value: current.value - (cancel ? 0 : cost),
    reserved: current.reserved - cost,
  };
}
