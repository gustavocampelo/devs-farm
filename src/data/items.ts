import { pets } from './pets.ts';

const objects = [
  'Cerca',
  'Caminho',
  'Banco',
  'Floreira',
  'Árvore',
  'Arbusto',
  'Poço',
  'Espantalho',
  'Silo',
  'Celeiro',
  'Lanterna',
  'Mesa',
  'Cadeira',
  'Arco',
  'Portão',
  'Fonte',
  'Vaso',
  'Placa',
  'Pedra',
  'Caixote',
  'Carrinho',
  'Moinho',
  'Tapete',
  'Guarda-sol',
  'Ponte',
  'Gazebo',
];
const finishes = ['do Pomar', 'da Brisa', 'do Vale', 'do Orvalho', 'do Poente'];
export const coinItems = objects.flatMap((name, i) =>
  finishes.map((finish, j) => ({
    id: `decor-${i}-${j}`,
    name: `${name} ${finish}`,
    category: 'decor',
    currency: 'coins' as const,
    price: 30 + i * 15 + j * 20,
    minLevel: Math.min(100, 1 + i * 3 + j),
    size: i === 9 ? ([8, 8] as const) : ([i % 6 === 0 ? 2 : 1, 1] as const),
    sprite: `decor-${i}-${j}`,
    description: 'Um detalhe acolhedor para sua fazenda.',
  })),
);
export const premiumItems = [
  {
    id: 'special-bed',
    name: 'Cama Especial',
    category: 'decor',
    currency: 'crystals' as const,
    price: 30,
    minLevel: 1,
    size: [2, 1] as const,
    sprite: 'special-bed',
    description: 'Sonhos tranquilos sob uma colcha de estrelas.',
  },
  ...Array.from({ length: 24 }, (_, i) => ({
    id: `premium-${i}`,
    name: `${['Arco', 'Fonte', 'Árvore', 'Casa', 'Lanterna', 'Moinho'][i % 6]} ${['Celeste', 'Aurora', 'Lunar', 'Estelar'][Math.floor(i / 6)]}`,
    category: 'decor',
    currency: 'crystals' as const,
    price: 15 + i * 3,
    minLevel: 5 + i * 4,
    size: [2, 2] as const,
    sprite: `premium-${i}`,
    description: 'Um brilho raro para o seu cantinho.',
  })),
  ...pets,
];
export const items = [...coinItems, ...premiumItems];
export type Item = (typeof items)[number];
