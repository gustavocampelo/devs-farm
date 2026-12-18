import { hasIcon, Icon } from './ToolArt';
import { habitatIds, shelterUrl } from '../game/habitat';
import { barnFilter } from '../game/door';
import { Piece } from './Piece';
import { animalSheet } from '../game/animals';
import { catalog } from '../content/catalog';
import { gardenIcon, sheets } from '../game/garden';
const portraits = new Map<string, string>();
const base = import.meta.env.BASE_URL;
export function Art({ id }: { id: string }) {
  if (id === 'medicine')
    return (
      <svg
        viewBox="0 0 32 32"
        className="pixel tonic"
        aria-hidden
        shapeRendering="crispEdges"
      >
        <path
          fill="#402a33"
          d="M11 1h10v4h2v4h-2v3h3v2h2v3h2v10h-2v2h-3v2H9v-2H6v-2H4V17h2v-3h2v-2h3V9H9V5h2z"
        />
        <path
          fill="#c0efea"
          d="M11 6h10v2h-2v5h3v2h3v3h1v8h-3v2H9v-2H6v-8h2v-3h3v-2h2V8h-2z"
        />
        <path fill="#d4863c" d="M13 2h6v3h-6zM12 9h8v2h-8z" />
        <path fill="#11766a" d="M7 18h18v8h-3v2H10v-2H7z" />
        <path fill="#42cf8b" d="M7 18h14v6h-3v2H9v-2H7z" />
        <path fill="#ffe16c" d="M14 15h4v4h4v4h-4v4h-4v-4h-4v-4h4z" />
        <path
          fill="#fffce4"
          d="M9 15h2v3H9zM13 6h5v1h-5zM7 19h2v3H7zM14 2h3v1h-3z"
        />
      </svg>
    );
  if (id.startsWith('meal:')) return <Icon name="harvest" />;
  if (id === 'Vizinhança') return <Icon name="heart" />;
  if (id.startsWith('furn-'))
    return (
      <svg aria-hidden="true" className="pixel" viewBox="-38 -66 76 88">
        <Piece id={id} turn={0} />
      </svg>
    );
  const entry = catalog.find((i) => i.id === id),
    key = id.split(':')[1] ?? id;
  if (hasIcon(key)) return <Icon name={key} />;
  const image = (url: string, filter?: string) => (
    <img
      className="pixel"
      loading="lazy"
      alt=""
      src={base + url + '.png'}
      style={{ filter }}
    />
  );
  if (id === 'Celeiro' || id.startsWith('decor-9-'))
    return (
      <img
        className="pixel"
        alt=""
        src={base + 'valley/stable.webp'}
        style={{ filter: barnFilter(Number(id.split('-')[2])) }}
      />
    );
  if (id === 'lake')
    return <img className="pixel" alt="" src={base + 'valley/lagoon.webp'} />;
  const pic = gardenIcon(id);
  if (pic) {
    const { sheet, slot } = pic,
      [cols, rows] = sheets[sheet];
    return (
      <i
        aria-hidden
        className="pixel"
        style={{
          backgroundImage: 'url(' + base + 'valley/' + sheet + '.webp)',
          backgroundSize: cols * 100 + '% ' + rows * 100 + '%',
          backgroundPosition:
            ((slot % cols) * 100) / (cols - 1) +
            '% ' +
            (Math.floor(slot / cols) * 100) / (rows - 1) +
            '%',
        }}
      />
    );
  }
  const slot = habitatIds.indexOf(id);
  if (slot >= 0)
    return (
      <i
        aria-hidden
        className="pixel"
        style={{
          backgroundImage: 'url(' + shelterUrl + ')',
          backgroundSize: '300% 300%',
          backgroundPosition:
            (slot % 3) * 50 + '% ' + Math.floor(slot / 3) * 50 + '%',
        }}
      />
    );
  if (entry?.category === 'pet') {
    if (!portraits.has(id))
      portraits.set(id, animalSheet(id, undefined, true).toDataURL());
    return <img className="pixel" alt="" src={portraits.get(id)} />;
  }
  if (id === 'Quarto') return <Icon name="Casa" />;
  if (entry?.category === 'cosmetic')
    return (
      <i
        aria-hidden
        className={'pixel ' + entry.category + 'Icon'}
        style={{
          backgroundImage: 'url(' + base + 'assets/' + entry.sprite + '.png)',
        }}
      />
    );
  return entry ? image('assets/' + entry.sprite) : <Icon name="Mochila" />;
}
