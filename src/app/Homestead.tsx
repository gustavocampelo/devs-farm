import { drawHorse, seatLift } from '../game/horse';
import { defaultTack } from '../domain/haven';
import { Art } from './Art';
import { useEffect, useRef, useState } from 'react';
import { farmer } from '../game/farmer';
import {
  fish,
  fishValues,
  fruitValues,
  trees,
  rarities,
  pens,
  catalog,
} from '../content/catalog';
import { cost, footprint, hour } from '../domain/landscape';
import type { State, Payload } from '../domain/state';
export const lessons = [
  [
    'Que bom que chegou!',
    'Sua casa é a central da fazenda. Toque nela ou em Casa para construir, consultar os peixes e melhorar a propriedade.',
  ],
  [
    'Um passo de cada vez',
    'Escolha Andar e toque no chão. Mover mapa arrasta a vista. Use + e − para aproximar e a casinha para voltar.',
  ],
  [
    'Seu primeiro canteiro',
    'Em Casa, escolha Canteiro e toque num quadrado livre. Use Arar, Plantar e Regar no mesmo lugar. Arraste para trabalhar em série.',
  ],
  [
    'Da semente à colheita',
    'Acompanhe o relógio. Quando surgir Colher, use o cesto. Venda na Mochila e compre sementes na Loja. A chuva adianta o crescimento.',
  ],
  [
    'Sem pressa',
    'A Fila reserva energia. Cada ação leva três segundos. Pause ou cancele nela. A energia volta aos poucos e Missões dá recompensas.',
  ],
  [
    'Um pomar do seu jeito',
    'Coloque uma muda de 2 × 2 em Casa. Toque na árvore para chacoalhar e receber moedas. Corte para devolver a muda à mochila. Mova os caminhos em Mapa.',
  ],
  [
    'Cuide do lago',
    'Coloque o lago em Casa. Toque nele para pescar ou cultivar dez novos peixes. O álbum guarda as espécies pescadas e os ganhos.',
  ],
  [
    'Uma cerca para os bichos',
    'Em Casa, escolha Cerca de ovelhas. Reserve 3 × 3 espaços e confirme no campo. Em Mapa, compre um macho e uma fêmea. O casal terá uma cria em seis horas se houver vaga.',
  ],
  [
    'Hora da ração',
    'Alimente cada viveiro com ração da Loja. Após 72 horas sem comida os animais morrem, mesmo com o jogo fechado. Melhore o cercado para acomodar mais bichos.',
  ],
  [
    'Agora é com você',
    'Use Visual para mudar a aparência e Opções para exportar a fazenda. A cerca externa cresce nos níveis 30, 60 e 90. Reabra este guia em Casa a qualquer hora.',
  ],
];
export function Guide({ finish }: { finish: () => void }) {
  const [i, set] = useState(0);
  return (
    <div className="lesson">
      <small>
        GUIA DO VALE · {i + 1} / {lessons.length}
      </small>
      <div className="progressDots" aria-hidden="true">
        {lessons.map((l, j) => (
          <i key={l[0]} className={j <= i ? 'filled' : ''} />
        ))}
      </div>
      <h2>{lessons[i]![0]}</h2>
      <img
        alt={lessons[i]![0]}
        src={import.meta.env.BASE_URL + 'valley/guide' + i + '.gif'}
      />
      <p>{lessons[i]![1]}</p>
      <div className="tabs">
        {i > 0 && <button onClick={() => set(i - 1)}>Voltar</button>}
        <button
          aria-pressed
          onClick={() => (i === lessons.length - 1 ? finish() : set(i + 1))}
        >
          {i === lessons.length - 1 ? 'Começar' : 'Próximo'}
        </button>
      </div>
      <button onClick={finish}>Pular tutorial</button>
    </div>
  );
}
export function Fitting({ s, id }: { s: State; id: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [part, index] = id.slice(9).split('-');
  const y =
    part === 'shoes'
      ? 52
      : part === 'bottom'
        ? 39
        : part === 'top' || part === 'dress'
          ? 27
          : 0;
  const h =
    part === 'hair' || part === 'hat' ? 62 : y ? Math.min(96 - y, 56) : 96;
  useEffect(() => {
    const look = { ...s.appearance, [part!]: Number(index) };
    if (part === 'hair') look.hat = 0;
    if (part === 'top' || part === 'bottom') look.dress = 0;
    const canvas = ref.current!,
      ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 64, h);
    ctx.drawImage(farmer(look, true, true), 0, -y);
  }, [s.appearance, part, index, y, h]);
  return (
    <canvas
      aria-hidden
      className="pixel fitting"
      ref={ref}
      width={64}
      height={h}
    />
  );
}
export function Portrait({
  s,
  turn = false,
  motion = 0,
}: {
  s: State;
  turn?: boolean;
  motion?: number;
}) {
  const [view, rotate] = useState(0);
  const riding = motion === 9;
  const direction = [2, 1, 0, 3][view]!;
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!,
      atlas = farmer(
        s.appearance,
        false,
        false,
        riding,
        9,
        riding ? 0 : motion,
      );
    let f = 0;
    const draw = () => {
      if (riding) {
        const frame = f++ % 12;
        ctx.clearRect(0, 0, 126, 156);
        ctx.save();
        ctx.translate(57, 145);
        if (direction === 3) ctx.scale(-1, 1);
        drawHorse(ctx, 12 + frame, s.tack ?? defaultTack);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(
          atlas,
          ((direction === 0 ? 0 : 1) * 12 + frame) * 64,
          0,
          64,
          96,
          -25,
          -105 - seatLift(frame + 12),
          50,
          75,
        );
        ctx.restore();
        return;
      }
      ctx.clearRect(0, 0, 64, 96);
      ctx.drawImage(
        atlas,
        (direction * 12 + (f++ % 12)) * 64,
        0,
        64,
        96,
        0,
        0,
        64,
        96,
      );
    };
    draw();
    if (!motion && matchMedia('(prefers-reduced-motion: reduce)').matches)
      return;
    const h = setInterval(
      draw,
      motion === 1 ? 54 : riding ? 76 : motion ? 110 : 165,
    );
    return () => clearInterval(h);
  }, [s.appearance, direction, motion, riding, s.tack]);
  return (
    <aside className="portrait">
      <canvas
        width={riding ? 126 : 64}
        height={riding ? 156 : 96}
        ref={ref}
        data-motion={motion}
      />
      {turn ? (
        <div className="turntable">
          <button
            aria-label="Girar para a esquerda"
            onClick={() =>
              rotate(riding ? (view === 3 ? 1 : 3) : (view + 3) % 4)
            }
          >
            ‹
          </button>
          <b>
            {riding
              ? view === 3
                ? 'Esquerda'
                : 'Direita'
              : ['Frente', 'Direita', 'Costas', 'Esquerda'][view]}
          </b>
          <button
            aria-label="Girar para a direita"
            onClick={() =>
              rotate(riding ? (view === 3 ? 1 : 3) : (view + 1) % 4)
            }
          >
            ›
          </button>
        </div>
      ) : (
        <b>{s.name}</b>
      )}
    </aside>
  );
}
type Props = {
  s: State;
  send: (p: Payload) => void;
  equip: (id: string) => void;
  open: (id: string) => void;
};
export function Home({ s, send, equip, open }: Props) {
  return (
    <>
      <h3 className="homeHero">
        <Art id="Casa" />
        {s.farmName} · {8 + s.house} × {8 + s.house}
      </h3>
      <div className="tabs roomDoors">
        {['Quarto', 'Celeiro', 'Montaria'].map((m) => (
          <button key={m} onClick={() => open(m)}>
            <Art
              id={
                m === 'Montaria'
                  ? 'horse'
                  : m === 'Celeiro'
                    ? 'decor-9-0'
                    : 'Casa'
              }
            />
            {m === 'Quarto' ? 'Entrar na casa' : m}
          </button>
        ))}
      </div>
      <div className="tabs">
        {[
          'Tutorial',
          'Mapa',
          'Álbum',
          'Visual',
          'Loja',
          'Mochila',
          'Missões',
          'Fila',
          'Opções',
        ].map((m) => (
          <button key={m} onClick={() => open(m)}>
            <Art id={m} />
            {m}
          </button>
        ))}
      </div>
      {s.house < 3 && (
        <article>
          Ampliar casa para {9 + s.house} × {9 + s.house}
          <button
            disabled={s.level < 5 + s.house * 10 || s.coins < cost(s.house)}
            onClick={() =>
              send({ type: 'manage', action: 'house', id: 'home' })
            }
          >
            Nível {5 + s.house * 10} · {cost(s.house)} moedas
          </button>
        </article>
      )}
      <h3>Construir no campo</h3>
      <div className="tabs buildList">
        <button onClick={() => equip('plot')}>
          <Art id="plot" />
          Canteiro · 1 × 1
        </button>
        {['trail', 'pen', 'lake', ...trees, ...pens.slice(1)].map((id) => {
          const i = catalog.find((i) => i.id === id)!;
          const [width, height] = footprint(
            id,
            s.stored.find((o) => o.itemId === id)?.tier,
          );
          return (
            <button
              key={id}
              disabled={!s.inventory[id]}
              onClick={() => equip(id)}
            >
              <Art id={id} />
              {i.name} · {width} × {height} ({s.inventory[id] ?? 0})
            </button>
          );
        })}
      </div>
      <p>
        Toque no campo para posicionar. Compre mais itens na Loja. A cerca
        externa e o portal são fixos.
      </p>
    </>
  );
}
export function Album({ s }: { s: State }) {
  return (
    <>
      {fish.map((name, i) => (
        <article key={name}>
          <svg
            width="72"
            height="54"
            viewBox="0 0 36 27"
            aria-hidden="true"
            shapeRendering="crispEdges"
            style={{
              filter: s.fish[i] ? 'none' : 'brightness(.3) opacity(.35)',
            }}
          >
            <path
              fill="#433345"
              d="M2 7h3v2h3v2h2V8h4V6h3V3h7v3h4v3h4v3h2v6h-4v2h-6v4h-6v-3h-5v-2h-3v-3H8v2H5v2H2z"
            />
            <path
              fill={
                [
                  '#71c3c4',
                  '#5c8bcc',
                  '#87c550',
                  '#ac91d2',
                  '#ffb42d',
                  '#ed747b',
                ][i]
              }
              d="M3 9h2v2h3v5H5v2H3zm8 3h1V9h4V7h11v3h4v3h2v4h-5v2H14v-2h-3z"
            />
            <path fill="#fff0c4" d="M14 16h14v2H14zm3-8h8v2h-8zm9 3h4v4h-4z" />
            <path fill="#30384b" d="M27 12h2v2h-2zm-8 1h4v2h-4z" />
          </svg>
          <div>
            <b>
              {s.fish[i]
                ? [
                    'Faísca',
                    'Céu Azul',
                    'Pintura',
                    'Rastro de Prata',
                    'Sol do Vale',
                    'Guardião da Lua',
                  ][i]
                : 'Ainda não pescado'}
            </b>
            {s.fish[i] && <div>Espécie · {name}</div>}
            <br />
            {rarities[i]} · {['70', '20', '6,5', '2,5', '0,9', '0,1'][i]}%<br />
            {s.fish[i]
              ? s.fish[i] +
                ' capturas · ' +
                fishValues[i] +
                ' moedas por peixe · ' +
                s.fish[i]! * fishValues[i]! +
                ' recebidas'
              : '?'}
          </div>
        </article>
      ))}
    </>
  );
}

