let cumulative = 0;
export const levels = Array.from({ length: 100 }, (_, i) => {
  const level = i + 1;
  const required = Math.ceil(100 + 30 * i + 2 * i * i);
  const result = {
    level,
    xp: cumulative,
    next: level === 100 ? 0 : required,
    crystals: level === 1 ? 0 : 5,
  };
  cumulative += required;
  return result;
});
