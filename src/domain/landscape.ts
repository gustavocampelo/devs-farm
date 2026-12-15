export const trees = [
  [1, 5],
  [2, 8],
  [8, 2],
  [12, 3],
  [16, 6],
  [15, 9],
  [4, 13],
  [5, 15],
  [13, 14],
  [10, 16],
  [1, 11],
  [17, 4],
  [9, 1],
  [3, 15],
  [14, 2],
  [4, 8],
  [8, 4],
  [13, 12],
  [9, 13],
  [7, 14],
  [2, 10],
  [10, 3],
  [11, 15],
  [15, 12],
] as const;
export const pond = { x: 13, y: 6 };
export function scenery() {
  const occupied = new Set(trees.map(([x, y]) => String(x + ',' + y)));
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++)
      occupied.add([pond.x + i, pond.y + j].join(','));
  for (let y = 5; y <= 7; y++)
    for (let x = 3; x <= 5; x++) occupied.add(x + ',' + y);
  return occupied;
}
