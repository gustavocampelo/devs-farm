import { posesInside, type Gesture } from '../game/gestures';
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
  return {
    cell,
    here,
    heading,
    path,
    go,
    walking: !!next,
    target: next ? goal.current.id : undefined,
  };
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
  pose,
  selected,
}: {
  barn: boolean;
  facing?: Position;
  appearance: Appearance;
  walk: Walk;
  seat?: [number, number, number];
  pose: Gesture;
  selected: string;
}) {
  const sleeping = pose === 'sleep';
  const sitting = pose === 'sit';
  const action = walk.walking ? 'walk' : pose;
  const sheet = useMemo(
    () =>
      farmer(
        appearance,
        false,
        false,
        false,
        9,
        posesInside[action],
      ).toDataURL(),
    [appearance, action],
  );
  const { x, y } = seat ? { x: seat[0], y: seat[1] } : walk.here;
  const { x: dx, y: dy } = facing ?? walk.heading;
  const turn = seat?.[2] ?? 0;
  const mirror = seat ? !!(turn % 2) : dx < dy;
  const direction = sleeping
    ? 2
    : sitting
      ? turn >= 2
        ? 0
        : 1
      : action !== 'walk' && action !== 'idle'
        ? 1
        : dx + dy < 0
          ? 0
          : 1;
  const rug =
    selected.startsWith('furn-3') &&
    ['36', '37', '38', '39'].includes(selected.slice(5, 7));
  const height = rug ? 2 : selected === 'stool' && !barn ? 22 : 17;
  const frames = (
    <svg
      x="-24"
      y="-70"
      width="48"
      height="72"
      viewBox="0 0 64 96"
      overflow="hidden"
    >
      <g transform={'translate(' + -768 * direction + ' 0)'}>
        <image
          href={sheet}
          width="3072"
          height="96"
          className={
            walk.walking
              ? 'stride'
              : action === 'idle' || sitting || sleeping
                ? 'breathe'
                : 'gestureFrames'
          }
        />
      </g>
    </svg>
  );
  return (
    <g
      className="resident"
      data-cell={x + ',' + y}
      data-walking={walk.walking}
      data-pose={action}
      style={{
        transform: 'translate(' + floorPoint(x, y, barn).join('px,') + 'px)',
        transitionDuration: stepMs + 'ms',
      }}
    >
      {!seat && <ellipse cx="0" cy="1" rx="16" ry="6" fill="#46262a55" />}
      <g transform={'scale(' + (mirror ? -1 : 1) + ' 1)'}>
        {sleeping ? (
          <g transform={turn >= 2 ? 'translate(0 -40) rotate(180)' : undefined}>
            <g transform="translate(-17 -15) rotate(54) scale(.78)">{frames}</g>
            <g className="quilt">
              <path
                d="M-25 -21L-4 -35Q7 -36 20 -21L-4 -7Z"
                fill="#8d3931"
                stroke="#602c26"
                strokeWidth="1.5"
              />
              <path d="M-23 -21L-5 -33L15 -21L-4 -10Z" fill="#bb6441" />
              <path
                d="M-18 -24L0 -13M-12 -28L6 -17M-18 -17L1 -29M-11 -13L8 -25"
                stroke="#d6a562"
                strokeWidth="2"
              />
              <path
                d="M-6 -33Q3 -34 17 -21"
                fill="none"
                stroke="#f4dbb0"
                strokeWidth="4"
              />
              <path
                d="M-14 -20l10 -7 9 5-9 7z"
                fill="#f1cea0"
                stroke="#763926"
                strokeWidth="1"
              />
              <path d="M-4 -25l2 2 4 1-4 1-2 3-2-3-4-1 4-1Z" fill="#ae4e31" />
            </g>
          </g>
        ) : (
          <g
            transform={
              sitting
                ? 'translate(0 ' + (19 - height) + ')'
                : ['cook', 'water', 'work', 'play', 'reach'].includes(action)
                  ? 'translate(12 ' + (dx + dy > 0 ? 6 : -6) + ')'
                  : undefined
            }
          >
            {frames}
          </g>
        )}
      </g>
      {sleeping && (
        <g
          className="slumber"
          fill="#fff7c3"
          stroke="#563728"
          strokeWidth=".7"
          fontWeight="900"
          fontSize="10"
        >
          <text x="14" y="-46">
            z
          </text>
          <text x="20" y="-56">
            Z
          </text>
        </g>
      )}
    </g>
  );
}