function Fishing({ s }: { s: State }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const total = Object.values(s.fish).reduce((n, k) => n + k, 0);
  const prev = useRef(total);
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    const caught = total > prev.current;
    prev.current = total;
    const strip = farmer(s.appearance, false, false, false, 9, 8);
    const start = performance.now();
    let timer = 0;
    function paint() {
      const ms = performance.now() - start;
      const t = caught ? Math.min(ms / 2000, 1) : 0;
      const f = Math.round(t * 11);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#86bcb1';
      ctx.fillRect(0, 0, 174, 96);
      ctx.fillStyle = '#408b94';
      ctx.fillRect(0, 37, 174, 59);
      ctx.fillStyle = '#386e58';
      ctx.fillRect(0, 69, 62, 27);
      ctx.fillStyle = '#92bb55';
      ctx.fillRect(0, 68, 62, 8);
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = i % 2 ? '#87d9c8' : '#6ab3ad';
        ctx.fillRect(
          63 + ((i * 37 + Math.floor(ms / 120)) % 107),
          42 + ((i * 11) % 49),
          9,
          2,
        );
      }
      const cast = Math.sin(Math.PI * t);
      const x = Math.round(76 + 65 * cast),
        y = Math.round(
          76 - 46 * Math.max(0, Math.sin((t - 0.66) * Math.PI * 3)),
        );
      ctx.drawImage(strip, 768 + f * 64, 0, 64, 96, 1, -7, 64, 96);
      ctx.beginPath();
      ctx.moveTo(58, 16 + 9 * (1 - Math.cos((f * Math.PI) / 6)));
      ctx.quadraticCurveTo(x, 22, x, y);
      ctx.strokeStyle = '#fff5cc';
      ctx.stroke();
      ctx.fillStyle = '#f2522d';
      ctx.fillRect(x - 2, y - 3, 5, 7);
      if (t > 0.67 && t < 1) {
        ctx.fillStyle = '#23445c';
        ctx.fillRect(x - 7, y + 3, 14, 8);
        ctx.fillRect(x + 7, y + 1, 4, 11);
        ctx.fillStyle = '#79dbdf';
        ctx.fillRect(x - 6, y + 4, 11, 5);
        ctx.fillStyle = '#fff';
        ctx.fillRect(x - 5, y + 5, 2, 2);
      }
      if (caught && t < 1) timer = window.setTimeout(paint, 60);
    }
    paint();
    return () => clearTimeout(timer);
  }, [total]);
  return (
    <canvas
      ref={ref}
      width={174}
      height={96}
      aria-label="Pesca no lago"
      style={{
        imageRendering: 'pixelated',
        width: '100%',
        maxWidth: 210,
        borderRadius: 8,
      }}
    />
  );
}
export function Actions({
  s,
  o,
  now,
  send,
}: {
  s: State;
  o: State['objects'][number];
  now: number;
  send: Props['send'];
}) {
  const tier = o.tier ?? 0,
    i = trees.indexOf(o.itemId),
    pen = pens.includes(o.itemId),
    size = footprint(o.itemId, tier, o.rotation);
  const act = (action: Extract<Payload, { type: 'manage' }>['action']) =>
    send({ type: 'manage', action, id: o.id });
  const left = (ms: number) =>
    Math.max(0, Math.ceil((ms - now) / 60000)) + ' min';
  return (
    <>
      <small>
        {size.join(' × ')} · {o.x + 1}, {o.y + 1}
      </small>
      {i >= 0 && (
        <button disabled={(o.due ?? 0) > now} onClick={() => act('shake')}>
          {rarities[i]} ·{' '}
          {(o.due ?? 0) > now
            ? left(o.due!)
            : 'Chacoalhar · ' + (3 + tier) + ' × ' + fruitValues[i] + ' moedas'}
        </button>
      )}
      {o.itemId === 'lake' && (
        <>
          <Fishing s={s} />
          <button onClick={() => act('fish')}>
            Pescar · {(o.stock ?? 5) + (o.due && o.due <= now ? 10 : 0)} peixes
          </button>
          <button disabled={(o.due ?? 0) > now} onClick={() => act('breed')}>
            {(o.due ?? 0) > now ? left(o.due!) : 'Cultivar 10 · 25 moedas'}
          </button>
        </>
      )}
      {pen && (
        <>
          <span>
            {o.male ?? 0} ♂ + {o.female ?? 0} ♀ · limite {5 + 5 * tier}
          </span>
          <button onClick={() => act('male')}>
            {['cattle', 'barn-production'].includes(o.itemId) ? 'Boi' : 'Macho'}{' '}
            · 40
          </button>
          <button onClick={() => act('female')}>
            {['cattle', 'barn-production'].includes(o.itemId)
              ? 'Vaca'
              : 'Fêmea'}{' '}
            · 40
          </button>
          <button onClick={() => act('feed')}>
            Alimentar ({s.inventory.feed ?? 0})
          </button>
          {!!o.fed && (
            <small>
              Sem comida, morte em {left(o.fed + 72 * hour)}
              {o.birth ? ' · Cria em ' + left(o.birth) : ''}
            </small>
          )}
        </>
      )}
      {(pen || i >= 0) && tier < 3 && (
        <>
          <button onClick={() => act('upgrade')}>
            Ampliar · {cost(tier)} moedas
          </button>
          <button disabled={s.crystals < 5} onClick={() => act('premium')}>
            Ampliar · 5 cristais
          </button>
        </>
      )}
    </>
  );
}
