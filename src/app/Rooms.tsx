import { chime } from '../game/barnSounds';
import { useState, useMemo } from 'react';
import type { Runtime } from '../sync/runtime';
import { energy } from '../domain/engine';
import {
  layout,
  rooms,
  furniture,
  recipes,
  coat,
  defaultTack,
  type Layout,
  type Room,
} from '../domain/haven';
import { animalSheet } from '../game/animals';
import { Art } from './Art';
import './rooms.css';

type Props = { r: Runtime; open: (menu: string) => void };
export function Stable({ r }: { r: Runtime }) {
  const s = r.state;
  const [colors, dye] = useState(s.tack ?? defaultTack);
  const [msg, note] = useState('');
  const [busy, wait] = useState(false);
  const portrait = useMemo(
    () => animalSheet('horse', colors, true).toDataURL(),
    [colors],
  );
  async function ride(mounted: boolean) {
    wait(true);
    try {
      if (!r.state.inventory.horse) {
        await r.dispatch({ type: 'buy', id: 'horse', quantity: 1 });
        chime('buy');
      }
      await r.dispatch({ type: 'ride', colors, mounted });
      note(
        mounted
          ? 'Você está a cavalo.'
          : 'Seu cavalo vai acompanhar você a pé.',
      );
    } catch {
      note(r.notice);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="stable">
      <div className="stud">
        <img alt="Cavalo da Serra" src={portrait} />
        <div>
          <strong>Cavalo da Serra</strong>
          <small>
            {s.riding
              ? 'Montado'
              : s.pet === 'horse'
                ? 'Acompanhando'
                : 'No estábulo'}
          </small>
        </div>
      </div>
      {['Pelagem', 'Sela', 'Crina', 'Cauda'].map((label, i) => (
        <div key={label}>
          <b>{label}</b>
          <div className="dyes">
            {coat.map((color, j) => (
              <button
                key={j}
                aria-label={label + ' ' + (j + 1)}
                aria-pressed={colors[i] === j}
                style={{ background: color }}
                onClick={() =>
                  dye(colors.map((value, n) => (n === i ? j : value)))
                }
              >
                {colors[i] === j ? '✓' : ''}
              </button>
            ))}
          </div>
        </div>
      ))}
      <div className="tabs">
        {s.inventory.horse ? (
          <>
            <button disabled={busy} onClick={() => void ride(!!s.riding)}>
              Salvar visual
            </button>
            <button disabled={busy} onClick={() => void ride(!s.riding)}>
              {s.riding ? 'Desmontar' : 'Montar'}
            </button>
          </>
        ) : (
          <button
            disabled={busy || s.coins < 100}
            onClick={() => void ride(false)}
          >
            Comprar e acompanhar · 100 moedas
          </button>
        )}
      </div>
      <small role="status">
        {msg ||
          'Ocupa a vaga de companheiro. A cavalo você percorre os mesmos caminhos 40% mais rápido.'}
      </small>
    </div>
  );
}
const pos = (x: number, y: number, h = 0) =>
  [242 + (x - y) * 43, 121 + (x + y) * 21 - h].join(',');
function Piece({ id, turn }: { id: string; turn: number }) {
  const pt = (a: number, b: number, h: number) => {
    for (let n = 0; n < turn; n++) [a, b] = [-b, a];
    return [(a - b) * 0.92, (a + b) * 0.46 - h].join(',');
  };
  const oak = ['#efb461', '#b96f3e', '#844234'],
    pine = ['#7fb89a', '#428575', '#295b54'],
    red = ['#f47b63', '#bc493b', '#963b39'],
    white = ['#fff5cb', '#f4ca8a', '#c89462'],
    blue = ['#8fc6ce', '#438694', '#31526a'];
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    p = oak,
  ) {
    const sides = Array.from({ length: 4 }, (_, i) =>
      pt(x + ([1, 2].includes(i) ? w : 0), y + (i > 1 ? d : 0), z),
    );
    const top = sides.map((s) => {
      const [a, b] = s.split(',');
      return a + ',' + (Number(b) - h);
    });
    return (
      <g stroke="#502f2b" strokeWidth="1.35" strokeLinejoin="round">
        {[0, 1, 2, 3].map((i) => {
          const j = (i + 1) % 4;
          if (![1, 2].includes((i + turn) % 4)) return null;
          return (
            <polygon
              key={i}
              points={[sides[i], sides[j], top[j], top[i]].join(' ')}
              fill={p[((i + turn) % 2) + 1]}
            />
          );
        })}
        <polygon points={top.join(' ')} fill={p[0]} />
      </g>
    );
  }
  const chair = id === 'chair' || id === 'stool' || id === 'table';
  return (
    <g pointerEvents="none">
      <ellipse rx="25" ry="10" fill="#45292748" />
      {chair ? (
        <>
          {[-9, 6].map((a) =>
            [-9, 6].map((b) => (
              <g key={a + ',' + b}>{box(a, b, 0, 4, 4, 17)}</g>
            )),
          )}
          {id === 'chair' && box(-11, -11, 14, 22, 4, 23)}
          {id === 'table'
            ? box(-18, -16, 16, 36, 32, 5)
            : box(-12, -12, 14, 24, 24, 5, pine)}
        </>
      ) : id === 'bed' ? (
        <>
          {box(-13, -19, 1, 26, 38, 9)}
          {box(-13, -20, 6, 26, 4, 20)}
          {box(-12, -16, 10, 24, 34, 5, white)}
          {box(-12, -4, 15, 24, 22, 3, red)}
          {box(-12, -5, 18, 24, 4, 1, white)}
          {box(-9, -15, 15, 18, 8, 3, white)}
        </>
      ) : id === 'stove' ? (
        <>
          {box(-13, -13, 1, 26, 26, 24, blue)}
          {box(-10, -11, 25, 7, 7, 31, blue)}
          {box(-6, -4, 25, 15, 14, 9, red)}
          {box(-7, -5, 34, 17, 16, 2, white)}
          {box(-2, 0, 36, 6, 5, 3, blue)}
          <path
            d="M4 -43q8 -5 1 -12t1 -11"
            fill="none"
            stroke="#fff4d6"
            strokeWidth="3"
            opacity=".8"
          />
        </>
      ) : id === 'plant' ? (
        <>
          {box(-8, -8, 1, 16, 16, 15, red)}
          {box(-10, -10, 14, 20, 20, 5, oak)}
          {[-60, -30, 0, 30, 60].map((a) => (
            <ellipse
              key={a}
              cx="0"
              cy="-31"
              rx="6"
              ry="15"
              fill={a % 60 ? '#9abb55' : '#488258'}
              stroke="#345646"
              transform={'rotate(' + a + ' 0 -18)'}
            />
          ))}
        </>
      ) : id === 'lamp' ? (
        <>
          {box(-7, -7, 0, 14, 14, 4)}
          {box(-2, -2, 3, 4, 4, 28)}
          <circle cy="-34" r="27" fill="#ffdd6344" />
          {box(-9, -9, 26, 18, 18, 14, white)}
          {box(-10, -10, 40, 20, 20, 3, red)}
        </>
      ) : id === 'books' ? (
        <>
          {box(-17, -8, 0, 34, 16, 42)}
          {[-13, -6, 1, 8].map((x, i) => (
            <g key={x}>
              {box(
                x,
                -5,
                42,
                6,
                11,
                i % 2 ? 12 : 17,
                [blue, red, pine, white][i],
              )}
            </g>
          ))}
        </>
      ) : id === 'saddle' ? (
        <>
          {box(-12, -6, 0, 24, 12, 22)}
          {box(-14, -11, 22, 28, 22, 4, red)}
          {box(-14, -9, 26, 5, 18, 7)}
        </>
      ) : id === 'hay' ? (
        <>
          {box(-17, -12, 0, 34, 24, 19)}
          {box(-8, -13, 0, 4, 26, 20, white)}
          {box(6, -13, 0, 4, 26, 20, white)}
        </>
      ) : (
        <>
          {box(-14, -11, 0, 28, 22, id === 'barrel' ? 29 : 18)}
          {box(-15, -12, id === 'barrel' ? 25 : 16, 30, 24, 6, pine)}
          {box(-3, 9, 11, 6, 4, 9, white)}
        </>
      )}
    </g>
  );
}
function Floor({
  items,
  barn,
  selected,
  edit,
  choose,
}: {
  items: Layout;
  barn: boolean;
  selected: string;
  edit: boolean;
  choose: (x: number, y: number, id: string) => void;
}) {
  const tile = (x: number, y: number) =>
    [
      pos(x - 0.5, y - 0.5),
      pos(x + 0.5, y - 0.5),
      pos(x + 0.5, y + 0.5),
      pos(x - 0.5, y + 0.5),
    ].join(' ');
  return (
    <svg
      className="floorPlan"
      viewBox="0 0 530 346"
      aria-label={barn ? 'Interior do celeiro' : 'Interior da casa'}
    >
      <path d="M27 121L242 16L500 142V253L285 345L27 223Z" fill="#52322d" />
      {[0, 1].map((side) => (
        <g key={side} transform={side ? 'matrix(-1 0 0 1 484 0)' : undefined}>
          {Array.from({ length: side ? 6 : 5 }, (_, n) => (
            <g key={n} transform={'translate(' + -43 * n + ' ' + 21 * n + ')'}>
              <path
                d="M242 20L199 41V120L242 99Z"
                fill={barn ? '#b44f36' : side ? '#79a493' : '#639684'}
                stroke="#533430"
                strokeWidth="2"
              />
              <path
                d="M242 24L199 45M242 91L199 112"
                stroke="#edb36b"
                strokeWidth="7"
              />
              {n === 2 && (
                <g transform="translate(204 51) skewY(-26)">
                  <rect
                    width="33"
                    height="40"
                    fill="#b5ecf0"
                    stroke="#6d392b"
                    strokeWidth="5"
                  />
                  <path d="M0 32L13 20L28 27L33 22V40H0" fill="#73ae59" />
                  <path d="M16 0V40M0 20H33" stroke="#fff1bd" strokeWidth="3" />
                </g>
              )}
            </g>
          ))}
        </g>
      ))}
      {Array.from({ length: 30 }, (_, i) => {
        const x = i % 6,
          y = Math.floor(i / 6),
          id =
            Object.keys(items).find(
              (k) => items[k]![0] === x && items[k]![1] === y,
            ) ?? '';
        const active = id && selected === id;
        return (
          <polygon
            key={i}
            points={tile(x, y)}
            fill={active ? '#ffdf79' : (x + y) % 2 ? '#cf8d50' : '#e6a75f'}
            stroke={active ? '#fff8cb' : edit ? '#ffe6ac' : '#bb7744'}
            strokeWidth={active ? 4 : 1.5}
            role="button"
            aria-label={
              id ? furniture[id] : 'Espaço ' + (x + 1) + ' ' + (y + 1)
            }
            tabIndex={edit || id ? 0 : -1}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                choose(x, y, id);
              }
            }}
            onClick={() => choose(x, y, id)}
          />
        );
      })}
      {Object.entries(items)
        .sort(([, a], [, b]) => a[0] + a[1] - b[0] - b[1])
        .map(([id, [x, y, d]]) => (
          <g
            key={id}
            transform={'translate(' + pos(x, y) + ')'}
            onClick={() => choose(x, y, id)}
          >
            <Piece id={id} turn={d} />
            {selected === id && edit && (
              <path
                d="M-6 14L0 20L6 14Z"
                fill="#fff7bf"
                stroke="#403127"
                transform={'rotate(' + (-63 + d * 90) + ')'}
              />
            )}
            <ellipse rx="24" ry="19" cy="-14" fill="transparent" />
          </g>
        ))}
    </svg>
  );
}

