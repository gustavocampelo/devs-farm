import { Fishing } from './Fishing';
import { stock, type Trip } from '../game/pond';
export { Album } from './Fishing';
import { PenCare } from './PenCare';
import type { Greeting } from '../game/habitat';
import { drawHorse, seatLift } from '../game/horse';
import { defaultTack } from '../domain/haven';
import { Art } from './Art';
import { useEffect, useRef, useState } from 'react';
import { farmer } from '../game/farmer';
import {
  fruitValues,
  trees,
  rarities,
  pens,
  catalog,
} from '../content/catalog';
import { cost, footprint } from '../domain/landscape';
import type { State, Payload } from '../domain/state';
export const lessons = [
  [
    'Que bom que chegou!',
    'Sua casa é a central da fazenda. Toque nela ou em Casa para construir, consultar os peixes e melhorar a propriedade.',
  ],
  [
    'Um passo de cada vez',
    'Toque para andar, arraste para explorar. Dois toques no objeto abrem suas opções. Use + e − para ajustar a vista.',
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
export function Guide({
  finish,
  first,
  farm,
}: {
  finish: (name: string) => void;
  first: boolean;
  farm: string;
}) {
  const [title, setTitle] = useState('');
  const done = () => finish(title.trim() || farm);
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
      {first && i === 0 && (
        <label className="welcomeFarm">
          Como se chama a sua fazenda?
          <input
            maxLength={40}
            aria-label="Nome da fazenda"
            placeholder={farm}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
      )}
      <img
        alt={lessons[i]![0]}
        src={import.meta.env.BASE_URL + 'valley/guide' + i + '.gif'}
      />
      <p>{lessons[i]![1]}</p>
      <div className="tabs">
        {i > 0 && <button onClick={() => set(i - 1)}>Voltar</button>}
        <button
          aria-pressed
          onClick={() => (i === lessons.length - 1 ? done() : set(i + 1))}
        >
          {i === lessons.length - 1 ? 'Começar' : 'Próximo'}
        </button>
      </div>
      <button onClick={done}>Pular tutorial</button>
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
          'Vizinhança',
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
        <button
          onClick={() => (s.inventory.plot ? equip('plot') : open('Loja'))}
        >
          <Art id="plot" />
          <span>Canteiro · 1 × 1</span>
          <small>
            {s.inventory.plot
              ? s.inventory.plot + ' na mochila'
              : 'Comprar · 2 moedas'}
          </small>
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
export function Actions({
  trip,
  cast,
  animalIndex,
  greet,
  s,
  o,
  now,
  send,
}: {
  s: State;
  o: State['objects'][number];
  trip?: Trip;
  cast: () => void;
  animalIndex: number;
  greet: (g: Greeting) => void;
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
          <Fishing
            s={s}
            trip={trip?.id === o.id ? trip : undefined}
            n={stock(o, now)}
          />
          <button disabled={!!trip || !stock(o, now)} onClick={cast}>
            <Art id="fish" /> Pescar · {stock(o, now)} peixes
          </button>
          <button
            disabled={!!trip || (o.due ?? 0) > now}
            onClick={() => act('breed')}
          >
            {(o.due ?? 0) > now ? left(o.due!) : 'Cultivar 10 · 25 moedas'}
          </button>
        </>
      )}
      {pen && (
        <PenCare
          appearance={s.appearance}
          start={animalIndex}
          o={o}
          now={now}
          stock={s.inventory.feed ?? 0}
          coins={s.coins}
          act={act}
          greet={greet}
        />
      )}
      {(pen || i >= 0) && tier < 3 && (
        <>
          <button onClick={() => act('upgrade')}>
            <Art id="upgrade" /> Ampliar · {cost(tier)} moedas
          </button>
          <button disabled={s.crystals < 5} onClick={() => act('premium')}>
            <Art id="upgrade" /> Ampliar · 5 cristais
          </button>
        </>
      )}
    </>
  );
}
