import { design } from '../content/furnishings';
export function Piece({ id, turn }: { id: string; turn: number }) {
  const pt = (a: number, b: number, h: number) => {
    for (let n = 0; n < turn; n++) [a, b] = [-b, a];
    return [(a - b) * 0.92, (a + b) * 0.46 - h].join(',');
  };
  const oak = ['#efb461', '#b96f3e', '#844234'],
    pine = ['#7fb89a', '#428575', '#295b54'],
    red = ['#f47b63', '#bc493b', '#963b39'],
    white = ['#fff5cb', '#f4ca8a', '#c89462'],
    blue = ['#8fc6ce', '#438694', '#31526a'];
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    p = oak,
  ) {
    const sides = Array.from({ length: 4 }, (_, i) =>
      pt(x + ([1, 2].includes(i) ? w : 0), y + (i > 1 ? d : 0), z),
    );
    const top = sides.map((s) => {
      const [a, b] = s.split(',');
      return a + ',' + (Number(b) - h);
    });
    return (
      <g stroke="#502f2b" strokeWidth="1.35" strokeLinejoin="round">
        {[0, 1, 2, 3].map((i) => {
          const j = (i + 1) % 4;
          if (![1, 2].includes((i + turn) % 4)) return null;
          return (
            <polygon
              key={i}
              points={[sides[i], sides[j], top[j], top[i]].join(' ')}
              fill={p[((i + turn) % 2) + 1]}
            />
          );
        })}
        <polygon points={top.join(' ')} fill={p[0]} />
        <polyline
          fill="none"
          points={top.slice(0, 3).join(' ')}
          stroke="#fffac6"
          strokeOpacity=".54"
          strokeWidth=".85"
        />
      </g>
    );
  }
  const index = design(id);
  if (index >= 0) {
    const art: React.ReactNode[] = [];
    const v = index % 4,
      cloth = [pine, red, blue, ['#e1a9cd', '#a3618c', '#694460']][v]!;
    const brass = ['#ffe39a', '#e49a38', '#ae562c'],
      walnut = ['#c18254', '#914b38', '#563038'],
      iron = ['#afb6c2', '#646178', '#3c354e'],
      leaf = ['#bdd855', '#60a452', '#317663'];
    const block = (
      x: number,
      y: number,
      z: number,
      w: number,
      d: number,
      h: number,
      p = oak,
    ) => art.push(box(x - w / 2, y - d / 2, z, w, d, h, p));
    const gem = (
      x: number,
      y: number,
      z: number,
      r: number,
      p = cloth,
      h = r,
      a = 0,
    ) =>
      art.push(
        <g transform={'translate(' + pt(x, y, z) + ') rotate(' + a + ')'}>
          <ellipse
            rx={r}
            ry={h}
            fill={p[2]}
            stroke="#482e33"
            strokeWidth="1.25"
          />
          <ellipse cy={-h * 0.17} rx={r * 0.91} ry={h * 0.79} fill={p[1]} />
          <ellipse
            cx={-r * 0.31}
            cy={-h * 0.46}
            rx={r * 0.35}
            ry={h * 0.19}
            fill={p[0]}
          />
        </g>,
      );
    const rod = (
      x: number,
      y: number,
      z: number,
      a: number,
      b: number,
      h: number,
      p = oak,
      w = 2,
    ) =>
      art.push(
        <g strokeLinecap="round">
          {[0, 1].map((i) => (
            <polyline
              key={i}
              points={pt(x, y, z) + ' ' + pt(a, b, h)}
              stroke={i ? p[0] : '#523036'}
              strokeWidth={w + (i ? 0 : 2)}
            />
          ))}
        </g>,
      );
    const legs = (w = 14, d = 9, h = 16) => {
      for (const x of [-w, w])
        for (const y of [-d, d]) {
          block(x, y, 0, 4, 4, h, walnut);
          block(x, y, 1, 5, 5, 3, brass);
        }
    };
    const table = (h = 18) => {
      legs(14, 8, h);
      block(0, 0, h - 2, 34, 21, 4, walnut);
      block(0, 0, h + 2, 37, 24, 3);
    };
    const flower = (x: number, y: number, z: number, p = red) => {
      rod(x, y, z, x, y, z + 10, pine);
      gem(x, y, z + 6, 2, leaf, 5, 50);
      gem(x, y, z + 12, 4, p);
      gem(x, y, z + 13, 1.5, brass);
    };
    switch (Math.floor(index / 4)) {
      case 0: {
        const w = v === 3 ? 39 : 24;
        legs(w / 2 - 4, 8, 12);
        block(0, 0, 11, w, 23, 4, walnut);
        if (v) {
          block(0, -10, 14, w, 5, 22 + v * 2, cloth);
          block(0, -10, 35 + v * 2, w + 2, 6, 3, oak);
          for (let x = -w / 2 + 5; x < w / 2; x += 7)
            gem(x, -6, 31, 1.5, brass);
        }
        block(0, 1, 15, w, 20, 5, cloth);
        if (v >= 2)
          for (const x of [-1, 1])
            block(x * (w / 2 - 2), 1, 16, 5, 23, 10, cloth);
        if (v === 3) block(6, -3, 20, 12, 6, 11, white);
        break;
      }
      case 1:
        table(v ? 18 : 11);
        if (!v) {
          block(-6, 0, 16, 14, 12, 3, pine);
          gem(8, 0, 19, 4, white);
        }
        if (v === 1) {
          block(-5, 3, 23, 15, 12, 1, white);
          gem(9, -4, 26, 4, iron);
          rod(9, -4, 28, 13, -7, 39, white);
        }
        if (v === 2) {
          gem(0, -10, 40, 14, brass, 19);
          gem(0, -10, 40, 11, blue, 16);
          gem(10, 4, 27, 4, red);
        }
        if (v === 3)
          for (let i = 0; i < 36; i++)
            block(
              ((i % 6) - 2.5) * 4,
              (Math.floor(i / 6) - 2.5) * 4,
              23,
              4,
              4,
              1,
              (i + Math.floor(i / 6)) % 2 ? white : iron,
            );
        break;
      case 2: {
        const h = [19, 33, 49, 42][v]!;
        legs(11, 7, 6);
        block(0, 0, 5, 31, 21, h, walnut);
        for (let i = 0; i < (v < 2 ? v + 2 : 2); i++) {
          const x = v < 2 ? 0 : i * 15 - 7.5,
            z = v < 2 ? 6 + i * 10 : 6;
          block(
            x,
            11,
            z,
            v < 2 ? 28 : 14,
            2,
            v < 2 ? 9 : h - 2,
            v === 3 ? blue : cloth,
          );
          gem(x, 13, z + (v < 2 ? 5 : 19), 2, brass);
        }
        block(0, 0, h + 5, 35, 24, 4);
        if (!v) flower(0, 0, 28);
        break;
      }
      case 3:
        block(0, -6, 0, 35, 4, 49, walnut);
        for (const x of [-16, 16]) block(x, 0, 0, 3, 15, 49);
        for (let j = 0; j < 3; j++) {
          const z = j * 16;
          block(0, 0, z, 34, 17, 3);
          if (!v)
            for (let i = 0; i < 6; i++)
              block(
                i * 4.6 - 11,
                1,
                z + 3,
                4,
                10,
                9 + ((i + j) % 5),
                [red, white, blue, pine][(i + j) % 4],
              );
          else
            for (const x of [-10, 0, 10]) {
              if (v === 2) {
                block(x, 2, z + 3, 9, 11, 11, oak);
                block(x, 8, z + 6, 5, 1, 4, white);
              } else {
                gem(x, 3, z + 8, 5, v === 1 ? white : pine, v === 1 ? 6 : 4);
                if (v === 3) gem(x, 3, z + 13, 3, leaf);
              }
            }
        }
        block(0, 0, 48, 38, 18, 4);
        break;
      case 4: {
        const z = [12, 22, 29, 41][v]!;
        gem(0, 0, 3, 10, walnut, 5);
        block(0, 0, 3, 4, 4, z, brass);
        art.push(
          <circle cy={-z - 9} r="30" fill="#ffdf7547" className="glow" />,
        );
        if (!v)
          for (const x of [-9, 0, 9]) {
            rod(0, 0, 12, x, 0, 15, brass);
            block(x, 0, 15, 4, 4, 10, white);
            gem(x, 0, 29, 2, brass, 4);
          }
        else if (v === 2) {
          gem(0, 0, z + 5, 14, red, 17);
          for (const h of [0, 9, 20])
            gem(0, 0, z + h, h === 20 ? 6 : 13, brass, 2);
        } else {
          block(0, 0, z, 21, 21, 4, cloth);
          block(0, 0, z + 4, 18, 18, 11, white);
          block(0, 0, z + 15, 14, 14, 3, cloth);
          gem(0, 0, z + 20, 3, brass);
        }
        break;
      }
      case 5:
        block(0, 0, 0, v === 3 ? 34 : 17, 16, 13, cloth);
        block(0, 0, 11, v === 3 ? 37 : 20, 19, 4, walnut);
        if (v === 1) {
          gem(0, 0, 26, 7, leaf, 16);
          gem(8, 0, 27, 4, pine, 7, 30);
          gem(0, 0, 43, 4, red);
        } else if (v === 2) {
          rod(0, 0, 13, -5, 0, 29, walnut, 5);
          rod(-5, 0, 29, 7, 0, 39, walnut, 4);
          gem(-9, 0, 27, 12, pine, 7);
          gem(6, 0, 41, 15, leaf, 8);
        } else
          for (let i = -2; i <= 2; i++)
            flower(
              i * (v ? 7 : 4),
              (i % 2) * 3,
              15 + Math.abs(i % 2) * 5,
              v ? white : red,
            );
        break;
      case 6:
        if (v === 3) for (const x of [-13, 13]) gem(x, 7, 4, 5, iron);
        table();
        if (!v) {
          gem(0, 0, 25, 14, oak, 6);
          for (let i = 0; i < 6; i++)
            gem(
              i * 4 - 10,
              (i % 2) * 5,
              31,
              i % 2 ? 5 : 4,
              [leaf, red, brass][i % 3],
            );
        }
        if (v === 1)
          for (let i = -1; i <= 1; i++) {
            gem(i * 9, 0, 29, 5, oak, 10, 47);
            rod(i * 9 - 3, 1, 31, i * 9 + 2, 2, 34, white);
          }
        if (v === 2) {
          block(-4, 0, 23, 16, 14, 9, brass);
          gem(-5, 8, 27, 2, oak);
          rod(8, -8, 24, 10, 9, 25, iron, 3);
        }
        if (v === 3) {
          gem(0, 0, 30, 8, blue);
          gem(0, 0, 39, 4, brass);
          rod(5, 0, 31, 12, 0, 37, blue, 4);
          gem(-10, 5, 27, 4, white);
        }
        break;
      case 7:
        if (!v) {
          table();
          gem(0, 0, 25, 11, iron, 5);
          rod(10, -6, 22, 9, -6, 40, brass, 4);
          gem(2, -4, 40, 13, brass, 8, 25);
          gem(-7, -4, 44, 8, oak, 13, -24);
        }
        if (v === 1) {
          block(0, -6, 0, 35, 15, 40, iron);
          block(0, -5, 40, 38, 18, 4, walnut);
          block(0, 7, 17, 36, 14, 5, walnut);
          for (let i = 0; i < 12; i++) {
            block(i * 3 - 16, 6, 22, 3, 10, 2, white);
            if (i % 3) block(i * 3 - 15, 4, 24, 2, 5, 2, iron);
          }
        }
        if (v === 2) {
          for (let h = 0; h < 26; h += 3)
            gem(0, 0, h + 6, 16, h === 24 ? white : h % 12 ? red : brass, 7);
          rod(-14, 3, 31, 10, 0, 33);
          rod(11, 3, 32, -8, 1, 36);
        }
        if (v === 3) {
          table(10);
          for (let i = 0; i < 8; i++)
            block(
              i * 4.5 - 16,
              0,
              15,
              4,
              23 - i,
              4,
              [red, brass, pine, blue][i % 4],
            );
        }
        break;
      case 8:
        block(0, 0, 0, 35, 25, v < 2 ? 14 : 6, v < 2 ? walnut : iron);
        block(
          0,
          0,
          v < 2 ? 14 : 6,
          33,
          23,
          v < 2 ? 20 : 2,
          v === 1 ? pine : blue,
        );
        if (v < 2) block(0, 0, 34, 36, 26, 3, oak);
        if (v === 2) {
          for (let h = 0; h < 3; h++) {
            block(0, 0, 8 + h * 10, 6, 6, 10, iron);
            gem(0, 0, 18 + h * 10, 14 - h * 4, blue, 4);
          }
        } else
          for (let i = -1; i <= 1; i++) {
            gem(
              i * 9,
              v < 2 ? 12 : 0,
              (v < 2 ? 23 : 12) + (i % 2) * 4,
              5,
              v === 1 ? leaf : i ? red : white,
              v === 1 ? 6 : 3,
            );
            gem(
              i * 9 + 2,
              v < 2 ? 13 : 1,
              (v < 2 ? 24 : 13) + (i % 2) * 4,
              1,
              iron,
            );
          }
        break;
      case 9:
        block(0, 0, 0, 40, 35, 1, cloth);
        block(0, 0, 1, 35, 30, 1, white);
        block(0, 0, 2, 31, 26, 1, cloth);
        if (v % 2)
          for (let i = -3; i <= 3; i++)
            block(i * 4, 0, 3, 2, 26, 1, v === 1 ? white : oak);
        else
          for (let i = 0; i < 8; i++)
            gem(
              Math.cos(i * 0.785) * 10,
              Math.sin(i * 0.785) * 10,
              4,
              3,
              v ? brass : red,
              2,
            );
        break;
      case 10:
        legs(14, 8, 11);
        block(0, 0, 9, 36, 21, 7);
        block(0, 0, 16, 33, 18, 3, v === 3 ? blue : walnut);
        if (!v)
          for (let i = -2; i <= 2; i++)
            gem(i * 6, (i % 2) * 5, 22, 5, i % 2 ? red : leaf);
        if (v === 1) {
          block(0, 0, 19, 9, 12, 17, walnut);
          block(0, 1, 29, 24, 20, 6, red);
          gem(0, 0, 37, 11, walnut, 6);
          gem(0, 10, 24, 4, brass);
        }
        if (v === 2) {
          block(0, 0, 18, 30, 17, 13, brass);
          for (const x of [-10, 10]) {
            block(x, 0, 17, 3, 19, 15, white);
            gem(x, 12, 8, 8, walnut);
            gem(x, 12, 8, 4, brass);
          }
        }
        if (v === 3) {
          rod(-14, -6, 17, -14, -6, 37, iron, 4);
          rod(-14, -6, 37, -6, -4, 37, iron, 4);
          gem(-6, -4, 26, 2, blue, 4);
        }
        break;
      case 11:
        if (!v) {
          table();
          block(0, -10, 23, 33, 3, 22, walnut);
          for (let x = -10; x <= 10; x += 10) {
            rod(x, -7, 28, x, -7, 40);
            block(x, -7, 39, 8, 4, 4, iron);
          }
        }
        if (v === 1) {
          block(0, 0, 0, 24, 19, 16, walnut);
          block(0, 0, 16, 20, 14, 4, iron);
          block(0, 0, 20, 11, 10, 9, iron);
          block(0, 0, 29, 32, 13, 8, iron);
        }
        if (v === 2) {
          block(0, 0, 0, 32, 24, 14);
          for (let i = -2; i <= 2; i++) {
            rod(i * 5, 6, 16, i * 5, -6, 21, red, 4);
            gem(i * 5, -7, 23, 3, leaf, 5);
          }
        }
        if (v === 3) {
          legs(10, 6, 36);
          block(0, 0, 14, 31, 4, 31, white);
          block(0, 3, 17, 27, 1, 23, blue);
          gem(5, 4, 34, 4, brass);
          block(0, 4, 17, 27, 1, 8, leaf);
          block(0, 4, 12, 35, 8, 3);
        }
        break;
      case 12:
        if (!v) {
          block(0, 0, 0, 18, 12, 50, walnut);
          block(0, 7, 4, 12, 2, 28, iron);
          rod(0, 9, 31, 0, 9, 12, brass);
          gem(0, 9, 12, 4, brass);
          gem(0, 4, 45, 12, white);
          rod(0, 4, 44, 0, 4, 52, iron, 1);
          rod(0, 4, 44, 5, 4, 44, iron, 1);
        } else {
          legs(10, 8, 20);
          block(0, 0, 19, 26, 16, 3);
          if (v === 1) {
            gem(0, 0, 37, 15, blue);
            gem(-4, 0, 39, 6, leaf, 9);
            gem(8, 0, 34, 4, leaf);
            rod(-9, 0, 18, 9, 0, 55, brass, 1);
          }
          if (v === 2) {
            rod(0, 0, 20, 0, 0, 36, iron, 4);
            rod(-14, 0, 26, 12, 0, 48, brass, 9);
            gem(13, 0, 49, 6, blue, 9);
          }
          if (v === 3) {
            block(0, -5, 22, 32, 3, 24, white);
            gem(-4, -2, 36, 8, leaf);
            rod(-8, -1, 29, 8, -1, 42, blue);
            block(0, -5, 46, 36, 4, 3);
          }
        }
        break;
      case 13:
        block(0, 0, 0, 31, 22, v === 3 ? 31 : 18, v === 3 ? iron : cloth);
        if (v === 1)
          for (let i = -1; i <= 1; i++)
            gem(i * 9, 0, 23, 8, [red, leaf, blue][i + 1]);
        else if (v === 3) {
          block(0, 12, 2, 26, 3, 26, iron);
          gem(0, 15, 16, 6, brass);
        } else {
          block(0, 0, 16, 32, 23, 6, walnut);
          for (const x of [-9, 9]) block(x, 0, 0, 4, 24, 23, brass);
          if (v === 2) rod(-6, 0, 25, 6, 0, 25, walnut, 4);
          else block(0, 12, 12, 6, 3, 8, brass);
        }
        break;
      case 14:
        table(12);
        if (v === 1) {
          block(6, 0, 17, 9, 11, 19, iron);
          block(0, 0, 32, 26, 10, 8, iron);
          rod(-10, 0, 32, -10, 0, 18, iron);
          gem(9, 0, 38, 5, red);
        } else if (v === 2) {
          gem(0, 0, 34, 17, oak);
          gem(0, 0, 34, 13, walnut);
          for (let i = 0; i < 4; i++)
            rod(
              -14 * Math.sin(i * 0.785),
              0,
              34 - 14 * Math.cos(i * 0.785),
              14 * Math.sin(i * 0.785),
              0,
              34 + 14 * Math.cos(i * 0.785),
              white,
              1,
            );
        } else {
          for (const x of [-15, 15]) block(x, 0, 17, 4, 5, 31);
          for (let i = 0; i < 3; i++) {
            block(0, 0, 20 + i * 11, 34, 5, 3);
            if (v)
              block(
                0,
                3,
                16 + i * 11,
                24 - i * 4,
                5,
                10,
                [red, blue, white][i],
              );
          }
          if (!v)
            for (let i = -5; i <= 5; i++)
              rod(i * 2, 4, 18, i * 2, 4, 43, i % 2 ? red : white, 1);
        }
    }
    return (
      <g>
        <ellipse rx="25" ry="11" fill="#45292755" />
        {art.map((part, i) => (
          <g key={i}>{part}</g>
        ))}
      </g>
    );
  }
  const chair = id === 'chair' || id === 'stool' || id === 'table';
  return (
    <g pointerEvents="none">
      <ellipse rx="25" ry="10" fill="#45292748" />
      {id === 'table' && <ellipse rx="27" ry="12" fill="#482b1e22" />}
      {chair ? (
        <>
          {[-9, 6].map((a) =>
            [-9, 6].map((b) => (
              <g key={a + ',' + b}>{box(a, b, 0, 4, 4, 17)}</g>
            )),
          )}
          {id === 'chair' && box(-11, -11, 14, 22, 4, 23)}
          {id === 'table' ? (
            <>
              {box(-18, -16, 16, 36, 32, 5)}
              {[-15, -7, 1, 9].map((x) => (
                <g key={x}>{box(x, -15, 21, 7, 30, 1)}</g>
              ))}
              {box(-6, -17, 22, 11, 34, 1, red)}
              {box(-5, -14, 23, 9, 2, 0.5, white)}
              {box(-5, 12, 23, 9, 2, 0.5, white)}
            </>
          ) : (
            box(-12, -12, 14, 24, 24, 5, pine)
          )}
        </>
      ) : id === 'bed' ? (
        <>
          {box(-13, -19, 1, 26, 38, 9)}
          {box(-13, -20, 6, 26, 4, 20)}
          {box(-12, -16, 10, 24, 34, 5, white)}
          {box(-12, -4, 15, 24, 22, 3, red)}
          {box(-12, -5, 18, 24, 4, 1, white)}
          {box(-9, -15, 15, 18, 8, 3, white)}
          {[-10, 7].map((x) => (
            <g key={x}>{box(x, 0, 18, 3, 17, 0.8, white)}</g>
          ))}
          {box(-2, 5, 18, 5, 5, 1, white)}
          {[-13, 10].map((x) => (
            <g key={x}>
              {box(x, -21, 1, 4, 5, 27)}
              {box(x - 1, -22, 28, 6, 7, 3, white)}
            </g>
          ))}
        </>
      ) : id === 'stove' ? (
        <>
          {box(-13, -13, 1, 26, 26, 24, blue)}
          {box(-10, -11, 25, 7, 7, 31, blue)}
          {box(-14, -14, 21, 28, 28, 4)}
          {turn < 2 && (
            <>
              {box(-10, 12, 5, 20, 2, 13, oak)}
              {box(-8, 14, 7, 16, 1, 8, red)}
              {box(-5, 15, 7, 9, 1, 4, white)}
            </>
          )}
          {box(-6, -4, 25, 15, 14, 9, red)}
          {box(-7, -5, 34, 17, 16, 2, white)}
          {box(-2, 0, 36, 6, 5, 3, blue)}
          <path
            d="M4 -43q8 -5 1 -12t1 -11"
            fill="none"
            stroke="#fff4d6"
            strokeWidth="3"
            opacity=".8"
          />
        </>
      ) : id === 'plant' ? (
        <>
          {box(-8, -8, 1, 16, 16, 15, red)}
          {box(-10, -10, 14, 20, 20, 5, oak)}
          {[-60, -30, 0, 30, 60].map((a) => (
            <ellipse
              key={a}
              cx="0"
              cy="-31"
              rx="6"
              ry="15"
              fill={a % 60 ? '#9abb55' : '#488258'}
              stroke="#345646"
              transform={'rotate(' + a + ' 0 -18)'}
            />
          ))}
        </>
      ) : id === 'lamp' ? (
        <>
          {box(-7, -7, 0, 14, 14, 4)}
          {box(-2, -2, 3, 4, 4, 28)}
          <circle cy="-34" r="27" fill="#ffdd6344" />
          {box(-9, -9, 26, 18, 18, 14, white)}
          {box(-10, -10, 40, 20, 20, 3, red)}
        </>
      ) : id === 'books' ? (
        <>
          {box(-17, -8, 0, 34, 16, 42)}
          {[-13, -6, 1, 8].map((x, i) => (
            <g key={x}>
              {box(
                x,
                -5,
                42,
                6,
                11,
                i % 2 ? 12 : 17,
                [blue, red, pine, white][i],
              )}
            </g>
          ))}
        </>
      ) : id === 'saddle' ? (
        <>
          {box(-12, -6, 0, 24, 12, 22)}
          {box(-14, -11, 22, 28, 22, 4, red)}
          {box(-14, -9, 26, 5, 18, 7)}
        </>
      ) : id === 'hay' ? (
        <>
          {[0, 5, 10, 15].map((z, i) => (
            <g key={i}>{box(-17, -12, z, 34, 24, 5, i % 2 ? oak : white)}</g>
          ))}
          {box(-8, -13, 0, 4, 26, 20, white)}
          {box(6, -13, 0, 4, 26, 20, white)}
        </>
      ) : (
        <>
          {box(-14, -11, 0, 28, 22, id === 'barrel' ? 29 : 18)}
          {box(-15, -12, id === 'barrel' ? 25 : 16, 30, 24, 6, pine)}
          {box(-3, 9, 11, 6, 4, 9, white)}
        </>
      )}
    </g>
  );
}
