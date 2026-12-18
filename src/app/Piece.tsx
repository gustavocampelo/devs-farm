import { design } from '../content/furnishings';

const classics: Record<string, number> = {
  bed: 8,
  stove: 9,
  table: 2,
  chair: 1,
  plant: 5,
  lamp: 6,
  chest: 11,
  books: 10,
  stool: 7,
  hay: 12,
  saddle: 13,
  barrel: 14,
};
export function SpritePiece({
  index,
  size = 68,
  base = false,
  turn = 0,
}: {
  index: number;
  size?: number;
  base?: boolean;
  turn?: number;
}) {
  const sheet = base
    ? 'heirloom'
    : ['oak', 'garden', 'craft'][Math.floor(index / 20)];
  const slot = base ? index : index % 20;
  const cols = base ? 4 : 5;
  return (
    <g transform={turn % 2 ? 'scale(-1 1)' : undefined}>
      <svg
        x={-size / 2}
        y={-size * (base && index === 12 ? 0.7 : 0.81)}
        width={size}
        height={size}
        viewBox={[
          (slot % cols) * 160,
          Math.floor(slot / cols) * 160,
          160,
          160,
        ].join(' ')}
        overflow="hidden"
        pointerEvents="none"
      >
        <image
          href={
            import.meta.env.BASE_URL +
            'valley/' +
            sheet +
            (turn >= 2 ? '-rear' : '') +
            '.webp'
          }
          width={cols * 160}
          height={640}
          style={{ imageRendering: 'pixelated' }}
        />
      </svg>
    </g>
  );
}
export function Piece({ id, turn }: { id: string; turn: number }) {
  const index = design(id);
  const classic = classics[id];

  if (classic === undefined && index < 0) return null;
  return (
    <g pointerEvents="none">
      <ellipse rx="22" ry="8" fill="#43271d36" />
      <SpritePiece
        index={classic ?? index}
        base={classic !== undefined}
        turn={turn}
        size={classic === 6 ? 57 : classic === 2 ? 99 : classic === 5 ? 60 : 74}
      />
    </g>
  );
}
