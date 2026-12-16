const ink = '#301a16';
type Point = [number, number];
export type Transform = (x: number, y: number) => Point;
const identity: Transform = (x, y) => [x, y];
export function hinge(
  cx: number,
  cy: number,
  angle: number,
  dx = 0,
  dy = 0,
): Transform {
  const co = Math.cos(angle),
    si = Math.sin(angle);
  return (x, y) => [
    cx + dx + (x - cx) * co - (y - cy) * si,
    cy + dy + (x - cx) * si + (y - cy) * co,
  ];
}

// Snap the articulated vertices before filling spans. This keeps the edge
// of the sprite a single opaque pixel even on rotated limbs.
export function painter(
  c: CanvasRenderingContext2D,
  transform: Transform = identity,
) {
  function vertex(x: number, y: number): Point {
    const [u, v] = transform(x, y);
    return [Math.round(u), Math.round(v)];
  }
  function edge(a: Point, b: Point) {
    const steps = Math.max(1, Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
    for (let j = 0; j <= steps; j++)
      c.fillRect(
        Math.round(a[0] + ((b[0] - a[0]) * j) / steps),
        Math.round(a[1] + ((b[1] - a[1]) * j) / steps),
        1,
        1,
      );
  }
  function line(color: string, ...xy: number[]) {
    c.fillStyle = color;
    for (let i = 2; i < xy.length; i += 2)
      edge(vertex(xy[i - 2]!, xy[i - 1]!), vertex(xy[i]!, xy[i + 1]!));
  }
  function shape(color: string, border: string, ...xy: number[]) {
    const pts: Point[] = [];
    for (let i = 0; i < xy.length; i += 2) pts.push(vertex(xy[i]!, xy[i + 1]!));
    const ys = pts.map((p) => p[1]);
    const bottom = Math.max(...ys);
    c.fillStyle = color;
    for (let y = Math.min(...ys); y < bottom; y++) {
      const spans: number[] = [];
      let a = pts.at(-1)!;
      for (const b of pts) {
        if (a[1] <= y !== b[1] <= y)
          spans.push(a[0] + ((y + 0.5 - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
        a = b;
      }
      spans.sort((a, b) => a - b);
      for (let j = 0; j < spans.length; j += 2) {
        const left = Math.round(spans[j]!);
        c.fillRect(left, y, Math.round(spans[j + 1]!) - left, 1);
      }
    }
    if (border) {
      c.fillStyle = border;
      for (let j = 0; j < pts.length; j++)
        edge(pts[j]!, pts[(j + 1) % pts.length]!);
    }
  }
  return {
    line,
    fill: (color: string, ...coords: number[]) => shape(color, '', ...coords),
    outline: (color: string, ...coords: number[]) =>
      shape(color, ink, ...coords),
  };
}
