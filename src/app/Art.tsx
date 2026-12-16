import { animalSheet } from '../game/animals';
import { catalog, trees, decorFrames } from '../content/catalog';
import { cultures } from '../content/cultures';
const portraits = new Map<string, string>();
const base = import.meta.env.BASE_URL;
const motifs: Record<string, string[]> = {
  Sair: [
    'M2 2H15V7H11V6H6V18H11V17H15V22H2Z M9 9H16V5L24 12L16 19V15H9Z',
    'M4 4H13V5H5V19H13V20H4Z',
    'M10 11H18V9L22 12L18 15V13H10Z',
  ],
  Mochila: [
    'M8 2h8v3h3v3h2v5h2v8h-4v2H5v-2H1v-8h2V8h2V5h3z',
    'M10 4h4v2h-4zM5 8h14v12H5zM2 15h2v5H2zm18 0h2v5h-2z',
    'M6 6h12v2h1v4H5V8h1zM7 15h10v5H7z',
    'M9 10h6v5H9zM6 7h10v1H6zM8 16h6v1H8z',
    'M11 11h2v3h-2zM7 18h10v1H7z',
  ],
  Loja: [
    'M4 3h16l3 7v4h-2v8H3v-8H1v-4z',
    'M5 11h14v9H5z',
    'M5 5h14l2 6H3zM3 10h18v3H3z',
    'M8 5h3v8H7zM14 5h3l1 8h-4zM5 16h6v3H5z',
    'M13 14h5v7h-5zM5 13h6v3H5z',
  ],
  Missões: [
    'M5 2h16v4h2v4h-4v10h-2v2H2v-6h2V4h1z',
    'M6 5h11v14H6zM3 17h12v3H3z',
    'M6 4h12v12H6z',
    'M9 6h6v1H9zM7 9h5v1H7zM7 12h7v1H7z',
    'M14 13h7v6h-2v4l-2-2-2 2v-5h-1z',
  ],
  Visual: [
    'M7 3h3v2h4V3h3l6 5-3 5-3-1v10H7V12l-3 1-3-5z',
    'M7 5h10l4 4-2 2-3-2v11H8V9l-3 2-2-2z',
    'M8 6h8v3h-2v3h-4V9H8zM8 13h8v5H8z',
    'M9 5h6v2H9zM10 13h2v2h-2z',
    'M8 17h8v2H8z',
  ],
  Fila: [
    'M2 2h20v5h-3v3l-3 2 3 3v3h3v4H2v-4h3v-3l3-3-3-3V7H2z',
    'M4 4h16v2H4zM4 18h16v2H4z',
    'M7 7h10v2l-5 4-5-4zM7 17l5-4 5 4z',
    'M7 7h8v1H7zM9 9h2v1H9z',
    'M9 16h6v1H9z',
  ],
  Mapa: [
    'M1 5l7-3 8 3 7-3v17l-7 3-8-3-7 3z',
    'M3 6l5-2 8 3 5-2v13l-5 2-8-3-5 2z',
    'M8 4l8 3v12l-8-2z',
    'M4 9h3v3H4zM5 13h3v2H5zm4 1h3v2H9z',
    'M13 8h6v5h-2v3h-2v-3h-2z',
  ],
  Opções: [
    'M9 1h6v3h3V3h2v2h2v3h-2v2h3v5h-3v2h2v2h-2v2h-3v-2h-2v4H9v-4H7v2H4v-2H2v-3h2v-2H1V9h3V7H2V5h2V3h3v2h2z',
    'M8 6h8v2h2v8h-2v2H8v-2H6V8h2z',
    'M9 6h7v2H9zM6 8h2v6H6z',
    'M11 9h4v5h-4v2H9v-5h2z',
    'M10 10h4v4h-4z',
  ],
  feed: [
    'M6 2h12l-2 5 5 8v6H3v-6l5-8z',
    'M8 4h8l-2 4 5 7v5H5v-5l5-7z',
    'M8 10h7l3 5v3H6v-3z',
    'M11 11h2v6h-2zM9 13h6v2H9z',
    'M8 6h8v2H8z',
  ],
  trail: [
    'M1 12l11-7 11 7-11 7z',
    'M2 12l10-6 10 6-10 6z',
    'M4 12l8-5 7 5-7 4z',
    'M7 11h4v1H7zm5-3h2v1h-2z',
    'M13 13h4v1h-4z',
  ],
  Álbum: [
    'M2 7l6 3 5-5h6v2h3v9h-3v2h-7l-4-4-6 3z',
    'M4 10l4 2-4 2zM9 11l5-4h4v2h2v6h-7z',
    'M11 12h9v3h-7z',
    'M13 8h4v1h-4z',
    'M17 10h2v2h-2z',
  ],
  egg: [
    'M7 4h3V2h4v2h3v4h2v10h-2v3H7v-3H5V8h2z',
    'M8 6h8v3h2v8h-2v2H8v-2H6V9h2z',
    'M10 4h4v3h2v9H8V8h2z',
    'M10 7h2v3h-2z',
  ],
  milk: [
    'M8 1h8v6l3 4v11H5V11l3-4z',
    'M9 4h6v4l3 4v8H6v-8z',
    'M7 12h10v7H7z',
    'M8 12h2v6H8z',
    'M8 2h8v3H8z',
  ],
  honey: [
    'M6 3h12v4h2v13H4V7h2z',
    'M6 7h12v12H6z',
    'M7 11h10v5H7z',
    'M7 4h10v2H7zM7 8h2v9H7z',
    'M10 12h4v3h-4z',
  ],
};
const groups: Record<string, string> = {
  Tutorial: 'Missões',
  pen: 'trail',
  coop: 'Loja',
  'barn-production': 'Loja',
  Quarto: 'Casa',
  Celeiro: 'Casa',
  Montaria: 'Visual',
  manure: 'feed',
  plume: 'egg',
  duckEgg: 'egg',
  goatMilk: 'milk',
  fiber: 'feed',
  apiary: 'honey',
};
export function Art({ id }: { id: string }) {
  const entry = catalog.find((i) => i.id === id),
    key = id.split(':')[1] ?? id,
    tree = trees.indexOf(id);
  const crop = cultures.findIndex((c) => c.id === key);
  const image = (url: string, filter?: string) => (
    <img
      className="pixel"
      loading="lazy"
      alt=""
      src={base + url + '.png'}
      style={{ filter }}
    />
  );
  const frame = decorFrames.get(id);
  if (frame !== undefined)
    return (
      <i
        aria-hidden
        className="pixel"
        style={{
          backgroundImage: 'url(' + base + 'valley/decor.png)',
          backgroundSize: '1600% 1000%',
          backgroundPosition:
            ((frame % 16) * 100) / 15 +
            '% ' +
            (Math.floor(frame / 16) * 100) / 9 +
            '%',
        }}
      />
    );
  if (
    entry?.category === 'pet' ||
    ['cattle', 'donkey', 'aviary', 'coop', 'barn-production', 'pen'].includes(
      id,
    )
  ) {
    if (!portraits.has(id))
      portraits.set(id, animalSheet(id, undefined, true).toDataURL());
    return <img className="pixel" alt="" src={portraits.get(id)} />;
  }
  if (['duck', 'goat', 'rabbit'].includes(id)) {
    const fur =
      id === 'goat' ? '#d49d63' : id === 'duck' ? '#ffda5c' : '#fff6d8';
    return (
      <svg
        className="pixel"
        aria-hidden
        viewBox="0 0 32 32"
        shapeRendering="crispEdges"
      >
        <path fill="#a5b94e" d="M1 26h30v3H1z" />
        <path fill="#8e5030" d="M2 17h28v3H2zM3 14h3v14H3zm23 0h3v14h-3z" />
        {id === 'rabbit' ? (
          <path
            fill="#ffc0aa"
            stroke="#68453c"
            strokeWidth="2"
            d="M10 15L6 3h5l4 11m2 0l4-12h5l-5 14"
          />
        ) : id === 'goat' ? (
          <path fill="#88532f" d="M8 4l6 5v6H9zM24 4l-6 5v6h5z" />
        ) : null}
        <path
          fill={fur}
          stroke="#583a33"
          strokeWidth="2"
          d="M8 13h3v-3h10v3h3v10h-3v3H11v-3H8z"
        />
        <path fill="#482e2c" d="M11 15h3v4h-3zm8 0h3v4h-3z" />
        <path
          fill={id === 'duck' ? '#ef822e' : '#b97565'}
          d={id === 'duck' ? 'M10 21h12v3H10z' : 'M14 21h4v2h-4z'}
        />
      </svg>
    );
  }
  if (id === 'Casa') return image('valley/cottage');
  if (id === 'plot') return image('valley/soil1');
  if (id === 'lake') return image('valley/pool');
  if (tree >= 0)
    return image(
      'valley/' + (tree % 2 ? 'blossom' : 'orchard'),
      'hue-rotate(' + [0, 0, 31, 322, 55, 189][tree] + 'deg)',
    );
  if (crop >= 0)
    return (
      <i
        aria-hidden
        className="pixel cropIcon"
        style={{
          backgroundImage: 'url(' + base + 'valley/harvest.png)',
          backgroundPosition: '100% ' + (crop / 23) * 100 + '%',
        }}
      />
    );
  if (entry?.category === 'pet' || entry?.category === 'cosmetic')
    return (
      <i
        aria-hidden
        className={'pixel ' + entry.category + 'Icon'}
        style={{
          backgroundImage: 'url(' + base + 'assets/' + entry.sprite + '.png)',
        }}
      />
    );
  const name = groups[key] ?? key;
  if (!motifs[name] && entry) return image('assets/' + entry.sprite);
  const colors: Record<string, string[]> = {
    Sair: ['#ffd06d', '#fff4cb'],
    Mochila: ['#8f4429', '#dc7734', '#ffd67c', '#5b3629'],
    Loja: ['#d19049', '#dc4934', '#fff1c2', '#396064'],
    Missões: ['#b37943', '#ffe8a7', '#996039', '#d24b33'],
    Visual: ['#388487', '#7dd6be', '#ffeb9d', '#19525e'],
    Fila: ['#d77939', '#ffedbd', '#fff', '#eb9e33'],
    Mapa: ['#ffdc8e', '#a2cd64', '#38865c', '#c74737'],
    Opções: ['#72939d', '#d5eeee', '#f9c94d', '#61463c'],
    Álbum: ['#59b5b4', '#a6e7d6', '#fff', '#283c43'],
    milk: ['#a1cacc', '#fffae0', '#fff', '#c64730'],
    egg: ['#d69a69', '#ffefc3', '#fff'],
    feed: ['#bd753e', '#ffcd72', '#54833b', '#ac4833'],
  };
  return (
    <svg
      className="pixel"
      viewBox="0 0 24 24"
      shapeRendering="crispEdges"
      aria-hidden
    >
      {(motifs[name] ?? motifs.Mochila)!.map((d, i) => (
        <path
          key={i}
          d={d}
          fill={
            i
              ? (colors[name] ?? ['#bd793e', '#f7c763', '#fff5aa', '#8c5233'])[
                  i - 1
                ]
              : '#483128'
          }
        />
      ))}
    </svg>
  );
}
