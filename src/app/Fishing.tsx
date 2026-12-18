import { useEffect, useRef, useState } from 'react';
import { fish, fishValues, rarities } from '../content/catalog';
import { farmer } from '../game/farmer';
import {
  paintPond,
  castFrame,
  castMs,
  fishUrl,
  waterUrl,
  line,
  type Trip,
} from '../game/pond';
import type { State } from '../domain/state';
import './fishing.css';

const colors = [
  '#456a61',
  '#236ca2',
  '#765595',
  '#9e4b3f',
  '#915418',
  '#953063',
];
const names = [
  'Faísca',
  'Céu Azul',
  'Pintura',
  'Rastro de Prata',
  'Sol do Vale',
  'Guardião da Lua',
];
function Specimen({ i, hidden = false }: { i: number; hidden?: boolean }) {
  return (
    <i
      className="specimen"
      aria-hidden
      style={{
        backgroundImage: 'url(' + fishUrl + ')',
        backgroundPosition: (i % 3) * 50 + '% ' + Math.floor(i / 3) * 100 + '%',
        filter: hidden ? 'brightness(0) opacity(.38)' : undefined,
        animationDelay: -i * 0.42 + 's',
      }}
    />
  );
}
export function Album({ s }: { s: State }) {
  const count = fish.filter((_, i) => !!s.fish[i]).length;
  const total = fish.reduce(
    (sum, _, i) => sum + fishValues[i]! * (s.fish[i] ?? 0),
    0,
  );
  return (
    <div className="anglerBook">
      <div className="catchTotal">
        <b>
          {count} de {fish.length} espécies
        </b>
        <small>{total} moedas recebidas</small>
      </div>
      {fish.map((name, i) => {
        const n = s.fish[i] ?? 0,
          value = fishValues[i]!;
        return (
          <article key={name}>
            <div className="aquarium">
              <Specimen i={i} hidden={!n} />
            </div>
            <div>
              <strong>{n ? name : 'Ainda não pescado'}</strong>
              {n > 0 && <small>{names[i]}</small>}
              <b style={{ color: colors[i] }}>
                {rarities[i]} · {['70', '20', '6,5', '2,5', '0,9', '0,1'][i]}%
              </b>
              {n > 0 && (
                <small>
                  {n} {n === 1 ? 'captura' : 'capturas'} · {value} moedas por
                  peixe
                  <br />
                  {n * value} moedas recebidas
                </small>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
export function Fishing({ s, trip, n }: { s: State; trip?: Trip; n: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [last, caught] = useState<{ index: number; start?: number }>();
  const start = trip?.start,
    species = trip?.species;
  useEffect(() => {
    if (species === undefined) return;
    const timer = setTimeout(
      () => caught({ index: species, start }),
      Math.max(0, (start ?? 0) + castMs * 0.69 - performance.now()),
    );
    return () => clearTimeout(timer);
  }, [species, start]);
  useEffect(() => {
    const node = ref.current!,
      c = node.getContext('2d')!;
    const pond = new Image(),
      shoal = new Image();
    pond.src = waterUrl;
    shoal.src = fishUrl;
    const idle = farmer(s.appearance, false, false, false, 9, 0);
    const strip = farmer(s.appearance, false, false, false, 9, 8, false);
    let id = 0,
      prev = 0;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function paint(now: number) {
      id = requestAnimationFrame(paint);
      if (now - prev < 40 || !pond.naturalWidth || !shoal.naturalWidth) return;
      prev = now;
      const ms = start === undefined ? 0 : Math.min(castMs, now - start);
      c.imageSmoothingEnabled = false;
      c.fillStyle = '#89b456';
      c.fillRect(0, 0, 450, 232);
      c.save();
      c.translate(-140, -110);
      c.scale(0.87, 0.87);
      paintPond(c, pond, shoal, reduced ? 0 : now / 1000, n);
      c.restore();
      c.save();
      c.translate(357, 169);
      c.scale(-1.62, 1.62);
      const casting = ms > 0 && ms < castMs;
      c.drawImage(
        casting ? strip : idle,
        768 +
          64 * (casting ? castFrame(ms / castMs) : Math.floor(now / 160) % 12),
        0,
        64,
        96,
        -22,
        -61,
        44,
        66,
      );
      if (casting) line(c, shoal, ms, species, 92, -11);
      c.restore();
    }
    id = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(id);
  }, [s.appearance, start, species, n]);
  return (
    <div className="pier">
      <canvas ref={ref} width="450" height="232" aria-label="Pesca no lago" />
      <div aria-live="polite">
        {trip && trip.start === undefined ? (
          'A caminho do lago…'
        ) : trip && (species === undefined || last?.start !== start) ? (
          'De olho na boia…'
        ) : last !== undefined ? (
          <>
            <Specimen i={last.index} />
            <div>
              <b>
                {fish[last.index]} · {rarities[last.index]}
              </b>
              <small>+{fishValues[last.index]} moedas</small>
            </div>
          </>
        ) : n ? (
          'Pesque para descobrir uma espécie'
        ) : (
          'Cultive peixes para voltar a pescar'
        )}
      </div>
    </div>
  );
}
