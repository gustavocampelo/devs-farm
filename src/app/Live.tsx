import { logout } from '../services/auth';
import { Wardrobe, Settings, Atlas } from './FieldMenus';
import { Art } from './Art';
import { Stock } from './Stock';
import { animalCall } from '../game/barnSounds';
import { Guide, Home, Actions, Album } from './Homestead';
import { trees, fish, fishValues, pens } from '../content/catalog';
import { hour } from '../domain/landscape';
import { ToolArt } from './ToolArt';
import { useEffect, useRef, useState } from 'react';
import Phaser from 'phaser';
import { Runtime } from '../sync/runtime';
import { Valley, type Controls } from '../game/Valley';
import { available, energy, reserved, growth } from '../domain/engine';
import { catalog, quests, expansions } from '../content/catalog';
import { cultures } from '../content/cultures';

import type { Payload, Task } from '../domain/state';

import './live.css';
import './menus.css';
const labels = {
  walk: 'Andar',
  pan: 'Mover mapa',
  plow: 'Arar',
  plant: 'Plantar',
  water: 'Regar',
  harvest: 'Colher',
  produce: 'Produzir',
  collect: 'Coletar',
};
const menus = [
  'Casa',
  'Loja',
  'Mochila',
  'Missões',
  'Visual',
  'Fila',
  'Mapa',
  'Opções',
];
export function Live({ user }: { user: string }) {
  const [r, set] = useState<Runtime>(),
    [error, fail] = useState('');
  useEffect(() => {
    let active = true,
      session: Runtime | undefined;
    void Runtime.open(user)
      .then((v) => {
        session = v;
        if (active) set(v);
        else v.dispose();
      })
      .catch((e) => fail(String(e)));
    return () => {
      active = false;
      session?.dispose();
    };
  }, [user]);
  return r ? (
    <Field r={r} />
  ) : (
    <main className="loading">{error || 'Preparando a fazenda…'}</main>
  );
}
function Field({ r }: { r: Runtime }) {
  const host = useRef<HTMLDivElement>(null),
    [, tick] = useState(0),
    [menu, open] = useState(r.state.tutorial ? '' : 'Tutorial'),
    [tool, select] = useState<Controls['tool']>('walk');
  const [leaving, setLeaving] = useState(false);
  const [exitError, setExitError] = useState('');
  const exitFrom = useRef('');
  const signingOut = useRef(false);
  const exit = () => {
    exitFrom.current = menu;
    setExitError('');
    open('Sair');
  };
  const leave = async () => {
    if (signingOut.current) return;
    signingOut.current = true;
    setLeaving(true);
    setExitError('');
    try {
      await r.sync();
      await logout();
      location.replace(import.meta.env.BASE_URL);
    } catch {
      signingOut.current = false;
      setLeaving(false);
      setExitError(
        'Não foi possível sair. Verifique a conexão e tente novamente.',
      );
    }
  };
  const [requested, request] = useState('');
  useEffect(() => {
    if (menu !== 'Loja') request('');
  }, [menu]);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!menu) return;
    const el = panel.current!;
    el.scrollTop = 0;
    const stock = menu === 'Loja' || menu === 'Mochila';
    if (!stock || !el.contains(document.activeElement))
      el.focus({ preventScroll: true });
    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const buttons = [
        ...el.querySelectorAll<HTMLElement>(
          'button:not([disabled]):not([hidden]),input:not([disabled]),select',
        ),
      ].filter((b) => b.offsetParent !== null);
      const first = buttons[0],
        last = buttons.at(-1);
      if (
        e.shiftKey &&
        (document.activeElement === first || document.activeElement === el)
      ) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    el.addEventListener('keydown', trap);
    return () => el.removeEventListener('keydown', trap);
  }, [menu]);
  const controls = useRef<Controls>({
    tool: 'walk',
    seed: 'radish',
    open,
    focus: (id) => {
      open('Mapa');
      setTimeout(
        () =>
          document
            .getElementById('object-' + id)
            ?.scrollIntoView({ block: 'center' }),
        60,
      );
    },
    placed: () => {
      const next = controls.current.place?.itemId === 'plot' ? 'plow' : 'walk';
      controls.current.place = undefined;
      controls.current.tool = next;
      select(next);
      tick((n) => n + 1);
    },
  });
  const scene = useRef<Valley | null>(null);
  useEffect(() => {
    const update = () => tick((n) => n + 1),
      off = r.subscribe(update),
      timer = setInterval(update, 500);
    const v = new Valley(r, controls.current);
    scene.current = v;
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: host.current!,
      scale: { mode: Phaser.Scale.RESIZE },
      pixelArt: true,
      backgroundColor: '#83ba72',
      scene: v,
      audio: { noAudio: true },
    });
    let playing = 0;
    const nature = setInterval(() => {
      if (document.hidden || !r.writer || !r.state.tutorial) return;
      const now = r.now();
      if (playing % 27 === 26) {
        const animal = r.state.objects.find((o) => o.male || o.female);
        if (animal) animalCall(animal.itemId);
      }
      if (++playing >= 1800) {
        playing = 0;
        if (Math.random() < 0.33 && now - r.state.weather >= hour / 2)
          void r
            .dispatch({ type: 'manage', id: 'sky', action: 'rain' })
            .catch(() => {});
      }
      for (const o of r.state.objects)
        if (
          pens.includes(o.itemId) &&
          ((o.birth && now >= o.birth) || (o.fed && now >= o.fed + 72 * hour))
        )
          void r
            .dispatch({ type: 'manage', id: o.id, action: 'care' })
            .catch(() => {});
    }, 1000);
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && r.state.tutorial && !signingOut.current) {
        open('');
        controls.current.placed();
      }
    };
    window.addEventListener('keydown', esc);
    return () => {
      off();
      clearInterval(timer);
      clearInterval(nature);
      game.destroy(true);
      window.removeEventListener('keydown', esc);
    };
  }, [r]);
  const s = r.state,
    now = r.now(),
    send = (p: Payload) => {
      const prev = r.state;
      void r
        .dispatch(p)
        .then(() => {
          if (p.type !== 'manage') return;
          const i = fish.findIndex(
            (_, j) => (r.state.fish[j] ?? 0) > (prev.fish[j] ?? 0),
          );
          if (i >= 0) r.notice = fish[i] + ' · +' + fishValues[i] + ' moedas';
          const o = r.state.objects.find((o) => o.id === p.id);
          if (o && ['male', 'female', 'feed'].includes(p.action))
            animalCall(o.itemId);
          if (o && p.action === 'shake') {
            open('');
            scene.current?.shake(o);
          }
          if (p.action === 'shake')
            r.notice =
              'Frutas colhidas · +' + (r.state.coins - prev.coins) + ' moedas';
          if (i >= 0 || p.action === 'shake') r.emit();
        })
        .catch(() => {});
    },
    c = controls.current,
    e = expansions[s.expansion];
  const equip = (itemId: string, id: string = crypto.randomUUID()) => {
    c.place = { id, itemId, rotation: 0 };
    c.tool = 'walk';
    select('walk');
    open('');
  };
  const task = (action: Task['action'], target: string) =>
    send({
      type: 'enqueue',
      action,
      target,
      id: crypto.randomUUID(),
      cropId: action === 'plant' ? c.seed : undefined,
    });
  const cam = scene.current?.cameras?.main;
  return (
    <main className="live">
      <div className="field" ref={host} />
      <div className="summary" inert={!!menu}>
        <button onClick={() => open('Visual')}>
          <strong>{s.farmName}</strong>
          <small>
            Nível {s.level} · {s.xp} XP
          </small>
        </button>
        <span>
          <i className="coin" />
          {s.coins} moedas
          <br />
          <i className="gem" />
          {s.crystals} cristais
        </span>
        <span>
          {available(s, now)} / {s.energyMax} energia{' '}
          <meter
            min={0}
            max={s.energyMax}
            value={available(s, now)}
            aria-label="Energia disponível"
          />
          <small>
            {reserved(s)} reservada · {energy(s, now).value} total
          </small>
        </span>
        <button
          type="button"
          className="signOut"
          aria-haspopup="dialog"
          onClick={exit}
        >
          <Art id="Sair" />
          Sair
        </button>
      </div>
      <div className="zoom" inert={!!menu}>
        {[1, -1].map((d) => (
          <button
            key={d}
            onClick={() => cam?.setZoom(Phaser.Math.Clamp(cam.zoom + d, 1, 4))}
          >
            {d > 0 ? '+' : '−'}
          </button>
        ))}
        <button onClick={() => cam?.centerOn(10, 255)}>⌂</button>
      </div>
      <div className="belt" inert={!!menu}>
        <div className="hint">
          {r.notice ? (
            <button
              onClick={() => {
                r.notice = '';
                r.emit();
              }}
            >
              {r.notice} ×
            </button>
          ) : c.place ? (
            <>
              <button
                onClick={() => {
                  c.place!.rotation = 1 - c.place!.rotation;
                }}
              >
                Girar
              </button>
              <button onClick={c.placed}>Cancelar</button> Escolha o local
            </>
          ) : s.rain > now ? (
            'Chuva · crescimento acelerado'
          ) : s.tasks.length ? (
            <button onClick={() => open('Fila')}>
              {s.paused ? 'Pausada' : labels[s.tasks[0]!.action]} ·{' '}
              {s.tasks.length} na fila
            </button>
          ) : tool === 'plant' ? (
            cultures.find((i) => i.id === c.seed)?.name +
            ' · ' +
            (s.inventory['seed:' + c.seed] ?? 0) +
            ' sementes'
          ) : tool === 'pan' ? (
            'Arraste para explorar'
          ) : tool === 'walk' ? (
            'Toque no destino'
          ) : s.tiles.length ? (
            'Toque ou arraste sobre os canteiros'
          ) : (
            'Casa → Canteiro para começar'
          )}
        </div>
        <div className="tools">
          {(['walk', 'plow', 'plant', 'water', 'harvest', 'pan'] as const).map(
            (k, i) => (
              <button
                key={k}
                aria-pressed={tool === k}
                onClick={() => {
                  c.place = undefined;
                  c.tool = k;
                  select(k);
                }}
              >
                <ToolArt index={i} />
                {labels[k]}
              </button>
            ),
          )}
        </div>
        <nav>
          {menus.map((m) => (
            <button key={m} onClick={() => open(m)}>
              <Art id={m} />
              {m}
              {m === 'Fila' ? ' ' + s.tasks.length : ''}
            </button>
          ))}
        </nav>
      </div>
      {menu && (
        <div
          className="veil"
          onClick={() => {
            if (menu !== 'Tutorial' && !leaving) open('');
          }}
        >
          <section
            ref={panel}
            tabIndex={-1}
            aria-modal="true"
            data-menu={menu}
            className={
              menu === 'Loja' || menu === 'Mochila' ? 'ledger' : 'book'
            }
            role="dialog"
            aria-label={menu}
            onClick={(ev) => ev.stopPropagation()}
          >
            <div className="cap">
              <Art id={menu} />
              <b>{menu}</b>
              {menu !== 'Casa' && menu !== 'Sair' && menu !== 'Tutorial' && (
                <button className="back" onClick={() => open('Casa')}>
                  Casa
                </button>
              )}
              <button
                hidden={menu === 'Tutorial'}
                className="dismiss"
                disabled={leaving}
                aria-label="Fechar"
                onClick={() => open('')}
              >
                Fechar ×
              </button>
            </div>
            {menu === 'Sair' && (
              <div className="exitPrompt">
                <h2>Sair da fazenda?</h2>
                <p>
                  Você vai encerrar a sessão neste dispositivo. Entre com a
                  mesma conta para continuar.
                </p>
                {exitError && <p role="alert">{exitError}</p>}
                <div className="tabs">
                  <button
                    disabled={leaving}
                    onClick={() => open(exitFrom.current)}
                  >
                    Cancelar
                  </button>
                  <button
                    className="signOut"
                    disabled={leaving}
                    onClick={() => void leave()}
                  >
                    {leaving ? 'Saindo…' : 'Confirmar saída'}
                  </button>
                </div>
              </div>
            )}
            {r.notice &&
              menu !== 'Sair' &&
              menu !== 'Mochila' &&
              menu !== 'Loja' && (
                <button
                  onClick={() => {
                    r.notice = '';
                    r.emit();
                  }}
                >
                  {r.notice} ×
                </button>
              )}
            {menu === 'Tutorial' && (
              <Guide
                finish={() => {
                  send({ type: 'tutorial', step: 10 });
                  open('');
                }}
              />
            )}
            {menu === 'Casa' && (
              <Home s={s} open={open} send={send} equip={equip} />
            )}
            {menu === 'Álbum' && <Album s={s} />}
            {(menu === 'Loja' || menu === 'Mochila') && (
              <Stock
                requested={requested}
                r={r}
                shop={menu === 'Loja'}
                open={open}
                equip={equip}

                plant={(id) => {
                  c.place = undefined;
                  c.seed = id;
                  c.tool = 'plant';
                  select('plant');
                  open('');
                }}
              />
            )}
            {menu === 'Fila' && (
              <>
                {!s.tasks.length && (
                  <div className="empty">
                    <Art id="Fila" />
                    <strong>Nenhuma tarefa na fila</strong>
                    <p>Escolha uma ferramenta e toque em um canteiro.</p>
                    <button onClick={() => open('Mapa')}>Ver canteiros</button>
                  </div>
                )}
                <button
                  onClick={() => send({ type: 'pause', paused: !s.paused })}
                >
                  {s.paused ? 'Retomar' : 'Pausar'} fila
                </button>
                {s.tasks.map((t, i) => (
                  <article key={t.id}>
                    <ToolArt
                      index={Math.min(
                        4,
                        [
                          'walk',
                          'plow',
                          'plant',
                          'water',
                          'harvest',
                          'produce',
                          'collect',
                        ].indexOf(t.action),
                      )}
                    />
                    {i + 1}. {labels[t.action]} ·{' '}
                    {s.tiles.some((v) => v.id === t.target)
                      ? 'Canteiro ' +
                        (s.tiles.findIndex((v) => v.id === t.target) + 1)
                      : catalog.find(
                          (v) =>
                            v.id ===
                            s.objects.find((o) => o.id === t.target)?.itemId,
                        )?.name}{' '}
                    {t.status === 'executing' ? ' · Em andamento' : ''}
                    {t.status === 'waiting' ? 'aguardando energia' : ''}
                    <button
                      disabled={t.status === 'executing'}
                      onClick={() => send({ type: 'cancel', id: t.id })}
                    >
                      Cancelar
                    </button>
                  </article>
                ))}
              </>
            )}
            {menu === 'Visual' && (
              <Wardrobe
                s={s}
                send={send}
                shop={(id) => {
                  request(id);
                  open('Loja');
                }}
              />
            )}
            {menu === 'Missões' &&
              [
                ...['plant', 'water', 'harvest'].map((key, i) => ({
                  id: 'daily:' + Math.floor(now / 86400000) + ':' + key,
                  name: 'Hoje · ' + ['Plantar', 'Regar', 'Colher'][i],
                  counter: Math.floor(now / 86400000) + ':' + key,
                  target: 5,
                  coins: 25,
                  xp: 10,
                })),
                ...quests,
              ].map((q) => {
                const n =
                  (q.id.startsWith('daily:') ? s.daily : s.counters)[
                    q.counter
                  ] ?? 0;
                return (
                  <article key={q.id}>
                    <ToolArt
                      index={
                        [
                          'walk',
                          'plow',
                          'plant',
                          'water',
                          'harvest',
                          'sell',
                        ].indexOf(q.counter.split(':').at(-1)!) === 5
                          ? 4
                          : [
                              'walk',
                              'plow',
                              'plant',
                              'water',
                              'harvest',
                            ].indexOf(q.counter.split(':').at(-1)!)
                      }
                    />
                    <div className="objective">
                      <strong>{q.name}</strong>
                      <small>
                        {
                          (
                            {
                              plow: 'Arar',
                              plant: 'Plantar',
                              harvest: 'Colher',
                              water: 'Regar',
                              sell: 'Vender',
                            } as Record<string, string>
                          )[q.counter.split(':').at(-1)!]
                        }{' '}
                        · {Math.min(n, q.target)}/{q.target}
                      </small>
                      <progress value={n} max={q.target} />
                    </div>
                    <button
                      disabled={n < q.target || s.claimed.includes(q.id)}
                      onClick={() => send({ type: 'claim', id: q.id })}
                    >
                      {s.claimed.includes(q.id)
                        ? 'Recebida'
                        : (n >= q.target ? 'Receber · ' : '') +
                          q.coins +
                          ' moedas + ' +
                          q.xp +
                          ' XP'}
                    </button>
                  </article>
                );
              })}
            {menu === 'Mapa' && (
              <>
                <Atlas
                  s={s}
                  go={(x, y) => {
                    cam?.centerOn(x, y);
                    open('');
                  }}
                />
                <div className="tabs">
                  <button onClick={() => equip('plot')}>Novo canteiro</button>
                  {e && (
                    <button
                      disabled={s.level < e.level}
                      onClick={() => send({ type: 'expand' })}
                    >
                      Expandir +500 × 500 · nível {e.level}
                    </button>
                  )}
                  <button
                    onClick={() =>
                      cam?.centerOn(0, (s.size - 1) * 32 - 60) && open('')
                    }
                  >
                    Ver portal
                  </button>
                </div>
                {s.objects.map((o) => (
                  <article key={o.id} id={'object-' + o.id}>
                    <Art id={o.itemId} />
                    {catalog.find((i) => i.id === o.itemId)?.name}
                    <Actions s={s} now={now} o={o} send={send} />
                    <button onClick={() => equip(o.itemId, o.id)}>Mover</button>
                    <button onClick={() => send({ type: 'store', id: o.id })}>
                      {trees.includes(o.itemId)
                        ? 'Cortar e guardar'
                        : 'Guardar'}
                    </button>
                    {catalog.find((i) => i.id === o.itemId)?.category ===
                      'production' && (
                      <button
                        onClick={() =>
                          task(o.readyAt ? 'collect' : 'produce', o.id)
                        }
                      >
                        {o.readyAt ? 'Coletar' : 'Produzir'}
                      </button>
                    )}
                  </article>
                ))}
                {s.tiles.map((p, i) => (
                  <article key={p.id}>
                    <Art id={p.cropId ? 'seed:' + p.cropId : 'plot'} />
                    {p.state !== 'planted' && (
                      <button
                        onClick={() =>
                          send({ type: 'manage', action: 'remove', id: p.id })
                        }
                      >
                        Remover
                      </button>
                    )}
                    Canteiro {i + 1} ·{' '}
                    {p.state === 'virgin'
                      ? 'Terra'
                      : p.state === 'plowed'
                        ? 'Arado'
                        : growth(p, now).ready
                          ? 'Pronto'
                          : Math.ceil(growth(p, now).remaining / 1000) + 's'}
                    {(['plow', 'plant', 'water', 'harvest'] as const).map(
                      (k) => (
                        <button key={k} onClick={() => task(k, p.id)}>
                          {labels[k]}
                        </button>
                      ),
                    )}
                  </article>
                ))}
              </>
            )}
            {menu === 'Opções' && <Settings r={r} exit={exit} />}{' '}
          </section>
        </div>
      )}
    </main>
  );
}
