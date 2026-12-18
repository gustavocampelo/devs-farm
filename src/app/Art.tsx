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
