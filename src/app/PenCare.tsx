import { farmer, poses as frames } from '../game/farmer';
import type { State } from '../domain/state';
import { Icon } from './ToolArt';
import { useEffect, useRef, useState } from 'react';
import { hour } from '../domain/landscape';
import { animalCall } from '../game/barnSounds';
import { drawAnimal } from '../game/companion';
import {
  count,
  handlerPose,
  habitatPose,
  landscape,
  normalized,
  residentKind,
  shelterUrl,
  shelter,
  type Enclosure,
  type Greeting,
} from '../game/habitat';
import './penCare.css';

const breeds: Record<string, [string, string]> = {
  pen: ['Carneiro', 'Ovelha'],
  coop: ['Galo', 'Galinha'],
  cattle: ['Boi', 'Vaca'],
  donkey: ['Burrinho', 'Burrinha'],
  aviary: ['Pássaro ♂', 'Pássaro ♀'],
  duck: ['Pato', 'Pata'],
  rabbit: ['Coelho', 'Coelha'],
  goat: ['Bode', 'Cabra'],
};
function remaining(ms: number) {
  const minutes = Math.max(0, Math.ceil(ms / 60000));
  return minutes >= 60
    ? Math.floor(minutes / 60) + ' h ' + (minutes % 60) + ' min'
    : minutes + ' min';
}
type Target = { x: number; y: number; index: number; radius: number };
type Props = {
  appearance: State['appearance'];
  start: number;
  o: Enclosure;
  now: number;
  stock: number;
  coins: number;
  act: (action: 'male' | 'female' | 'feed') => void;
  greet: (g: Greeting) => void;
};

