import { habitatIds, shelterUrl, tileSize } from '../game/habitat';
import { barnFilter } from '../game/door';
import { defaultAppearance } from '../core/game';
import { useState } from 'react';
import type { State, Payload } from '../domain/state';
import { Portrait, Fitting } from './Homestead';
import { clothing, type Layer } from '../data/cosmetics';
import { ramps } from '../data/palette';
import { Art } from './Art';
import { footprint } from '../domain/landscape';
import { trees, pens, catalog, decorFrames } from '../content/catalog';
import { gridToWorld } from '../game/rendering/isometric';
import type { Runtime } from '../sync/runtime';
import { mock } from '../services/auth';
const labels: Record<Layer, string> = {
  body: 'Corpo',
  hair: 'Cabelo',
  hat: 'Chapéu',
  dress: 'Vestido',
  top: 'Blusa',
  bottom: 'Calça',
  shoes: 'Calçado',
  accessory: 'Acessório',
};
export function Wardrobe({
  s,
  send,
  shop,
}: {
  s: State;
  send: (p: Payload) => void;
  shop: (id: string) => void;
}) {
  const [layer, change] = useState<Layer>('hair'),
    [tone, setTone] = useState<'skin' | 'hairColor' | 'primary' | 'secondary'>(
      'skin',
    );
  const [motion, preview] = useState(0);
  const [onlyOwned, filter] = useState(false);
  const [before, beforeChange] = useState(s.appearance);
  const [name, rename] = useState(s.name),
    [farm, renameFarm] = useState(s.farmName);
  const save = (patch: Partial<State['appearance']>) => {
    if (Object.keys(patch).length) beforeChange(s.appearance);
    send({
      type: 'avatar',
      appearance: { ...s.appearance, ...patch },
      name: name.trim() || s.name,
      farmName: farm.trim() || s.farmName,
    });
  };
  return (
    <div className="studio">
      <div className="dressing">
        <Portrait s={s} turn motion={motion} />
        <div className="names">
          <label>
            Fazendeiro
            <input
              aria-label="Nome"
              value={name}
              onChange={(e) => rename(e.target.value)}
              maxLength={30}
              onBlur={() => {
                if (!name.trim()) rename(s.name);
                else if (name !== s.name) save({});
              }}
            />
          </label>
          <label>
            Fazenda
            <input
              aria-label="Fazenda"
              value={farm}
              maxLength={40}
              onChange={(e) => renameFarm(e.target.value)}
              onBlur={() => {
                if (!farm.trim()) renameFarm(s.farmName);
                else if (farm !== s.farmName) save({});
              }}
            />
          </label>
        </div>
      </div>
      <div className="studioControls">
        <div className="filters" aria-label="Movimento do fazendeiro">
          {[
            'Parado',
            'Andar',
            'Arar',
            'Plantar',
            'Regar',
            'Colher',
            '',
            '',
            'Pescar',
            'Cavalgar',
          ].map(
            (name, i) =>
              name && (
                <button
                  key={name}
                  aria-pressed={motion === i}
                  onClick={() => preview(i)}
                >
                  {name}
                </button>
              ),
          )}
        </div>
        <div className="atelier">
          <strong>Paleta</strong>
          <button
            disabled={JSON.stringify(before) === JSON.stringify(s.appearance)}
            onClick={() => save(before)}
          >
            Desfazer
          </button>
        </div>
        <div className="filters">
          {(['skin', 'hairColor', 'primary', 'secondary'] as const).map(
            (k, i) => (
              <button
                key={k}
                aria-pressed={tone === k}
                onClick={() => setTone(k)}
              >
                {['Pele', 'Cabelo', 'Roupa', 'Detalhes'][i]}
              </button>
            ),
          )}
        </div>
        <div className="swatches">
          {ramps
            .slice(tone === 'skin' ? 12 : 0, tone === 'skin' ? 24 : 16)
            .map((r, i) => (
              <button
                aria-label={'Tom ' + (i + 1)}
                key={i}
                style={{
                  background:
                    'linear-gradient(135deg,' +
                    r[3] +
                    ' 0 24%,' +
                    r[2] +
                    ' 24% 72%,' +
                    r[1] +
                    ' 72%)',
                }}
                aria-pressed={s.appearance[tone] === i}
                onClick={() => save({ [tone]: i })}
              >
                {s.appearance[tone] === i ? '✓' : ''}
              </button>
            ))}
        </div>
        <div className="atelier">
          <strong>Guarda-roupa</strong>
          <button
            onClick={() =>
              save({
                ...defaultAppearance,
                body: s.appearance.body,
                skin: s.appearance.skin,
              })
            }
          >
            Visual clássico
          </button>
          <button aria-pressed={onlyOwned} onClick={() => filter(!onlyOwned)}>
            {onlyOwned ? '✓ ' : ''}Só minhas peças
          </button>
        </div>
        <div className="filters">
          {(Object.keys(labels) as Layer[]).map((k) => (
            <button
              key={k}
              aria-pressed={layer === k}
              onClick={() => change(k)}
            >
              {labels[k]}
            </button>
          ))}
        </div>
        <div className="outfits">
          {clothing[layer].map((v, i) => {
            const id = 'cosmetic:' + layer + '-' + i,
              owned = i < 2 || s.inventory[id],
              conflict =
                ['top', 'bottom'].includes(layer) && s.appearance.dress > 0;
            if (onlyOwned && !owned) return null;
            return (
              <button
                className="slot"
                key={id}
                aria-pressed={!conflict && s.appearance[layer] === i}
                onClick={() =>
                  owned
                    ? save({ ...(conflict ? { dress: 0 } : {}), [layer]: i })
                    : shop(id)
                }
              >
                <Fitting s={s} id={id} />
                <span>{v}</span>
                {owned ? (
                  <small className="owned">
                    {!conflict && s.appearance[layer] === i
                      ? '✓ Em uso'
                      : 'Vestir'}
                  </small>
                ) : (
                  <small>
                    <i className="coin" />
                    {40 + i * 25}
                  </small>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
export function Atlas({
  s,
  selected,
  inspect,
  go,
}: {
  s: State;
  selected?: string;
  inspect: (id: string) => void;
  go: (x: number, y: number) => void;
}) {
  const n = s.size;
  const [zoom, setZoom] = useState(n > 30);
  const focus =
    [...s.objects, ...s.tiles].find((o) => o.id === selected) ?? s.position;
  const units = zoom ? Math.min(14, n) : n;
  const offset = (v: number) =>
    Math.min(n - units, Math.max(0, v - Math.floor(units / 2)));
  const ox = offset(focus.x),
    oy = offset(focus.y);
  const box = [
    ((ox - 0.02 * units) * 100) / n,
    ((oy - 0.02 * units) * 100) / n,
    (104 * units) / n,
    (104 * units) / n,
  ].join(' ');
  function tap(x: number, y: number) {
    if (x < 8 + s.house && y < 8 + s.house) return inspect('home');
    const object = s.objects.find((o) => {
      const [w, h] = footprint(o.itemId, o.tier, o.rotation);
      return x >= o.x && y >= o.y && x < o.x + w && y < o.y + h;
    });
    const id = object?.id ?? s.tiles.find((t) => t.x === x && t.y === y)?.id;
    if (id) return inspect(id);
    center(x, y);
  }
  const [cursor, point] = useState<{ x: number; y: number } | null>(null);
  const center = (x: number, y: number) => {
    const p = gridToWorld(x, y);
    go(p.x, p.y);
  };
  return (
    <div className="atlas">
      <svg
        viewBox={box}
        aria-label="Mapa da propriedade. Use as setas para escolher um espaço e Enter para centralizar."
        role="button"
        tabIndex={0}
        onBlur={() => point(null)}
        onKeyDown={(e) => {
          const { x, y } = cursor ?? s.position;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            tap(x, y);
          }
          if (!e.key.startsWith('Arrow')) return;
          e.preventDefault();
          const step = e.shiftKey ? 10 : 1;
          point({
            x: Math.min(
              n - 1,
              Math.max(
                0,
                x +
                  (e.key === 'ArrowRight'
                    ? step
                    : e.key === 'ArrowLeft'
                      ? -step
                      : 0),
              ),
            ),
            y: Math.min(
              n - 1,
              Math.max(
                0,
                y +
                  (e.key === 'ArrowDown'
                    ? step
                    : e.key === 'ArrowUp'
                      ? -step
                      : 0),
              ),
            ),
          });
        }}
        onClick={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          const at = (v: number) =>
            Math.max(
              0,
              Math.min(units - 1, Math.floor((v * 1.04 - 0.02) * units)),
            );
          tap(
            ox + at((e.clientX - b.left) / b.width),
            oy + at((e.clientY - b.top) / b.height),
          );
        }}
      >
        <rect
          width={100}
          height={100}
          rx={3}
          fill="#abd36a"
          stroke="#895136"
          strokeWidth="2"
        />
        <g transform={'scale(' + 100 / n + ')'}>
          <defs>
            <pattern
              id="meadow"
              width="2"
              height="2"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M0 0H2V2"
                fill="none"
                stroke="#719c444d"
                strokeWidth=".09"
              />
              <path
                d="M.7 1l.2 .25.22-.4"
                fill="none"
                stroke="#65933f77"
                strokeWidth=".13"
              />
            </pattern>
          </defs>
          {units <= 100 && <rect width={n} height={n} fill="url(#meadow)" />}
          <g transform={'scale(' + (8 + s.house) / 40 + ')'}>
            <rect width={40} height={40} fill="#93b952" />
            <path
              d="M5 16h30v20H5z"
              fill="#ffe1a0"
              stroke="#724331"
              strokeWidth="2"
            />
            <path
              d="M2 19L7 5H33L38 19Z"
              fill="#cf6039"
              stroke="#724331"
              strokeWidth="2"
            />
            <path d="M7 9H33M5 14H35" stroke="#f69150" strokeWidth="2" />
            <path d="M16 36V25h8v11M8 25h5v6H8zM27 25h5v6h-5z" fill="#395c56" />
          </g>
          {s.tiles.map((t) => (
            <rect
              key={t.id}
              x={t.x}
              y={t.y}
              width={1}
              height={1}
              stroke={selected === t.id ? '#fff3ad' : '#6d482d'}
              strokeWidth={selected === t.id ? 0.15 : 0.06}
              fill={t.cropId ? '#407947' : '#ac6336'}
            />
          ))}
          {s.objects.map((o) => {
            const [w, h] = footprint(o.itemId, o.tier, o.rotation);
            const lake = o.itemId === 'lake',
              tree = trees.indexOf(o.itemId),
              pen = pens.includes(o.itemId);
            const item = catalog.find((i) => i.id === o.itemId);
            const frame = decorFrames.get(o.itemId),
              slot = habitatIds.indexOf(o.itemId);
            const asset = lake
              ? 'valley/pool'
              : tree >= 0
                ? tree % 2
                  ? 'valley/blossom'
                  : 'valley/orchard'
                : pen
                  ? 'assets/fence'
                  : o.itemId === 'trail'
                    ? ''
                    : item?.category === 'production'
                      ? 'assets/barn'
                      : '';
            return (
              <g key={o.id} transform={'translate(' + o.x + ' ' + o.y + ')'}>
                <title>
                  {item?.name} · {o.x + 1}, {o.y + 1}
                </title>
                <rect
                  width={w}
                  height={h}
                  rx={lake ? 0.65 : 0.12}
                  fill={
                    lake
                      ? '#76c7cd'
                      : tree >= 0
                        ? '#86b84a'
                        : pen
                          ? '#e6be79'
                          : '#f5d38a'
                  }
                  stroke={
                    selected === o.id ? '#fffde1' : pen ? '#9b5b2c' : '#936333'
                  }
                  strokeWidth={selected === o.id ? 0.17 : 0.05}
                />
                <g
                  transform={
                    o.rotation
                      ? 'translate(' + w + ' 0) scale(-1 1)'
                      : undefined
                  }
                >
                  {pen ? (
                    <svg
                      width={w}
                      height={h}
                      viewBox={[
                        (slot % 3) * tileSize,
                        Math.floor(slot / 3) * tileSize,
                        tileSize,
                        tileSize,
                      ].join(' ')}
                    >
                      <image
                        href={shelterUrl}
                        width={tileSize * 3}
                        height={tileSize * 3}
                      />
                    </svg>
                  ) : (
                    asset && (
                      <image
                        href={import.meta.env.BASE_URL + asset + '.png'}
                        width={w}
                        height={h}
                      />
                    )
                  )}
                  {o.itemId.startsWith('decor-9-') ? (
                    <image
                      href={import.meta.env.BASE_URL + 'valley/stable.webp'}
                      width={w}
                      height={h}
                      style={{
                        filter: barnFilter(Number(o.itemId.split('-')[2])),
                      }}
                    />
                  ) : (
                    frame !== undefined && (
                      <svg
                        width={w}
                        height={h}
                        viewBox={[
                          (frame % 16) * 64,
                          Math.floor(frame / 16) * 64,
                          64,
                          64,
                        ].join(' ')}
                      >
                        <image
                          href={import.meta.env.BASE_URL + 'valley/decor.png'}
                          width={1024}
                          height={640}
                        />
                      </svg>
                    )
                  )}
                </g>
                {pen && (
                  <text
                    textAnchor="middle"
                    x={w / 2}
                    y={h * 0.83}
                    fontSize={0.72}
                    fill="#4e2e1d"
                  >
                    {(o.male ?? 0) + (o.female ?? 0)}
                  </text>
                )}
              </g>
            );
          })}
        </g>
        <circle
          cx={(100 * (s.position.x + 0.5)) / n}
          cy={(100 * (s.position.y + 0.5)) / n}
          r={Math.min(3, 45 / n)}
          fill="#194a45"
          stroke="#fff4ce"
          strokeWidth={Math.min(1.2, 19 / n)}
        />
        {cursor && (
          <circle
            cx={(100 * (cursor.x + 0.5)) / n}
            cy={(100 * (cursor.y + 0.5)) / n}
            r={58 / n}
            stroke="#802d27"
            strokeWidth={12 / n}
            fill="none"
          />
        )}
        <path fill="#57382c" d="M91 95h10v6H91z" />
      </svg>
      <div>
        <strong>{s.farmName}</strong>
        <p>
          {n} × {n} espaços · {s.tiles.length}{' '}
          {s.tiles.length === 1 ? 'canteiro' : 'canteiros'}
        </p>
        <p>
          {cursor
            ? 'Espaço ' +
              (cursor.x + 1) +
              ', ' +
              (cursor.y + 1) +
              ' · Enter para centralizar'
            : 'Toque em um item para editar ou na grama para ir até lá.'}
        </p>
        <div className="keymap">
          <span>● Você</span>
          <span>▧ Canteiro</span>
          <span>▰ Caminho</span>
        </div>
        <button aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
          {zoom ? 'Ver tudo' : 'Ampliar mapa'}
        </button>{' '}
        <button onClick={() => center(s.position.x, s.position.y)}>
          Fazendeiro
        </button>{' '}
        <button onClick={() => center((7 + s.house) / 2, (7 + s.house) / 2)}>
          Ver casa
        </button>
      </div>
    </div>
  );
}
export function Settings({ r, exit }: { r: Runtime; exit: () => void }) {
  const [status, set] = useState('');
  const silent = localStorage.getItem('farm-muted') === 'yes';
  async function sync() {
    set('Sincronizando…');
    try {
      await r.sync();
      set('');
    } catch {
      set('Não foi possível sincronizar.');
    }
  }
  async function download() {
    try {
      const data = await r.export(),
        link = document.createElement('a');
      link.href = URL.createObjectURL(
        new Blob([JSON.stringify(data)], { type: 'application/json' }),
      );
      link.download = 'fazenda.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      set('Arquivo de progresso gerado.');
    } catch {
      set('Não foi possível exportar o progresso.');
    }
  }
  return (
    <div className="settings">
      <article>
        <Art id="Mochila" />
        <div>
          <strong>Progresso</strong>
          <p role="status">
            {mock ? 'Prévia local · ' : ''}
            {status || r.status}
            <br />
            <small>Salvamento automático · verificação a cada 3 min</small>
          </p>
        </div>
        <button
          disabled={status === 'Sincronizando…'}
          onClick={() => void sync()}
        >
          Sincronizar
        </button>
        <button onClick={() => void download()}>Exportar</button>
      </article>
      <article>
        <Art id="pet-0" />
        <div>Sons do jogo</div>
        <button
          role="switch"
          aria-checked={!silent}
          onClick={() => {
            localStorage.setItem('farm-muted', silent ? 'no' : 'yes');
            r.emit();
          }}
        >
          {silent ? 'Desligados' : 'Ligados'}
        </button>
      </article>
      <article>
        <Art id="Casa" />
        <div>
          <strong>Instalar Devs Farm</strong>
          <p>
            No iPhone, abra o Safari e escolha Compartilhar → Adicionar à Tela
            de Início. No Android, procure Instalar aplicativo no menu do
            navegador.
          </p>
        </div>
      </article>
      <article>
        <Art id="Visual" />
        <div>
          <strong>{r.state.name}</strong>
          <p>{r.state.farmName}</p>
        </div>
        <button onClick={exit}>Sair</button>
      </article>
    </div>
  );
}
