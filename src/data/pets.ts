const names = [
  'Cachorro Pipoco',
  'Gato Novelo',
  'Pintinho Pingo',
  'Sapo Orvalho',
  'Coelho Pompom',
  'Porquinho Rosado',
  'Ovelhinha Nuvem',
  'Patinho Gota',
  'Cabritinho Grão',
  'Vaquinha Aurora',
];
export const pets = names.map((name, i) => ({
  id: `pet-${i}`,
  name,
  category: 'pet',
  currency: 'crystals' as const,
  price: [25, 30, 25, 35, 40, 50, 65, 45, 85, 120][i]!,
  minLevel: 2 + i * 9,
  size: [1, 1] as const,
  sprite: `pet-${i}`,
  description: 'Um companheiro para cada descoberta.',
  bonus: i % 2 ? ('care' as const) : ('harvest' as const),
}));