export function PenCare({
  appearance,
  start,
  o,
  now,
  stock,
  coins,
  act,
  greet,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const targets = useRef<Target[]>([]);
  const greeting = useRef<Greeting | undefined>(undefined);
  const [selected, pick] = useState(start);
  const [expanded, expand] = useState(false);
  const [message, note] = useState('');
  const n = count(o),
    limit = 5 + 5 * (o.tier ?? 0);
  const index = n ? selected % n : 0;
  const [male, female] =
    breeds[o.itemId === 'barn-production' ? 'cattle' : o.itemId]!;
  const feeding = !!o.fed && now - o.fed < 7000;
  const expires = (o.fed ?? 0) + 72 * hour - now;
  const state = useRef({ o, now, selected: index, sampled: 0 });
  useEffect(() => {
    state.current = { o, now, selected: index, sampled: performance.now() };
  }, [o, now, index]);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => note(''), 2300);
    return () => clearTimeout(t);
  }, [message]);
  useEffect(() => {
    const el = canvas.current!;
    const c = el.getContext('2d')!;
    const steps = farmer(appearance, false, false, false, 1, 1);
    const petting = farmer(appearance, false, false, false, 1, 14);
    const img = new Image();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let timer: number | undefined;
    img.onload = () => {
      const back = landscape(state.current.o, false, img),
        front = landscape(state.current.o, true, img);
      const { cx, cy, width, height } = normalized;
      const { lampX, lampY } = shelter(state.current.o);
      const light = c.createRadialGradient(lampX, lampY, 0, lampX, lampY, 12);
      light.addColorStop(0, '#fff6b4');
      light.addColorStop(0.35, '#ffbe4266');
      light.addColorStop(1, '#ffbd3200');
      function draw() {
        if (document.hidden) return;
        const { o, selected, sampled } = state.current;
        const t = performance.now(),
          now = state.current.now + (t - sampled),
          sign = o.rotation ? -1 : 1;
        c.setTransform(3, 0, 0, 3, 0, 0);
        c.clearRect(0, 0, width, height);
        c.translate(cx, cy);
        c.scale(sign, 1);
        c.drawImage(back, -cx, -cy, width, height);
        c.globalAlpha = still
          ? 0.4
          : 0.53 + 0.14 * Math.sin(t * 0.004) + 0.05 * Math.sin(t * 0.012);
        c.fillStyle = light;
        c.fillRect(lampX - 12, lampY - 12, 24, 24);
        c.globalAlpha = 1;
        const food = o.fed && now - o.fed < 7000;
        if (food) {
          c.fillStyle = '#784322';
          c.fillRect(-11, 13, 22, 7);
          c.fillStyle = '#d99049';
          c.fillRect(-10, 14, 20, 4);
          c.fillStyle = '#ffe58b';
          for (let i = 0; i < 15; i++)
            c.fillRect(
              ((i * 7) % 19) - 10,
              12 + Math.sin(i * 23 + t * 0.005) * 1.3,
              2,
              2,
            );
        }
        const poses = Array.from({ length: count(o) }, (_, index) => ({
          ...habitatPose(
            o,
            index,
            still ? 0 : t,
            still ? state.current.now : now,
            still ? undefined : greeting.current,
          ),
          index,
        })).sort((a, b) => a.y - b.y);
        targets.current = [];
        for (const p of poses) {
          const y = p.y - p.jump;
          if (p.index === selected) {
            c.beginPath();
            c.ellipse(p.x, p.y, 32 * p.size, 12 * p.size, 0, 0, Math.PI * 2);
            c.strokeStyle = '#fff6ae';
            c.lineWidth = 1.3;
            c.stroke();
          }
          c.save();
          if (p.swim) {
            c.beginPath();
            c.ellipse(
              p.x,
              p.y,
              (28 + 3 * Math.sin(t * 0.005)) * p.size,
              5 * p.size,
              0,
              0,
              Math.PI * 2,
            );
            c.strokeStyle = '#efffff';
            c.lineWidth = 0.9;
            c.stroke();
            c.beginPath();
            c.rect(-100, -110, 200, 110 + p.y);
            c.clip();
          }
          c.translate(p.x, y);
          c.scale(p.flip ? -p.size : p.size, p.size);
          drawAnimal(c, p.kind, p.frame);
          c.restore();
          targets.current.push({
            x: cx + p.x * sign,
            y: cy + y - 29 * p.size,
            radius: Math.max(9, 43 * p.size),
            index: p.index,
          });
        }
        const visit = greeting.current;
        const target = poses.find((p) => p.index === visit?.index);
        const handler = visit && target && handlerPose(visit, t, target);
        if (handler) {
          const h = handler;
          c.save();
          c.translate(h.x, h.y + 2);
          c.scale(h.flip ? -1 : 1, 1);
          c.fillStyle = '#38203640';
          c.beginPath();
          c.ellipse(0, 0, 10, 4, 0, 0, Math.PI * 2);
          c.fill();
          c.drawImage(
            h.walk ? steps : petting,
            (h.dir * frames + (still ? 3 : h.frame)) * 64,
            0,
            64,
            96,
            -20,
            -57,
            40,
            60,
          );
          c.restore();
        }
        c.save();
        if (handler && visit?.gate?.front) {
          c.beginPath();
          c.rect(-cx, -cy, width, height);
          c.rect(visit.gate.x * 0.76 - 15, visit.gate.y * 0.72 - 28, 30, 54);
          c.clip('evenodd');
        }
        c.drawImage(front, -cx, -cy, width, height);
        c.restore();
        const reaction = greeting.current;
        if (reaction && t >= reaction.at && t - reaction.at < 1900) {
          const f = (t - reaction.at) / 1900;
          c.globalAlpha = still ? 1 : Math.min(1, (1 - f) * 4);
          for (const p of poses) {
            if (p.index !== reaction.index && !reaction.call) continue;
            c.save();
            c.translate(p.x, p.y - p.jump - 74 * p.size - (still ? 0 : 12 * f));
            c.scale(sign, 1);
            c.fillStyle = reaction.call ? '#ffe391' : '#ff4754';
            c.strokeStyle = '#683923';
            c.lineWidth = 1;
            const path = new Path2D(
              reaction.call
                ? 'M0 -5 L1 -1 L5 0 L1 1 L0 5 L-1 1 L-5 0 L-1 -1 Z'
                : 'M0 4 L-5 -1 V-4 H-2 L0 -2 L2 -4 H5 V-1 Z',
            );
            c.fill(path);
            c.stroke(path);
            c.restore();
          }
          c.globalAlpha = 1;
        }
      }
      draw();
      timer = window.setInterval(
        () => {
          draw();
          const g = greeting.current;
          if (g && !g.call) {
            const age = performance.now() - g.at;
            if (g.failed) {
              note(g.failed);
              greeting.current = undefined;
            } else if (age >= 0 && age < 1900) note('Carinho recebido!');
            else if (age > 2650) greeting.current = undefined;
          }
        },
        still ? 200 : 70,
      );
    };
    img.src = shelterUrl;
    return () => {
      img.onload = null;
      window.clearInterval(timer);
    };
  }, [o.itemId, o.tier, appearance]);
  function touch(i: number, call = false) {
    if (!n || i >= n) return;
    pick(i);
    const kind = residentKind(o, i);
    const g: Greeting = { id: o.id, index: i, at: performance.now(), call };
    greeting.current = g;
    greet(g);
    if (call) animalCall(kind);
    note(
      g.failed ??
        (call ? 'O grupo ouviu seu chamado!' : 'A caminho do cercado…'),
    );
  }
  return (
    <div className={'penCare' + (expanded ? ' near' : '')}>
      <div className="pastureWindow">
        <canvas
          width={normalized.width * 3}
          height={normalized.height * 3}
          ref={canvas}
          aria-label="Animais do recinto"
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            const x = ((e.clientX - box.left) * normalized.width) / box.width,
              y = ((e.clientY - box.top) * normalized.height) / box.height;
            const closest = targets.current
              .map((p) => ({ ...p, d: Math.hypot(p.x - x, p.y - y) }))
              .filter((p) => p.d <= p.radius)
              .sort((a, b) => a.d - b.d)[0];
            if (closest) touch(closest.index);
          }}
        />
        <button
          className="nearToggle"
          aria-pressed={expanded}
          onClick={() => expand(!expanded)}
        >
          {expanded ? 'Reduzir' : 'Ampliar vista'}
        </button>
        <b>
          {n} / {limit}
        </b>
      </div>
      {n > 0 && (
        <>
          <div className="herdPicker">
            <button
              aria-label="Animal anterior"
              disabled={n === 1}
              onClick={() => pick((index + n - 1) % n)}
            >
              ‹
            </button>
            <strong>
              {index < (o.male ?? 0) ? male : female} · {index + 1} de {n}
            </strong>
            <button
              aria-label="Próximo animal"
              disabled={n === 1}
              onClick={() => pick((index + 1) % n)}
            >
              ›
            </button>
          </div>
          <div className="careButtons">
            <button onClick={() => touch(index)}>
              <Icon name="heart" /> Fazer carinho
            </button>
            <button disabled={feeding} onClick={() => touch(index, true)}>
              Chamar grupo
            </button>
          </div>
          <small aria-live="polite">
            {message ||
              (feeding
                ? 'Comendo juntos…'
                : 'Toque em um animal para fazer carinho.')}
          </small>
          <div className="foodClock">
            <progress
              value={Math.max(0, expires)}
              max={72 * hour}
              aria-label="Tempo de alimento restante"
            />
            <small>
              {expires > 0
                ? (expires <= 6 * hour
                    ? 'Risco de morte em '
                    : 'Alimento por ') + remaining(expires)
                : 'Sem alimento'}
              {o.birth ? ' · Cria em ' + remaining(o.birth - now) : ''}
            </small>
          </div>
          <button
            className="feedHerd"
            disabled={!stock || feeding || expires <= 0}
            onClick={() => act('feed')}
          >
            {feeding
              ? 'Comendo…'
              : stock
                ? 'Alimentar · 1 ração (' + stock + ')'
                : 'Sem ração · compre na loja'}
          </button>
        </>
      )}
      <small>
        {n
          ? n === limit
            ? 'Recinto cheio'
            : (o.male ?? 0) + ' ♂ · ' + (o.female ?? 0) + ' ♀'
          : 'Escolha os primeiros animais do recinto.'}
      </small>
      <div className="careButtons">
        <button disabled={n >= limit || coins < 40} onClick={() => act('male')}>
          + {male} · 40
        </button>
        <button
          disabled={n >= limit || coins < 40}
          onClick={() => act('female')}
        >
          + {female} · 40
        </button>
      </div>
    </div>
  );
}