export function Interior({ r, open, room }: Props & { room: Room }) {
  const s = r.state,
    barn = room === 'barn';
  const [draft, set] = useState<Layout>();
  const [id, pick] = useState('');
  const [msg, note] = useState('');
  const [busy, wait] = useState(false);
  const items = draft ?? layout(s, room);
  const at = items[id];
  const now = r.now(),
    timeout = Math.ceil(((s.restUntil ?? 0) - now) / 60000);
  const en = energy(s, now).value;
  function choose(x: number, y: number, key: string) {
    note('');
    if (key) {
      pick(key);
      return;
    }
    if (!draft || !id) return;
    set({ ...items, [id]: [x, y, at?.[2] ?? 0] });
  }
  function nudge(dx: number, dy: number, dr = 0) {
    if (!at) return;
    const x = at[0] + dx,
      y = at[1] + dy;
    if (
      x < 0 ||
      x > 5 ||
      y < 0 ||
      y > 4 ||
      Object.entries(items).some(
        ([k, p]) => k !== id && p[0] === x && p[1] === y,
      )
    )
      return note('Escolha um espaço livre.');
    note('');
    set({ ...items, [id]: [x, y, (at[2] + dr + 4) % 4] });
  }
  async function act(action: 'rest' | 'cook' | 'save', crop = '') {
    if (busy) return;
    wait(true);
    try {
      if (action === 'save' && draft) {
        await r.dispatch({ type: 'furnish', room, layout: draft });
        set(undefined);
        pick('');
        note('Decoração salva.');
      } else if (action === 'rest') {
        await r.dispatch({ type: 'rest' });
        note(
          'Bom dia! Energia recuperada e 15 minutos a menos na espera de colheitas e produções.',
        );
      } else {
        await r.dispatch({ type: 'cook', crop });
        note('Prato preparado e consumido. Energia recuperada!');
      }
    } catch {
      note(r.notice);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="room">
      <div className="roomBar">
        <strong>
          {barn ? 'Celeiro' : 'Dentro de casa'} · {en}/{s.energyMax} energia
        </strong>
        {!draft && (
          <button
            onClick={() => {
              set(items);
              note('');
              pick(id || Object.keys(items)[0] || '');
            }}
          >
            Editar
          </button>
        )}
      </div>
      <Floor
        items={items}
        barn={barn}
        selected={id}
        edit={!!draft}
        choose={choose}
      />
      {draft ? (
        <>
          <small>
            Escolha uma peça e toque num espaço livre ou use as setas.
          </small>
          <div className="pieces">
            {rooms[room].map((k) => (
              <button
                key={k}
                aria-pressed={id === k}
                onClick={() => {
                  pick(k);
                  note('');
                }}
              >
                {furniture[k]}
                {items[k] ? '' : ' +'}
              </button>
            ))}
          </div>
          {at && (
            <div className="arrows">
              {[
                [0, 0, -1, '↶', 'Girar à esquerda'],
                [-1, 0, 0, '↖', 'Esquerda'],
                [0, -1, 0, '↗', 'Subir'],
                [0, 1, 0, '↙', 'Descer'],
                [1, 0, 0, '↘', 'Direita'],
                [0, 0, 1, '↷', 'Girar à direita'],
              ].map(([x, y, d, symbol, name]) => (
                <button
                  key={name}
                  aria-label={String(name)}
                  onClick={() => nudge(Number(x), Number(y), Number(d))}
                >
                  {symbol}
                </button>
              ))}
            </div>
          )}
          <div className="tabs">
            {at && (
              <button
                onClick={() => {
                  const next = { ...items };
                  delete next[id];
                  set(next);
                  pick('');
                }}
              >
                Guardar
              </button>
            )}
            <button
              disabled={busy}
              onClick={() => {
                set(undefined);
                pick('');
                note('');
              }}
            >
              Cancelar
            </button>
            <button
              disabled={busy}
              className="primary"
              onClick={() => void act('save')}
            >
              Confirmar
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="pieces">
            {Object.keys(items).map((k) => (
              <button
                key={k}
                aria-pressed={id === k}
                onClick={() => {
                  pick(k);
                  note('');
                }}
              >
                {furniture[k]}
              </button>
            ))}
          </div>
          {id === 'bed' ? (
            <>
              <small>
                O descanso recupera toda a energia e adianta colheitas e
                produções em 15 min. Disponível a cada 30 min.
              </small>
              <button
                disabled={busy || !!s.tasks.length || timeout > 0}
                onClick={() => void act('rest')}
              >
                {timeout > 0
                  ? 'Novo descanso em ' + timeout + ' min'
                  : s.tasks.length
                    ? 'Termine a fila para dormir'
                    : 'Dormir'}
              </button>
            </>
          ) : id === 'stove' ? (
            <>
              <small>
                Uma unidade por prato. O preparo consome primeiro a colheita
                comum e depois a regada. Você come assim que ficar pronto.
              </small>
              {recipes.map((d) => {
                const key = 'product:' + d.crop,
                  n =
                    (s.inventory[key] ?? 0) +
                    (s.inventory[key + ':watered'] ?? 0);
                return (
                  <button
                    key={key}
                    disabled={!n || en >= s.energyMax || busy}
                    onClick={() => void act('cook', d.crop)}
                  >
                    <Art id={key} />
                    {d.name} · {n} na mochila · +{d.energy} energia
                  </button>
                );
              })}
            </>
          ) : id === 'chest' ? (
            <button onClick={() => open('Mochila')}>Abrir mochila</button>
          ) : id === 'saddle' ? (
            <button onClick={() => open('Montaria')}>Cuidar do cavalo</button>
          ) : id === 'hay' ? (
            <button onClick={() => open('Mochila')}>
              Ver ração e alimentar
            </button>
          ) : (
            <small>
              {id
                ? furniture[id] + ' · Peça decorativa'
                : 'Toque nos objetos para interagir. Em Editar você também encontra peças guardadas.'}
            </small>
          )}
          <button onClick={() => open('')}>Voltar ao campo</button>
        </>
      )}
      <div role="status">{msg}</div>
    </div>
  );
}
