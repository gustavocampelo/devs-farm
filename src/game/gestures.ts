import { design } from '../content/furnishings';
export const posesInside = {
  idle: 0,
  walk: 1,
  water: 4,
  sit: 9,
  sleep: 10,
  cook: 11,
  read: 12,
  reach: 13,
  play: 14,
  work: 15,
  taste: 16,
  inspect: 17,
} as const;
export type Gesture = keyof typeof posesInside;
export type Interaction = { label: string; pose: Gesture };
const interaction = (label: string, pose: Gesture): Interaction => ({
  label,
  pose,
});
const groups: Interaction[] = [
  interaction('Sentar', 'sit'),
  interaction('Escrever', 'work'),
  interaction('Organizar', 'reach'),
  interaction('Ler', 'read'),
  interaction('Acender luz', 'reach'),
  interaction('Regar planta', 'water'),
  interaction('Provar', 'taste'),
  interaction('Tocar', 'play'),
  interaction('Observar', 'inspect'),
  interaction('Sentar', 'sit'),
  interaction('Verificar', 'inspect'),
  interaction('Trabalhar', 'work'),
  interaction('Examinar', 'inspect'),
  interaction('Abrir mochila', 'reach'),
  interaction('Costurar', 'work'),
];
const specials: Record<number, Interaction> = {
  4: interaction('Tomar café', 'taste'),
  6: interaction('Arrumar o cabelo', 'reach'),
  7: interaction('Mover uma peça', 'reach'),
  13: interaction('Organizar a louça', 'reach'),
  15: interaction('Examinar ervas', 'inspect'),
  27: interaction('Tomar chá', 'taste'),
  28: interaction('Ouvir disco', 'play'),
  29: interaction('Tocar piano', 'play'),
  30: interaction('Tocar tambor', 'play'),
  31: interaction('Tocar xilofone', 'play'),
  41: interaction('Cuidar do cavalo', 'reach'),
  46: interaction('Conferir cenouras', 'inspect'),
  47: interaction('Pintar', 'work'),
  48: interaction('Dar corda', 'reach'),
  49: interaction('Girar o globo', 'reach'),
  50: interaction('Olhar o céu', 'inspect'),
  51: interaction('Ler mapa', 'read'),
  56: interaction('Tecer', 'work'),
  58: interaction('Fiar', 'work'),
  59: interaction('Escolher tecido', 'reach'),
};
const classics: Record<string, Interaction> = {
  bed: interaction('Deitar', 'sleep'),
  stove: interaction('Cozinhar', 'cook'),
  chair: groups[0]!,
  stool: groups[0]!,
  lamp: groups[4]!,
  plant: groups[5]!,
  books: groups[3]!,
  table: groups[1]!,
  chest: groups[13]!,
  barrel: groups[10]!,
  saddle: specials[41]!,
  hay: groups[10]!,
};
export function interactionFor(id: string) {
  const i = design(id);
  return classics[id] ?? specials[i] ?? groups[Math.floor(i / 4)];
}
