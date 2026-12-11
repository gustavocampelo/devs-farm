const names = [
  'Milho',
  'Tomate',
  'Cenoura',
  'Morango',
  'Abóbora',
  'Melancia',
  'Batata',
  'Trigo',
  'Girassol',
  'Uva',
  'Abacaxi',
  'Mandioca',
  'Pimentão',
  'Alface',
  'Berinjela',
  'Cebola',
  'Repolho',
  'Couve',
  'Flor-do-campo',
  'Lavanda',
  'Café',
  'Cacau',
  'Algodão',
  'Cana-de-açúcar',
];
const cycles = [5, 15, 30, 60, 120, 240, 480, 720, 1440];
export const crops = names.map((name, i) => {
  const minutes = cycles[i % cycles.length]!;
  return {
    id: `crop-${i}`,
    name,
    minLevel: 1 + i * 4,
    seedCost: 4 + i * 3,
    stages: [0.15, 0.25, 0.3, 0.3].map(
      (fraction) => minutes * 60_000 * fraction,
    ),
    yield: 3 + (i % 3),
    sellPrice: Math.ceil(
      (4 + i * 3 + minutes * (0.3 + minutes / 1440)) / (3 + (i % 3)),
    ),
    xp: 8 + i * 4,
    sprite: `crop-${i}`,
    minutes,
  };
});
export type Crop = (typeof crops)[number];
