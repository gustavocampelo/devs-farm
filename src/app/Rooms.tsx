import { interactionFor, type Gesture } from '../game/gestures';
import {
  BarnScene,
  BarnGames,
  StallButtons,
  Care,
  useBarn,
  PetRow,
  FloorPet,
} from './Barn';
import { Piece, SpritePiece } from './Piece';
import { design } from '../content/furnishings';
import { floorPoint, Resident, useRoomWalk, type Walk } from './RoomWalk';
import { walkable } from '../domain/interior';
import type { Appearance } from '../core/types';
import { chime } from '../game/barnSounds';
import { useState, useRef, useEffect, useMemo } from 'react';
import type { Runtime } from '../sync/runtime';
import { energy } from '../domain/engine';
import {
  layout,
  palette,
  furnitureName,
  recipes,
  coat,
  defaultTack,
  type Layout,
  type Room,
} from '../domain/haven';
import { drawHorse, horseCycle } from '../game/horse';
import { Art } from './Art';
import './rooms.css';
import './interior.css';

type Props = { r: Runtime; open: (menu: string) => void };
export function Stable({ r }: { r: Runtime }) {
  const s = r.state;
  const [colors, dye] = useState(s.tack ?? defaultTack);
  const [msg, note] = useState('');
  const [busy, wait] = useState(false);

  const canvas = useRef<HTMLCanvasElement>(null);
  const [motion, pose] = useState(0);
  useEffect(() => {
    const el = canvas.current!;
    const c = el.getContext('2d')!;
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    let tick = 0;
    function paint() {
      const frame = motion * horseCycle + (tick % horseCycle);
      el.dataset.frame = String(frame);
      c.clearRect(0, 0, el.width, el.height);
      c.save();
      c.translate(50, 88);
      drawHorse(c, frame, colors);
      c.restore();
      tick++;
    }
    if (reduced && !motion) {
      paint();
      return;
    }
    paint();
    const timer = setInterval(
      () => {
        paint();
        if (reduced && tick > horseCycle) clearInterval(timer);
      },
      motion === 1 ? 78 : 128,
    );
    return () => clearInterval(timer);
  }, [motion, colors]);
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
        <canvas
          width={116}
          height={100}
          ref={canvas}
          role="img"
          aria-label="Cavalo da Serra"
        />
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
      <div className="paces" role="group" aria-label="Prévia dos movimentos">
        {['Respirar', 'Trotar', 'Pastar', 'Pata', 'Cabeça'].map((label, i) => (
          <button
            key={label}
            aria-pressed={motion === i}
            onClick={() => pose(i)}
          >
            {label}
          </button>
        ))}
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

function IndoorHorse({ colors }: { colors: number[] }) {
  const ref = useRef<SVGImageElement>(null);
  useEffect(() => {
    const buffer = document.createElement('canvas');
    buffer.width = 122;
    buffer.height = 104;
    const c = buffer.getContext('2d')!;
    c.translate(51, 90);
    let frame = 0;
    const sprites = Array.from({ length: 12 }, (_, i) => {
      c.clearRect(-51, -90, 122, 104);
      drawHorse(c, i, colors);
      return buffer.toDataURL();
    });
    const next = () =>
      ref.current?.setAttribute('href', sprites[frame++ % 12]!);
    next();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(next, 145);
    return () => clearInterval(timer);
  }, [colors]);
  return (
    <image
      ref={ref}
      x="-49"
      y="-77"
      width="105"
      height="90"
      pointerEvents="none"
      style={{ imageRendering: 'pixelated' }}
    />
  );
}
function roomLabel(key: string, barn: boolean) {
  return !barn && key === 'stool'
    ? 'Sofá'
    : !barn && key === 'chair'
      ? 'Poltrona'
      : furnitureName(key);
}
function Floor({
  horse,
  walk,
  appearance,
  lit,
  watered,
  pose,
  items,
  barn,
  yard,
  selected,
  edit,
  choose,
}: {
  horse?: number[];
  walk: Walk;
  appearance: Appearance;
  lit: boolean;
  watered: string[];
  pose: Gesture;
  items: Layout;
  barn: boolean;
  yard: ReturnType<typeof useBarn>;
  selected: string;
  edit: boolean;
  choose: (x: number, y: number, id: string) => void;
}) {
  const sitting = pose === 'sit' || pose === 'sleep';
  const closeUp = !edit && pose !== 'idle' && !!items[selected];
  const [fx, fy] = floorPoint(walk.here.x, walk.here.y, barn);
  const target = items[selected];
  const [tx, ty] = target ? floorPoint(target[0], target[1], barn) : [fx, fy];
  const focusX = sitting ? tx! : (fx! + tx!) / 2,
    focusY = sitting ? ty! : (fy! + ty!) / 2;
  const zoom = pose === 'cook' || pose === 'taste' ? 1.85 : 1.62;
  const camera = closeUp
    ? 'translate(' +
      (241 - Math.max(163, Math.min(319, focusX)) * zoom) +
      'px,' +
      (111 - Math.min(199, focusY - 26) * zoom) +
      'px) scale(' +
      zoom +
      ')'
    : 'translate(0px,0px) scale(1)';
  const pos = (x: number, y: number) => floorPoint(x, y, barn).join(',');
  const free = (x: number, y: number) =>
    !(walk.here.x === x && walk.here.y === y) &&
    !Object.values(items).some(([u, v]) => x === u && y === v);
  const stall = [
    [4, 4],
    [3, 4],
    [2, 4],
  ].find(([x, y]) => free(x!, y!));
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
      viewBox="-14 -139 510 500"
      aria-label={barn ? 'Interior do celeiro' : 'Interior da casa'}
    >
      <defs>
        <radialGradient id="light">
          <stop stopColor="#ffde77" stopOpacity=".92" />
          <stop offset="1" stopColor="#ffdb77" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g className="roomCamera" style={{ transform: camera }}>
        {!barn ? (
          <g pointerEvents="none">
            <image
              href={import.meta.env.BASE_URL + 'valley/parlor.webp'}
              x="-16"
              y="-148"
              width="516"
              height="516"
            />
            <ellipse
              className="glow"
              cx="364"
              cy="137"
              rx="52"
              ry="49"
              fill="url(#light)"
              opacity=".5"
            />
            <g transform="translate(251 237)">
              <SpritePiece base index={3} size={213} />
            </g>
          </g>
        ) : (
          <BarnScene yard={yard} edit={edit} lit={lit} />
        )}
        {Array.from({ length: 30 }, (_, i) => {
          const x = i % 6,
            y = Math.floor(i / 6),
            id =
              Object.keys(items).find(
                (k) => items[k]![0] === x && items[k]![1] === y,
              ) ?? '';
          const active = id && selected === id && !closeUp;
          return (
            <polygon
              key={i}
              points={tile(x, y)}
              data-cell={x + ',' + y}
              data-turn={items[id]?.[2]}
              fill={active ? '#ffe79188' : 'transparent'}
              stroke={active ? '#fff8cb' : edit ? '#ffe6ac' : 'transparent'}
              strokeWidth={active ? 4 : 1.5}
              role="button"
              aria-label={
                id ? roomLabel(id, barn) : 'Espaço ' + (x + 1) + ' ' + (y + 1)
              }
              tabIndex={0}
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
        <g pointerEvents="none">
          {walk.path.map(({ x, y }, i) => (
            <g key={x + ',' + y} transform={'translate(' + pos(x, y) + ')'}>
              {i === walk.path.length - 1 ? (
                <path
                  d="M-30 0L0 -15L30 0L0 15Z"
                  fill="#fff2bd66"
                  stroke="#fff6bf"
                  strokeWidth="2.5"
                />
              ) : (
                <ellipse rx="4" ry="2.7" fill="#fff8c7" stroke="#96533c" />
              )}
            </g>
          ))}
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <circle
              key={i}
              className="dust"
              style={{ animationDelay: -i * 0.7 + 's' }}
              cx={106 + i * 39}
              cy={117 + ((i * 57) % 102)}
              r={i % 2 ? 1.4 : 1}
              fill="#fffdb7"
            />
          ))}
        </g>
        {!barn && !edit && (
          <g pointerEvents="none">
            {free(5, 1) && (
              <g transform="translate(449 214)">
                <SpritePiece base index={15} size={52} />
              </g>
            )}
            {horse && stall && (
              <g transform={'translate(' + pos(stall[0]! - 0.35, 4) + ')'}>
                <SpritePiece base index={12} size={94} />
                <IndoorHorse colors={horse} />
              </g>
            )}
          </g>
        )}
        {Object.entries({
          ...items,
          ...(!edit && yard.positions),
          actor: sitting
            ? items[selected]!
            : ([walk.here.x, walk.here.y, 0] as [number, number, number]),
        })
          .sort(([, a], [, b]) => a[0] + a[1] - b[0] - b[1])
          .map(([id, [x, y, d]]) =>
            id === 'actor' ? (
              <Resident
                facing={yard.facing}
                barn={barn}
                key="actor"
                appearance={appearance}
                walk={walk}
                seat={sitting ? items[selected] : undefined}
                pose={pose}
                selected={selected}
              />
            ) : yard.positions[id] && !edit ? (
              <FloorPet
                key={id}
                yard={yard}
                pet={id}
                pos={pos(x, y)}
                sharing={x === walk.here.x && y === walk.here.y}
              />
            ) : (
              <g
                key={id}
                transform={'translate(' + pos(x, y) + ')'}
                onClick={() => choose(x, y, id)}
              >
                {(id === 'lamp' || Math.floor(design(id) / 4) === 4) && lit && (
                  <circle
                    cy="-32"
                    r="67"
                    fill="url(#light)"
                    className="glow"
                    pointerEvents="none"
                  />
                )}
                {!barn && id === 'stool' ? (
                  <SpritePiece base index={0} size={104} turn={d} />
                ) : (
                  <Piece id={id} turn={d} />
                )}
                {(id === 'plant' || Math.floor(design(id) / 4) === 5) &&
                  watered.includes(id) && (
                    <g pointerEvents="none">
                      {[-1, 0, 1].map((i) => (
                        <g
                          key={i}
                          transform={
                            'translate(' +
                            i * 10 +
                            ' ' +
                            (-32 + Math.abs(i) * 8) +
                            ')'
                          }
                        >
                          <path
                            d="M0 -11Q-7 -1 0 0Q7 -1 0 -11"
                            className="dew"
                            fill="#63d7fe"
                            stroke="#e7fffe"
                          />
                          <circle r="4" fill="#ffb784" stroke="#a15332" />
                          <circle r="1.6" fill="#fff4a9" />
                        </g>
                      ))}
                    </g>
                  )}
                {id === 'stove' && (
                  <g pointerEvents="none" className="steam">
                    <path
                      d="M4 -48q-6 -6 1 -12t1 -10"
                      fill="none"
                      stroke="#fff9ef"
                      strokeWidth="3"
                    />
                  </g>
                )}
                {selected === id && pose === 'play' && (
                  <g
                    className="musicNotes"
                    pointerEvents="none"
                    fill="#ffe48b"
                    stroke="#422936"
                    strokeWidth=".7"
                    fontSize="17"
                  >
                    <text x="-16" y="-44">
                      ♫
                    </text>
                    <text x="5" y="-50">
                      ♪
                    </text>
                  </g>
                )}
                {selected === id && pose === 'work' && (
                  <g className="musicNotes" pointerEvents="none" fill="#ffdc77">
                    <path d="M0 -35l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" />
                  </g>
                )}
                {selected === id && !edit && pose === 'idle' && (
                  <path
                    d="M-6 -66L0 -59L6 -66Z"
                    fill="#ffdc70"
                    stroke="#793a2a"
                    strokeWidth="2"
                  />
                )}
                {selected === id && edit && (
                  <path
                    d="M-6 14L0 20L6 14Z"
                    fill="#fff7bf"
                    stroke="#403127"
                    transform={'rotate(' + (-63 + d * 90) + ')'}
                  />
                )}
                <ellipse
                  rx="23"
                  ry={['lamp', 'stove', 'books'].includes(id) ? 31 : 21}
                  cy={['lamp', 'stove', 'books'].includes(id) ? -25 : -15}
                  fill="transparent"
                />
              </g>
            ),
          )}
        {barn && !edit && <BarnGames yard={yard} />}
      </g>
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
  const items = useMemo(() => draft ?? layout(s, room), [draft, s, room]);
  const label = (key: string) => roomLabel(key, barn);
  const walk = useRoomWalk(items, !!draft, pick, note);
  const [lit, light] = useState(true);
  const [action, animate] = useState<{
    key: string;
    pose: Gesture;
    after?: () => void;
  }>();
  const pose =
    action && action.key === id && !draft && !walk.walking && items[id]
      ? action.pose
      : 'idle';
  const seat = pose === 'sit';
  const perform = (motion: Gesture, after?: () => void) =>
    animate({ key: id, pose: motion, after });
  useEffect(() => {
    if (!action) return;
    if (action.key !== id || draft || walk.walking) {
      animate(undefined);
      return;
    }
    if (action.pose === 'sit' || action.pose === 'sleep') return;
    const timer = window.setTimeout(
      () => {
        if (action.pose === 'cook') {
          animate({ key: id, pose: 'taste' });
          return;
        }
        animate(undefined);
        action.after?.();
      },
      action.after
        ? 420
        : action.pose === 'play'
          ? 3000
          : action.pose === 'read'
            ? 3800
            : action.pose === 'cook'
              ? 1670
              : 1410,
    );
    return () => clearTimeout(timer);
  }, [action, id, draft, walk.walking]);
  const pieceAction = interactionFor(id);
  const [sleep, snooze] = useState(false);
  const [plants, water] = useState<string[]>([]);
  const [page, read] = useState(0);
  const at = items[id];
  const now = r.now(),
    timeout = Math.ceil(((s.restUntil ?? 0) - now) / 60000);
  const en = energy(s, now).value;
  function choose(x: number, y: number, key: string) {
    note('');
    animate(undefined);
    if (!draft) {
      walk.go(x, y, key);
      return;
    }
    if (key) {
      pick(key);
      return;
    }
    if (!draft || !id) return;
    if (walk.cell.x === x && walk.cell.y === y)
      return note('O fazendeiro está neste quadrado.');
    set({ ...items, [id]: [x, y, at?.[2] ?? 0] });
  }
  const yard = useBarn(
    r,
    barn,
    id,
    choose,
    pick,
    note,
    items,
    walk.here,
    !!draft,
    walk.target,
  );
  function nudge(dx: number, dy: number, dr = 0) {
    if (!at) return;
    const x = at[0] + dx,
      y = at[1] + dy;
    if (
      (walk.cell.x === x && walk.cell.y === y) ||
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
        if (!walkable(draft, walk.cell))
          return note('Deixe um caminho livre até todos os móveis.');
        await r.dispatch({ type: 'furnish', room, layout: draft });
        set(undefined);
        pick('');
        note('Decoração salva.');
      } else if (action === 'rest') {
        await r.dispatch({ type: 'rest' });
        perform('sleep');
        snooze(true);
        note(
          'Bom dia! Energia recuperada e 15 minutos a menos na espera de colheitas e produções.',
        );
      } else {
        await r.dispatch({ type: 'cook', crop });
        perform('cook');
        note('Prato preparado e consumido. Energia recuperada!');
      }
    } catch {
      note(r.notice);
    } finally {
      wait(false);
    }
  }
  return (
    <div
      className={
        'room ' +
        (barn ? 'barnHall' : 'cottageHall') +
        (draft ? ' arranging' : '') +
        (Object.keys(items).some(
          (key) => key === 'lamp' || Math.floor(design(key) / 4) === 4,
        ) && !lit
          ? ' night'
          : '')
      }
      role="region"
      aria-label={barn ? 'Celeiro' : 'Interior da casa'}
    >
      {sleep && (
        <div
          className="dream"
          onAnimationEnd={() => {
            snooze(false);
            if (pose === 'sleep') animate(undefined);
          }}
        ></div>
      )}
      <div className="roomBar">
        <button onClick={() => open('')} aria-label="Voltar ao campo">
          ↙ Campo
        </button>
        <div>
          <strong>{barn ? 'Celeiro' : 'Dentro de casa'}</strong>
          <small>
            ⚡ {en}/{s.energyMax} energia
          </small>
        </div>
        <button onClick={() => open('Casa')}>
          <Art id="Casa" />
          Casa
        </button>
        {!draft && (
          <button
            disabled={walk.walking}
            onClick={() => {
              animate(undefined);
              set(items);
              note('');
              pick(items[id] ? id : Object.keys(items)[0] || '');
            }}
          >
            <Art id="edit" /> Editar
          </button>
        )}
      </div>
      <div className="chamber">
        <Floor
          horse={s.pet === 'horse' ? (s.tack ?? defaultTack) : undefined}
          walk={walk}
          lit={lit}
          watered={plants}
          appearance={s.appearance}
          pose={
            yard.reaction?.guest.id === id && !draft
              ? yard.reaction.action === 'play'
                ? 'play'
                : 'reach'
              : pose
          }
          items={items}
          barn={barn}
          yard={yard}
          selected={id}
          edit={!!draft}
          choose={choose}
        />
      </div>
      <div className="roomDock">
        <div role="status">{msg}</div>
        {draft ? (
          <>
            <small>
              Escolha uma peça e toque num espaço livre ou use as setas.
            </small>
            <div className="pieces">
              {palette(s, room, items).map((k) => (
                <button
                  key={k}
                  aria-pressed={id === k}
                  onClick={() => {
                    pick(k);
                    note('');
                  }}
                >
                  {design(k) >= 0 && <Art id={k} />}
                  {label(k)}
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
                <Art id="check" /> Confirmar
              </button>
            </div>
          </>
        ) : (
          <>
            {barn && <PetRow yard={yard} />}
            <div className="pieces">
              {barn && <StallButtons yard={yard} walking={walk.walking} />}
              {Object.keys(items).map((k) => (
                <button
                  key={k}
                  aria-pressed={id === k}
                  onClick={() => {
                    const [x, y] = items[k]!;
                    choose(x, y, k);
                  }}
                >
                  {design(k) >= 0 && <Art id={k} />}
                  {label(k)}
                </button>
              ))}
            </div>
            <div className="roomAction" key={id}>
              {design(id) >= 0 && (
                <button
                  onClick={() => {
                    animate(undefined);
                    set({ ...items });
                  }}
                >
                  Editar posição
                </button>
              )}
              {items[id] && <strong>{label(id)}</strong>}
              {barn && yard.selected ? (
                <Care yard={yard} open={open} />
              ) : id === 'bed' ? (
                <>
                  <small>
                    O descanso recupera toda a energia e adianta colheitas e
                    produções em 15 min. Disponível a cada 30 min.
                  </small>
                  <button
                    onClick={() =>
                      pose === 'sleep' ? animate(undefined) : perform('sleep')
                    }
                  >
                    {pose === 'sleep' ? 'Levantar' : 'Deitar'}
                  </button>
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
                  <div className="kitchen">
                    {recipes.map((d) => {
                      const key = 'product:' + d.crop,
                        n =
                          (s.inventory[key] ?? 0) +
                          (s.inventory[key + ':watered'] ?? 0);
                      return (
                        <button
                          key={key}
                          disabled={
                            !n ||
                            en >= s.energyMax ||
                            busy ||
                            pose === 'cook' ||
                            pose === 'taste'
                          }
                          onClick={() => void act('cook', d.crop)}
                        >
                          <Art id={key} />
                          {d.name} · {n} na mochila · +{d.energy} energia
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : id === 'chest' || Math.floor(design(id) / 4) === 13 ? (
                <button onClick={() => perform('reach', () => open('Mochila'))}>
                  Abrir mochila
                </button>
              ) : id === 'saddle' || design(id) === 41 ? (
                <button
                  onClick={() => perform('reach', () => open('Montaria'))}
                >
                  Cuidar do cavalo
                </button>
              ) : id === 'hay' ? (
                <button
                  onClick={() => perform('inspect', () => open('Mochila'))}
                >
                  Ver ração e alimentar
                </button>
              ) : id === 'lamp' || Math.floor(design(id) / 4) === 4 ? (
                <button
                  onClick={() => {
                    perform('reach');
                    light(!lit);
                  }}
                >
                  {lit ? 'Apagar luz' : 'Acender luz'}
                </button>
              ) : pieceAction?.pose === 'sit' ? (
                <button
                  onClick={() => (seat ? animate(undefined) : perform('sit'))}
                >
                  {seat ? 'Levantar' : 'Sentar'}
                </button>
              ) : id === 'plant' || Math.floor(design(id) / 4) === 5 ? (
                <button
                  disabled={plants.includes(id)}
                  onClick={() => {
                    perform('water');
                    water([...plants, id]);
                  }}
                >
                  {plants.includes(id) ? 'Regada ✓' : 'Regar planta'}
                </button>
              ) : id === 'books' ? (
                <button
                  onClick={() => {
                    perform('read');
                    read((page + 1) % 3);
                  }}
                >
                  {
                    [
                      'Ler diário da fazenda',
                      s.tiles.length +
                        ' canteiros · ' +
                        s.objects.length +
                        (s.objects.length === 1 ? ' objeto' : ' objetos'),
                      'Pratos preparados · ' + (s.counters.cook ?? 0),
                    ][page]
                  }
                </button>
              ) : id === 'table' && barn ? (
                <button onClick={() => perform('reach', () => open('Mochila'))}>
                  Organizar mochila
                </button>
              ) : id === 'table' ? (
                <>
                  <button onClick={() => perform('read')}>Ler receitas</button>
                  <button
                    disabled={!items.stove}
                    onClick={() =>
                      choose(items.stove![0], items.stove![1], 'stove')
                    }
                  >
                    Ir ao fogão
                  </button>
                </>
              ) : id === 'barrel' ? (
                <button
                  onClick={() => {
                    perform('inspect');
                    note('Ração na mochila · ' + (s.inventory.feed ?? 0));
                  }}
                >
                  Conferir estoque
                </button>
              ) : pieceAction ? (
                <button
                  onClick={() => {
                    perform(pieceAction.pose);
                    if (pieceAction.pose === 'play') chime('music');
                  }}
                >
                  {pieceAction.label}
                </button>
              ) : (
                <small>
                  {walk.walking
                    ? 'A caminho…'
                    : barn
                      ? yard.pets.length
                        ? 'Toque em um pet para brincar, fazer carinho ou levar ao campo.'
                        : yard.pair.length
                          ? 'Escolha um animal para se aproximar ou toque no piso para andar.'
                          : 'Toque no pássaro da janela. Seus animais aparecerão nas baias.'
                      : 'Toque no piso para andar ou escolha um móvel para interagir.'}
                </small>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
