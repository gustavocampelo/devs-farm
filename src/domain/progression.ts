import { levels } from '../content/levels';
export type Progression = {
  level: number;
  xp: number;
  crystals: number;
  rewarded: number[];
};
export function naturalProgress(
  state: Progression,
  earned: number,
): Progression {
  if (!Number.isSafeInteger(earned) || earned < 0)
    throw new Error('XP inválido.');
  if (state.level === 100) return { ...state, rewarded: [...state.rewarded] };
  const xp = Math.min(levels[99]!.xp, state.xp + earned);
  const level = levels.findLast((entry) => entry.xp <= xp)!.level;
  const rewarded = new Set(state.rewarded);
  let crystals = state.crystals;
  for (let next = state.level + 1; next <= level; next++)
    if (!rewarded.has(next)) {
      rewarded.add(next);
      crystals += 5;
    }
  return { level, xp, crystals, rewarded: [...rewarded].sort((a, b) => a - b) };
}
export function adminLevel(state: Progression, level: number): Progression {
  if (!Number.isInteger(level) || level < 1 || level > 100)
    throw new Error('Nível inválido.');
  // Níveis atravessados pelo administrador ficam inelegíveis para crédito futuro.
  return {
    ...state,
    level,
    xp: levels[level - 1]!.xp,
    rewarded: [
      ...new Set([
        ...state.rewarded,
        ...Array.from({ length: level - 1 }, (_, i) => i + 2),
      ]),
    ].sort((a, b) => a - b),
  };
}
