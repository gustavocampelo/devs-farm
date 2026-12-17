import { Piece, SpritePiece } from './Piece';
import { design } from '../content/furnishings';
import { Resident, useRoomWalk, type Walk } from './RoomWalk';
import { walkable } from '../domain/interior';
import type { Appearance } from '../core/types';
import { chime } from '../game/barnSounds';
import { useState, useRef, useEffect } from 'react';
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
const pos = (x: number, y: number, h = 0) =>
  [242 + (x - y) * 43, 121 + (x + y) * 21 - h].join(',');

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
  sitting,
  items,
  barn,
  selected,
  edit,
  choose,
}: {
  horse?: number[];
  walk: Walk;
  appearance: Appearance;
  lit: boolean;
  watered: boolean;
  sitting: boolean;
  items: Layout;
  barn: boolean;
  selected: string;
  edit: boolean;
  choose: (x: number, y: number, id: string) => void;
}) {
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
      viewBox={barn ? '0 0 530 346' : '-14 -139 510 500'}
      aria-label={barn ? 'Interior do celeiro' : 'Interior da casa'}
    >
      <defs>
        <linearGradient id="timber" x1="0" y1="0" x2=".3" y2="1">
          <stop stopColor={barn ? '#e6a557' : '#ffcb82'} />
          <stop offset="1" stopColor={barn ? '#a65d35' : '#d28751'} />
        </linearGradient>
        <radialGradient id="light">
          <stop stopColor="#ffde77" stopOpacity=".92" />
          <stop offset="1" stopColor="#ffdb77" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="window" x2="0" y2="1">
          <stop stopColor="#80d3e1" />
          <stop offset="1" stopColor="#fff6bf" />
        </linearGradient>
        <pattern
          id="grain"
          patternUnits="userSpaceOnUse"
          width="86"
          height="42"
        >
          <path
            d="M0 0L86 42 M-43 0L43 42 M43 0L129 42"
            stroke="#7f462d"
            opacity=".34"
            strokeWidth=".8"
          />
          <path
            d="M0 1L86 43M13 18l15 7m22-6l11 5m-50-9l7 3m36 3l12 6"
            stroke="#fff4aa"
            opacity=".48"
          />
          <path
            d="M30 23l8 4m8-15l12 6m-53-2l4 2m52 14l4 2"
            stroke="#965032"
            opacity=".45"
          />
        </pattern>
        <pattern
          id="paper"
          patternUnits="userSpaceOnUse"
          width="14"
          height="18"
        >
          <path
            d={
              barn
                ? 'M3 1V15M9 3V17M5 4l1 9'
                : 'M7 4l2 4-2 4-2-4Z M0 13l2 4M14 13l-2 4'
            }
            fill="none"
            stroke="#fff6cb"
            strokeOpacity=".19"
            strokeWidth=".9"
          />
        </pattern>
      </defs>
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
        <g>
          <path
            d="M20 206L242 96L507 226L285 344Z"
            fill="#352729"
            stroke="#261e22"
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <path
            d="M23 206L285 334L504 227V238L285 345L23 217Z"
            fill="#8b4f36"
            stroke="#542e2c"
            strokeWidth="2"
          />
          <path
            d="M23 208L285 336L504 229"
            stroke="#e99852"
            strokeWidth="4"
            fill="none"
          />
          <path
            d="M24 119L242 12L503 140V228L285 335L24 207Z"
            fill="#52322d"
            stroke="#412729"
            strokeWidth="4"
            strokeLinejoin="round"
          />

          {[0, 1].map((side) => (
            <g
              key={side}
              transform={side ? 'matrix(-1 0 0 1 484 0)' : undefined}
            >
              {Array.from({ length: side ? 6 : 5 }, (_, n) => (
                <g
                  key={n}
                  transform={'translate(' + -43 * n + ' ' + 21 * n + ')'}
                >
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
                  <path
                    d="M202 50v57m4-58v57m32-73v55"
                    stroke="#fff7c5"
                    strokeOpacity=".16"
                    strokeWidth="1.5"
                  />
                  <path
                    d="M199 96l43-21v17l-43 21Z"
                    fill="#723b30"
                    opacity=".45"
                  />
                  <path
                    d="M199 96l43-21m-43 24l43-21"
                    stroke="#713e31"
                    strokeWidth="1.5"
                  />
                  <path d="M199 97l43-21" stroke="#f6c885" strokeWidth="1.5" />
                  <path d="M199 42l43-21" stroke="#8e5038" strokeWidth="11" />
                  <path d="M198 39l43-21" stroke="#ffcd84" strokeWidth="5" />
                  <path d="M199 46l43-21" stroke="#54342e" strokeWidth="2" />
                  {n === 0 && (
                    <path d="M240 18v79" stroke="#754632" strokeWidth="6" />
                  )}
                  <g transform="translate(201 49) skewY(-26)">
                    <rect width="38" height="57" fill="url(#paper)" />
                    <path
                      d="M-1 -4V59M38 -4V59"
                      stroke="#5c3627"
                      opacity=".35"
                      strokeWidth="2"
                    />
                    <path
                      d="M0 62h38M0 -6h38"
                      stroke="#fff4bc"
                      strokeWidth="1.25"
                    />
                    {[3, 34].map((x) => (
                      <g key={x}>
                        {[-4, 63].map((y) => (
                          <circle
                            key={y}
                            cx={x}
                            cy={y}
                            r="1.45"
                            fill="#673326"
                          />
                        ))}
                      </g>
                    ))}
                    {!barn && n === 0 && !side && (
                      <g transform="translate(19 22)">
                        <path d="M0 5v17" stroke="#693624" strokeWidth="3" />
                        <circle
                          cy="23"
                          r="3.5"
                          fill="#ffe392"
                          stroke="#8b552c"
                        />
                        <circle
                          r="13"
                          fill="#85472e"
                          stroke="#512934"
                          strokeWidth="2"
                        />
                        <circle
                          r="10.5"
                          fill="#fff4cc"
                          stroke="#ffbb5e"
                          strokeWidth="1.5"
                        />
                        <path
                          d="M0 -8V0l6 3"
                          stroke="#452131"
                          strokeWidth="2"
                          fill="none"
                        />
                        <circle r="2" fill="#c95326" />
                      </g>
                    )}
                    {n === 4 && side === 1 && (
                      <g transform="translate(19 0)">
                        <circle
                          cy="27"
                          r="27"
                          fill="#ffd64b40"
                          className="glow"
                        />
                        <path d="M0 -7V18" stroke="#4c2c27" strokeWidth="2" />
                        <path
                          d="M-7 20L0 14L7 20V34L0 38L-7 34Z"
                          fill="#e09638"
                          stroke="#563331"
                          strokeWidth="2"
                        />
                        <rect
                          x="-4"
                          y="22"
                          width="8"
                          height="10"
                          fill="#fff6a2"
                          className="glow"
                        />
                        <path
                          d="M-8 20H8M-8 34H8"
                          stroke="#613631"
                          strokeWidth="3"
                        />
                      </g>
                    )}
                  </g>
                  {barn && (
                    <g transform="translate(201 49) skewY(-26)">
                      <path
                        d="M7 0v59M17 0v59M28 0v59"
                        stroke="#762f29"
                        strokeWidth="1.3"
                        opacity=".65"
                      />
                      {(n === 0 || n >= 3) && (
                        <>
                          <path
                            d="M0 0l40 59M40 0L0 59"
                            stroke="#632f28"
                            strokeWidth="8"
                          />
                          <path
                            d="M0 0l40 59M40 0L0 59"
                            stroke="#f6bd78"
                            strokeWidth="5"
                          />
                        </>
                      )}
                      {n === 1 && (
                        <g transform="translate(20 25)">
                          <path
                            d="M-10 -9C-18 17 18 17 10 -9"
                            stroke="#442d2d"
                            strokeWidth="9"
                            fill="none"
                          />
                          <path
                            d="M-10 -9C-18 17 18 17 10 -9"
                            stroke="#ffcd71"
                            strokeWidth="5"
                            fill="none"
                          />
                          {[-10, 10].map((k) => (
                            <circle
                              key={k}
                              cx={k}
                              cy="-6"
                              r="1.5"
                              fill="#94523b"
                            />
                          ))}
                        </g>
                      )}
                    </g>
                  )}
                  {!barn && n === 1 && (
                    <g transform="translate(208 57) skewY(-26)">
                      <rect
                        x="-2"
                        y="-2"
                        width="26"
                        height="23"
                        rx="2"
                        fill="#5b3d30"
                      />
                      <rect width="22" height="19" fill="#ffc36b" />
                      <rect x="2" y="2" width="18" height="15" fill="#9dcdcc" />
                      <circle cx="14" cy="6" r="3" fill="#ffefab" />
                      <path d="M2 16L7 7L13 14L18 9L20 17H2" fill="#467666" />
                    </g>
                  )}
                  {!barn && n === 3 && (
                    <g transform="translate(218 61) skewY(-26)">
                      <path
                        d="M-13 15h27v4h-27"
                        stroke="#562c27"
                        fill="#dd9054"
                        strokeWidth="1.5"
                      />
                      <path
                        d="M-8 5h16l-2 10H-6Z"
                        fill="#bd5640"
                        stroke="#75372e"
                      />
                      {[-1, 0, 1].map((t) => (
                        <g key={t}>
                          <path
                            d={'M0 7L' + t * 7 + ' ' + (t === 0 ? -6 : -2)}
                            stroke="#a6bf54"
                            strokeWidth="2"
                          />
                          <circle
                            cx={t * 7}
                            cy={t === 0 ? -6 : -2}
                            r="3.6"
                            fill={t === 0 ? '#fff3ae' : '#ff9866'}
                          />
                        </g>
                      ))}
                    </g>
                  )}
                  {n === 2 && (
                    <g transform="translate(204 51) skewY(-26)">
                      <rect
                        width="33"
                        height="40"
                        fill="url(#window)"
                        stroke="#6d392b"
                        strokeWidth="5"
                      />
                      <path
                        d="M9 12h15l-3 -2h-4l-3 -3h-3Z"
                        fill="#fffcef"
                        opacity=".8"
                      />
                      <path d="M4 23l7-9 5 5 7-6 7 10V39H4" fill="#6da8a0" />
                      <path d="M0 32L13 20L28 27L33 22V40H0" fill="#73ae59" />
                      <path
                        d="M-2 0h9L3 23l4 17H-2ZM35 0H26l4 23-4 17h9"
                        fill={barn ? '#f9d687' : '#b95541'}
                      />
                      <path d="M-4 41h41" stroke="#734431" strokeWidth="6" />
                      <path d="M-4 40h41" stroke="#ffd277" strokeWidth="3" />
                      <path
                        d="M16 0V40M0 20H33"
                        stroke="#fff1bd"
                        strokeWidth="3"
                      />
                    </g>
                  )}
                </g>
              ))}
            </g>
          ))}
        </g>
      )}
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
            fill={active ? '#ffe79188' : barn ? 'url(#timber)' : 'transparent'}
            stroke={
              active
                ? '#fff8cb'
                : edit
                  ? '#ffe6ac'
                  : barn
                    ? '#a3613e'
                    : 'transparent'
            }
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
        {barn && (
          <g>
            <path d="M27 205L242 100L500 226L285 331Z" fill="url(#grain)" />
            <path
              d="M27 205L242 100L500 226"
              fill="none"
              stroke="#612c24"
              strokeWidth="10"
              opacity=".16"
            />
            {[0, 1].map((n) => (
              <path
                key={n}
                d={
                  n
                    ? 'M361 96l39 18 1 63-135 62-48-21Z'
                    : 'M112 98l39-20 1 66 116 55-41 22Z'
                }
                fill="#fff5a8"
                opacity=".105"
              />
            ))}
            <g transform="translate(285 307)">
              <path
                d="M-31 0L0 -15L31 0L0 15Z"
                fill="#944433"
                stroke="#884232"
                strokeWidth="2"
              />
              <path d="M-24 0L0 -11L24 0L0 11Z" fill="none" stroke="#ffbd69" />
              <path d="M-8 0L0 -4L8 0L0 4Z" fill="#ffda8b" />
            </g>
          </g>
        )}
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
            <g transform={'translate(' + pos(stall[0]! - 0.35, 4, 0) + ')'}>
              <SpritePiece base index={12} size={94} />
              <IndoorHorse colors={horse} />
            </g>
          )}
        </g>
      )}
      {Object.entries({
        ...items,
        actor: sitting
          ? items[selected]!
          : ([walk.here.x, walk.here.y, 0] as [number, number, number]),
      })
        .sort(([, a], [, b]) => a[0] + a[1] - b[0] - b[1])
        .map(([id, [x, y, d]]) =>
          id === 'actor' ? (
            <Resident
              key="actor"
              appearance={appearance}
              walk={walk}
              seat={sitting ? items[selected] : undefined}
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
                watered && (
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
              {selected === id && !edit && (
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
  const label = (key: string) => roomLabel(key, barn);
  const walk = useRoomWalk(items, !!draft, pick, note);
  const [lit, light] = useState(true);
  const [seat, sit] = useState(false);
  const [sleep, snooze] = useState(false);
  const [plant, water] = useState(false);
  const [page, read] = useState(0);
  const at = items[id];
  const now = r.now(),
    timeout = Math.ceil(((s.restUntil ?? 0) - now) / 60000);
  const en = energy(s, now).value;
  function choose(x: number, y: number, key: string) {
    note('');
    sit(false);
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
        snooze(true);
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
        <div className="dream" onAnimationEnd={() => snooze(false)}>
          ✦
        </div>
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
              sit(false);
              set(items);
              note('');
              pick(id || Object.keys(items)[0] || '');
            }}
          >
            Editar
          </button>
        )}
      </div>
      <div className="chamber">
        <Floor
          horse={s.pet === 'horse' ? (s.tack ?? defaultTack) : undefined}
          walk={walk}
          lit={lit}
          watered={plant}
          appearance={s.appearance}
          sitting={
            seat &&
            (id === 'chair' ||
              id === 'stool' ||
              (design(id) >= 0 && design(id) < 4))
          }
          items={items}
          barn={barn}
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
              {id && <strong>{label(id)}</strong>}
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
                  <div className="kitchen">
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
                  </div>
                </>
              ) : id === 'chest' || Math.floor(design(id) / 4) === 13 ? (
                <button onClick={() => open('Mochila')}>Abrir mochila</button>
              ) : id === 'saddle' || design(id) === 41 ? (
                <button onClick={() => open('Montaria')}>
                  Cuidar do cavalo
                </button>
              ) : id === 'hay' ? (
                <button onClick={() => open('Mochila')}>
                  Ver ração e alimentar
                </button>
              ) : id === 'lamp' || Math.floor(design(id) / 4) === 4 ? (
                <button onClick={() => light(!lit)}>
                  {lit ? 'Apagar luz' : 'Acender luz'}
                </button>
              ) : id === 'chair' || id === 'stool' ? (
                <button onClick={() => sit(!seat)}>
                  {seat ? 'Levantar' : 'Sentar'}
                </button>
              ) : id === 'plant' || Math.floor(design(id) / 4) === 5 ? (
                <button disabled={plant} onClick={() => water(true)}>
                  {plant ? 'Regada ✓' : 'Regar planta'}
                </button>
              ) : id === 'books' ? (
                <button onClick={() => read((page + 1) % 3)}>
                  {
                    [
                      'Ler diário da fazenda',
                      s.tiles.length +
                        ' canteiros · ' +
                        s.objects.length +
                        ' objetos',
                      'Pratos preparados · ' + (s.counters.cook ?? 0),
                    ][page]
                  }
                </button>
              ) : id === 'table' && barn ? (
                <button onClick={() => open('Mochila')}>
                  Organizar mochila
                </button>
              ) : id === 'table' ? (
                <button
                  disabled={!items.stove}
                  onClick={() =>
                    choose(items.stove![0], items.stove![1], 'stove')
                  }
                >
                  Ir ao fogão
                </button>
              ) : id === 'barrel' ? (
                <button
                  onClick={() =>
                    note('Ração na mochila · ' + (s.inventory.feed ?? 0))
                  }
                >
                  Conferir estoque
                </button>
              ) : design(id) >= 0 ? (
                <button onClick={() => set({ ...items })}>
                  Editar posição
                </button>
              ) : (
                <small>
                  {walk.walking
                    ? 'A caminho…'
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
