// A posição de cada peça corresponde ao quadro na cartela de Natal.
export const christmas = [
  {
    id: 'winter-pine',
    name: 'Pinheiro de Natal',
    price: 90,
    width: 2,
    height: 2,
    size: 124,
    description: 'Uma estrela dourada e luzinhas entre os galhos nevados.',
  },
  {
    id: 'winter-snowman',
    name: 'Boneco de neve',
    price: 35,
    width: 1,
    height: 1,
    size: 69,
    description: 'De cachecol e cartola, faz companhia à horta o ano todo.',
  },
  {
    id: 'winter-gifts',
    name: 'Presentes do Vale',
    price: 20,
    width: 1,
    height: 1,
    size: 50,
    description:
      'Três embrulhos com laços de fita para enfeitar o pé da árvore.',
  },
  {
    id: 'winter-lamp',
    name: 'Lampião de azevinho',
    price: 45,
    width: 1,
    height: 1,
    size: 83,
    description: 'Uma luz de mel para marcar as curvas do caminho.',
  },
  {
    id: 'winter-sleigh',
    name: 'Trenó de veludo',
    price: 85,
    width: 2,
    height: 1,
    size: 91,
    description: 'Trenó escarlate carregado de brinquedos e presentes.',
  },
  {
    id: 'winter-deer',
    name: 'Rena de madeira',
    price: 40,
    width: 1,
    height: 1,
    size: 67,
    description: 'Escultura com sininhos dourados e um nariz que brilha.',
  },
  {
    id: 'winter-ginger',
    name: 'Chalé de biscoito',
    price: 95,
    width: 2,
    height: 2,
    size: 111,
    description:
      'Miniatura de pão de mel com telhado de glacê e janelas acesas.',
  },
  {
    id: 'winter-arch',
    name: 'Arco de bengalas',
    price: 75,
    width: 2,
    height: 1,
    size: 104,
    description:
      'Duas bengalas listradas e uma guirlanda para a entrada do jardim.',
  },
  {
    id: 'winter-mail',
    name: 'Correio do Noel',
    price: 30,
    width: 1,
    height: 1,
    size: 61,
    description: 'Caixinha decorativa para as cartinhas do Natal.',
  },
  {
    id: 'winter-globe',
    name: 'Globo de neve',
    price: 55,
    width: 1,
    height: 1,
    size: 65,
    description: 'Uma pequena floresta com neve eterna dentro do vidro.',
  },
  {
    id: 'winter-guard',
    name: 'Quebra-nozes',
    price: 35,
    width: 1,
    height: 1,
    size: 77,
    description: 'Um pequeno soldado de madeira para guardar os presentes.',
  },
  {
    id: 'winter-bench',
    name: 'Banco de inverno',
    price: 50,
    width: 2,
    height: 1,
    size: 80,
    description: 'Madeira entalhada, laços e uma manta xadrez.',
  },
];
export const ornaments = new Map(
  christmas.map((piece, slot) => [piece.id, { ...piece, slot }]),
);

// O último dia da festa termina à meia-noite em Brasília (UTC−3).
export function snowSeason(now: number) {
  return now >= Date.UTC(2026, 11, 1, 3) && now < Date.UTC(2027, 0, 2, 3);
}
