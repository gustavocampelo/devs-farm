import { useEffect, useMemo, useState, useRef } from 'react';
import type { Position, Appearance } from '../core/types';
import { entry, approach, directions, occupiedBy } from '../domain/interior';
import type { Layout } from '../domain/haven';
import { farmer } from '../game/farmer';

const stepMs = 220;
export function useRoomWalk(
  items: Layout,
  editing: boolean,
  pick: (id: string) => void,
  note: (s: string) => void,
) {
  const [cell, stand] = useState(() => entry(items));
  const [path, route] = useState<Position[]>([]);
  const [face, turn] = useState({ x: 1, y: 0 });
  const remaining = useRef(0);
  const goal = useRef({ id: '', x: 0, y: 0 });
  const next = path[0];
  const here = next ?? cell;
  const heading = next ? { x: next.x - cell.x, y: next.y - cell.y } : face;
  function go(x: number, y: number, id: string) {
    const steps = approach(items, here, { x, y });
    if (!steps.length) {
      note('Caminho bloqueado. Escolha outro quadrado.');
      return;
    }
    note('');
    pick('');
    goal.current = { x, y, id };
    if (!next && steps.length === 1) {
      if (id) turn({ x: x - cell.x, y: y - cell.y });
      pick(id);
      return;
    }
    remaining.current = steps.length - (next ? 0 : 1);
    route(next ? [next, ...steps.slice(1)] : steps.slice(1));
  }
  useEffect(() => {
    if (!next) return;
    const timer = window.setTimeout(() => {
      stand(next);
      const target = goal.current;
      const final = --remaining.current === 0;
      turn(
        final && target.id
          ? { x: target.x - next.x, y: target.y - next.y }
          : { x: next.x - cell.x, y: next.y - cell.y },
      );
      if (final) pick(target.id);
      route((p) => p.slice(1));
    }, stepMs);
    return () => clearTimeout(timer);
  }, [next, cell, pick]);
  useEffect(() => {
    if (editing) return;
    function key(e: KeyboardEvent) {
      if (
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        !Object.hasOwn(directions, e.key)
      )
        return;
      e.preventDefault();
      const [dx, dy] = directions[e.key]!;
      const p = { x: here.x + dx, y: here.y + dy };
      go(p.x, p.y, occupiedBy(items, p));
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  return { cell, here, heading, path, go, walking: !!next };
}
export type Walk = ReturnType<typeof useRoomWalk>;

// Project the 6 by 5 walk grid onto the painted floor of each room.
export function floorPoint(x: number, y: number, barn: boolean) {
  return barn
    ? [245 + 34 * x - 40.8 * y, 138 + 17 * x + 20.4 * y]
    : [242 + (x - y) * 43, 121 + (x + y) * 21];
}
export function Resident({
  barn,
  facing,
  appearance,
  walk,
  seat,
}: {
  barn: boolean;
  facing?: Position;
  appearance: Appearance;
  walk: Walk;
  seat?: [number, number, number];
}) {
  const sitting = !!seat;
  const sheet = useMemo(() => {
    const atlas = farmer(appearance, false, false, sitting, 2);
    const strip = document.createElement('canvas');
    strip.width = atlas.width;
    strip.height = 192;
    strip.getContext('2d')!.drawImage(atlas, 0, 0);
    return strip.toDataURL();
  }, [appearance, sitting]);
  const { x, y } = seat ? { x: seat[0], y: seat[1] } : walk.here;
  const { x: dx, y: dy } = facing ?? walk.heading;
  const direction = sitting ? 1 : dx + dy < 0 ? 0 : 1;
  return (
    <g
      className="resident"
      data-cell={x + ',' + y}
      data-walking={walk.walking}
      style={{
        transform: 'translate(' + floorPoint(x, y, barn).join('px,') + 'px)',
        transitionDuration: stepMs + 'ms',
      }}
    >
      {!sitting && <ellipse cx="0" cy="1" rx="16" ry="6" fill="#46262a55" />}
      <g transform={'scale(' + (dx < dy ? -1 : 1) + ' 1)'}>
        <svg
          x="-24"
          y={sitting ? -74 : -70}
          width="48"
          height="72"
          viewBox={'0 ' + (walk.walking ? 96 : 0) + ' 64 96'}
          overflow="hidden"
        >
          <g transform={'translate(' + -768 * direction + ' 0)'}>
            <image
              href={sheet}
              width="3072"
              height="192"
              className={walk.walking ? 'stride' : 'breathe'}
            />
          </g>
        </svg>
      </g>
    </g>
  );
}
