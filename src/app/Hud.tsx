import { useEffect, useRef } from 'react';
import { farmer } from '../game/farmer';
import { levels } from '../content/levels';
import { available, energy, reserved } from '../domain/engine';
import type { State } from '../domain/state';
import { Icon } from './ToolArt';

function Miniature({
  look,
  still,
}: {
  still: boolean;
  look: State['appearance'];
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const outfit = JSON.stringify(look);
  useEffect(() => {
    const context = canvas.current!.getContext('2d')!;
    const atlas = farmer(JSON.parse(outfit), true);
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let timer = 0;
    function draw(frame = 0) {
      context.clearRect(0, 0, 58, 58);
      context.imageSmoothingEnabled = false;
      context.drawImage(atlas, 64 * (12 + frame) + 3, 3, 58, 58, 0, 0, 58, 58);
    }
    function blink() {
      window.clearTimeout(timer);
      draw();
      if (!still && !motion.matches && !document.hidden) {
        timer = window.setTimeout(
          () => {
            draw(5);
            timer = window.setTimeout(blink, 130);
          },
          3500 + Math.random() * 2200,
        );
      }
    }
    blink();
    motion.addEventListener('change', blink);
    document.addEventListener('visibilitychange', blink);
    return () => {
      window.clearTimeout(timer);
      motion.removeEventListener('change', blink);
      document.removeEventListener('visibilitychange', blink);
    };
  }, [outfit, still]);
  return <canvas ref={canvas} width={58} height={58} aria-hidden />;
}

const compact = new Intl.NumberFormat('pt-BR', {
  notation: 'compact',
  maximumFractionDigits: 1,
});
function Balance({ kind, n }: { kind: 'coin' | 'gem'; n: number }) {
  const label = kind === 'coin' ? 'moedas' : 'cristais';
  return (
    <div className="purse" title={n + ' ' + label}>
      <Icon name={kind} />
      <b aria-hidden>
        {n >= 100000 ? compact.format(n) : n.toLocaleString('pt-BR')}
      </b>
      <small className="gameReader">
        {n} {label}
      </small>
    </div>
  );
}

export function LevelSummary({ s }: { s: State }) {
  const step = levels[s.level - 1]!;
  const remaining = Math.max(0, step.xp + step.next - s.xp);
  return (
    <div className="levelSummary">
      <Icon name="upgrade" />
      <div>
        <strong>
          Nível {s.level} · {s.xp.toLocaleString('pt-BR')} XP no total
        </strong>
        <small>
          {step.next
            ? remaining.toLocaleString('pt-BR') +
              ' XP para o nível ' +
              (s.level + 1)
            : 'Nível máximo'}
        </small>
      </div>
    </div>
  );
}

export function Hud({
  s,
  now,
  inert,
  preview,
  open,
  exit,
}: {
  s: State;
  now: number;
  inert: boolean;
  preview?: { still: boolean };
  open: (menu: string) => void;
  exit: () => void;
}) {
  const step = levels[s.level - 1]!,
    max = step.next === 0;
  const current = max ? 1 : Math.max(0, Math.min(s.xp - step.xp, step.next));
  const total = energy(s, now).value,
    free = available(s, now),
    held = reserved(s);
  const detail =
    free + ' disponíveis · ' + held + ' reservada · ' + total + ' total';
  const xpInfo = max
    ? 'Nível máximo'
    : step.next - current + ' XP até o nível ' + (s.level + 1);
  return (
    <header
      className={preview ? 'farmHud' : 'summary farmHud'}
      inert={inert || !!preview}
    >
      <div className="farmerTag">
        <button
          type="button"
          className="farmerBadge"
          onClick={() => open('Visual')}
          aria-label={'Personalizar ' + s.name + ' · Nível ' + s.level}
          title={s.name + ' · Personalizar visual'}
        >
          <Miniature still={preview?.still ?? false} look={s.appearance} />
          <b>{s.level}</b>
        </button>
        <div className="gaugeStack">
          <strong title={s.farmName}>{s.farmName}</strong>
          <button
            type="button"
            className="readout stamina"
            aria-label={'Energia · ' + detail + '. Ver fila'}
            title={detail}
            onClick={() => open('Fila')}
          >
            <Icon name="energy" />
            <span className="gauge">
              <b
                className="heldBar"
                style={{ width: (100 * total) / s.energyMax + '%' }}
              />
              <b
                className="fillBar"
                style={{ width: (100 * free) / s.energyMax + '%' }}
              />
            </span>
            <b className="barText">
              {free} / {s.energyMax}
            </b>
          </button>
          <button
            type="button"
            className="readout xpTrack"
            aria-label={s.xp + ' XP no total. ' + xpInfo + '. Ver missões'}
            title={s.xp + ' XP · ' + xpInfo}
            onClick={() => open('Missões')}
          >
            <svg
              viewBox="0 0 20 20"
              className="xpStar"
              shapeRendering="crispEdges"
              aria-hidden="true"
            >
              <path
                fill="#4a2a20"
                d="M8 0h4v3h2v3h6v5h-2v2h-2v6h-4v-2H8v2H4v-6H2v-2H0V6h6V3h2z"
              />
              <path
                fill="#f29425"
                d="M9 2h2v3h2v3h5v2h-2v2h-2v5h-2v-2H8v2H6v-5H4v-2H2V8h5V5h2z"
              />
              <path
                fill="#ffdf4e"
                d="M9 2h2v3h1v3h5v1h-2v2h-3v2H8v2H6v-4H4V8h4V5h1z"
              />
              <path fill="#fffcd5" d="M8 7h2v3H6V9h2z" />
            </svg>
            <span className="gauge">
              <b
                className="fillBar"
                style={{ width: (100 * current) / (step.next || 1) + '%' }}
              />
            </span>
            <b className="barText">{max ? 'MÁX.' : current + ' XP'}</b>
          </button>
        </div>
      </div>
      <div className="purses">
        <Balance kind="coin" n={s.coins} />
        <Balance kind="gem" n={s.crystals} />
      </div>
      {!preview && (
        <button
          type="button"
          className="signOut"
          aria-label="Sair"
          title="Sair"
          aria-haspopup="dialog"
          onClick={exit}
        >
          <Icon name="Sair" />
        </button>
      )}
    </header>
  );
}
