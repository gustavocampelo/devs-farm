// Order follows the twelve rows in the shared 144 px icon atlas.
const icons = [
  'walk',
  'plow',
  'plant',
  'water',
  'harvest',
  'pan',
  'Casa',
  'Loja',
  'Mochila',
  'Missões',
  'Visual',
  'Fila',
  'Mapa',
  'Opções',
  'Sair',
  'Álbum',
  'coin',
  'gem',
  'energy',
  'lock',
  'search',
  'all',
  'decor',
  'furniture',
  'production',
  'feed',
  'pet',
  'cosmetic',
  'Tutorial',
  'sell',
  'collect',
  'fish',
  'plume',
  'manure',
  'duckEgg',
  'goatMilk',
  'fiber',
  'egg',
  'milk',
  'honey',
  'edit',
  'axe',
  'Montaria',
  'heart',
  'turn',
  'close',
  'check',
  'upgrade',
] as const;
export type IconName = (typeof icons)[number];
const index = new Map<string, number>(icons.map((id, i) => [id, i]));
export function hasIcon(name: string): name is IconName {
  return index.has(name);
}
export function Icon({ name }: { name: IconName }) {
  const slot = index.get(name)!;
  return (
    <i
      aria-hidden="true"
      data-icon={name}
      className="pixel kitIcon"
      style={{
        backgroundImage: 'url(' + import.meta.env.BASE_URL + 'valley/kit.webp)',
        backgroundSize: '400% 1200%',
        backgroundPosition:
          ((slot % 4) * 100) / 3 +
          '% ' +
          (Math.floor(slot / 4) * 100) / 11 +
          '%',
      }}
    />
  );
}

const tools: Record<string, IconName> = {
  walk: 'walk',
  pan: 'pan',
  plow: 'plow',
  plant: 'plant',
  water: 'water',
  harvest: 'harvest',
  produce: 'production',
  collect: 'collect',
  sell: 'sell',
};
export function ToolArt({ action }: { action: string }) {
  return <Icon name={tools[action] ?? 'Missões'} />;
}
