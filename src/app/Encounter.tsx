import { useRef, useEffect } from 'react';
import { farmer, poses } from '../game/farmer';
import type { Walker } from '../game/Visitors';
import type { State } from '../domain/state';
import type { Interaction } from '../content/friendship';
export function Encounter({
  owner,
  person,
  action,
}: {
  owner: State['appearance'];
  person: Walker;
  action: { type: Interaction; at: number };
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const event = useRef(action);
  useEffect(() => {
    event.current = action;
  }, [action]);
  const costume = JSON.stringify([owner, person.appearance]);
  useEffect(() => {
    const c = ref.current!.getContext('2d')!;
    c.imageSmoothingEnabled = false;
    const actors = (JSON.parse(costume) as Walker['appearance'][]).map((look) =>
      [0, 1, 14].map((k) => farmer(look, false, false, false, 1, k)),
    );
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function draw() {
      if (document.hidden) return;
      const t = performance.now();
      const age = t - event.current.at;
      const mode = age > 2700 ? 'talk' : event.current.type;
      const hug = mode === 'hug',
        playing = mode === 'play';
      const close = hug
        ? still
          ? 1
          : Math.max(0, Math.min(1, age / 680, (2700 - age) / 680))
        : 0;
      const pass = still ? 0.45 : (age / 880) % 1;
      c.clearRect(0, 0, 230, 106);
      for (const [i, parts] of actors.entries()) {
        const x = Math.round(115 + (i ? 1 : -1) * (49 - close * 39));
        const frame = still
          ? 3
          : Math.floor(t / (mode === 'talk' ? 160 : 85) + i * 3) % poses;
        const row = hug && close < 1 ? 1 : playing || hug ? 2 : 0;
        c.save();
        c.translate(x, 0);
        if (i) c.scale(-1, 1);
        c.fillStyle = '#3b593956';
        c.beginPath();
        c.ellipse(0, 95, 18, 4, 0, 0, Math.PI * 2);
        c.fill();
        c.drawImage(
          parts[row]!,
          64 * (poses + frame),
          0,
          64,
          96,
          -32,
          6,
          64,
          96,
        );
        c.restore();
      }
      if (playing) {
        const x = Math.round(115 - 29 * Math.cos(2 * Math.PI * pass)),
          y = Math.round(61 - 40 * Math.abs(Math.sin(2 * Math.PI * pass)));
        c.fillStyle = '#663236';
        c.fillRect(x - 5, y - 4, 11, 9);
        c.fillRect(x - 4, y - 5, 9, 11);
        c.fillStyle = '#e95231';
        c.fillRect(x - 4, y - 3, 9, 7);
        c.fillStyle = '#ffe365';
        c.fillRect(x - 3, y - 4, 6, 4);
        c.fillStyle = 'white';
        c.fillRect(x - 3, y - 3, 3, 2);
      }
      if (hug && close > 0.7) {
        const y = still ? 4 : Math.round(4 + Math.sin(age / 140) * 2);
        for (const [j, row] of [
          '0110110',
          '1221221',
          '1222221',
          '0122210',
          '0012100',
          '0001000',
        ].entries())
          for (const [i, bit] of [...row].entries())
            if (bit !== '0') {
              c.fillStyle = bit === '1' ? '#922343' : '#ff6476';
              c.fillRect(108 + i * 2, y + j * 2, 2, 2);
            }
      }
    }
    draw();
    const timer = window.setInterval(draw, still ? 240 : 83);
    return () => window.clearInterval(timer);
  }, [costume]);
  return <canvas width={230} height={106} ref={ref} aria-hidden />;
}
