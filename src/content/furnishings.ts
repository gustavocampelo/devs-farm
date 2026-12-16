// IDs are persisted. Append new designs without reordering.
const collections = [
  [
    'Banqueta de couro',
    'Cadeira campestre',
    'Poltrona de leitura',
    'Namoradeira de veludo',
  ],
  ['Mesa de café', 'Escrivaninha', 'Penteadeira oval', 'Mesa de xadrez'],
  ['Cômoda de quarto', 'Cômoda imperial', 'Guarda-roupa', 'Cristaleira'],
  ['Biblioteca', 'Louceiro', 'Arquivo postal', 'Prateleira de ervas'],
  ['Castiçal', 'Abajur de linho', 'Lanterna oriental', 'Luminária de pé'],
  ['Tulipas no vaso', 'Cacto de barro', 'Bonsai', 'Floreira de margaridas'],
  ['Fruteira', 'Bancada do pão', 'Tábua de queijos', 'Carrinho de chá'],
  ['Gramofone', 'Piano vertical', 'Tambor de festa', 'Xilofone'],
  ['Aquário tropical', 'Terrário de musgo', 'Fonte de pedra', 'Lago de carpas'],
  ['Tapete persa', 'Passadeira listrada', 'Mosaico solar', 'Esteira de palha'],
  ['Cocho de maçãs', 'Suporte de selas', 'Carroça de feno', 'Bebedouro'],
  [
    'Bancada de ferramentas',
    'Bigorna',
    'Caixote de cenouras',
    'Cavalete de pintura',
  ],
  ['Relógio de pêndulo', 'Globo terrestre', 'Telescópio', 'Mapa do vale'],
  ['Baú de viagem', 'Cesto de novelos', 'Mala de couro', 'Cofre de ferro'],
  ['Tear', 'Máquina de costura', 'Roda de fiar', 'Expositor de tecidos'],
] as const;
export const furnishings = collections.flatMap((group, family) =>
  group.map((name, variant) => ({
    id: 'furn-' + String(family * 4 + variant).padStart(2, '0'),
    name,
    category: 'furniture',
    currency: 'coins' as const,
    price: 35 + family * 5 + variant * 25,
    level: 1,
    sprite: 'furniture',
    width: 1,
    height: 1,
    solid: true,
    unique: false,
  })),
);
export const baseId = (key: string) => key.split(':')[0]!;
export function design(key: string) {
  return furnishings.findIndex((f) => f.id === baseId(key));
}
