import { ToolArt } from './ToolArt';
import { useEffect, useRef, useState } from 'react';
import Phaser from 'phaser';
import { Runtime } from '../sync/runtime';
import { Valley, type Controls } from '../game/Valley';
import { available, energy, reserved, growth } from '../domain/engine';
import { catalog, quests, expansions, productions } from '../content/catalog';
import { cultures } from '../content/cultures';
import { clothing } from '../data/cosmetics';
import type { Payload, Task } from '../domain/state';
import { logout, mock } from '../services/auth';
import './live.css';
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
    [menu, open] = useState(''),
    [cat, category] = useState('seed'),
    [tool, select] = useState<Controls['tool']>('plow');
  const controls = useRef<Controls>({
    tool: 'plow',
    seed: 'radish',
    placed: () => {
      controls.current.place = undefined;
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
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        open('');
        controls.current.placed();
      }
    };
    window.addEventListener('keydown', esc);
    return () => {
      off();
      clearInterval(timer);
      game.destroy(true);
      window.removeEventListener('keydown', esc);
    };
  }, [r]);
  const s = r.state,
    now = r.now(),
    send = (p: Payload) => void r.dispatch(p).catch(() => {}),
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
      <div className="summary">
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
      </div>
      <div className="zoom">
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
      <div className="belt">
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
          ) : (
            'Toque ou arraste sobre os canteiros'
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
              {m}
              {m === 'Fila' ? ' ' + s.tasks.length : ''}
            </button>
          ))}
        </nav>
      </div>
      {menu && (
        <div className="veil" onClick={() => open('')}>
          <section
            role="dialog"
            aria-label={menu}
            onClick={(ev) => ev.stopPropagation()}
          >
            <div className="cap">
              <b>{menu}</b>
              <button autoFocus onClick={() => open('')}>
                Fechar ×
              </button>
            </div>
            {r.notice && (
              <button
                onClick={() => {
                  r.notice = '';
                  r.emit();
                }}
              >
                {r.notice} ×
              </button>
            )}
            {menu === 'Loja' && (
              <>
                <div className="tabs">
                  {Object.entries({
                    seed: 'Sementes',
                    decor: 'Decoração',
                    cosmetic: 'Roupas',
                    pet: 'Pets',
                    production: 'Criação',
                    supply: 'Ração',
                  }).map(([k, v]) => (
                    <button
                      key={k}
                      aria-pressed={cat === k}
                      onClick={() => category(k)}
                    >
                      {v}
                    </button>
                  ))}
                </div>
                {catalog
                  .filter((i) => i.category === cat)
                  .map((i) => (
                    <article key={i.id}>
                      {cat === 'seed' && (
                        <i
                          aria-hidden="true"
                          style={{
                            width: 48,
                            height: 48,
                            backgroundImage:
                              'url(' +
                              import.meta.env.BASE_URL +
                              'valley/harvest.png)',
                            backgroundSize: '288px auto',
                            backgroundPosition:
                              '-240px ' +
                              -48 * Number(i.sprite.slice(5)) +
                              'px',
                          }}
                        />
                      )}
                      {i.name}
                      <button
                        disabled={
                          s.level < i.level ||
                          !!(i.unique && s.inventory[i.id]) ||
                          s[i.currency] < i.price
                        }
                        onClick={() =>
                          send({ type: 'buy', id: i.id, quantity: 1 })
                        }
                      >
                        {s.level < i.level
                          ? 'Nível ' + i.level
                          : i.unique && s.inventory[i.id]
                            ? 'Adquirido'
                            : i.price +
                              (i.currency === 'coins'
                                ? ' moedas'
                                : ' cristais')}
                      </button>
                    </article>
                  ))}
              </>
            )}
            {menu === 'Mochila' &&
              Object.entries(s.inventory)
                .filter(([, n]) => n > 0)
                .map(([id, n]) => {
                  const item = catalog.find((i) => i.id === id),
                    key = id.split(':')[1]!,
                    crop = cultures.find((i) => i.id === key);
                  return (
                    <article key={id}>
                      {n} × {item?.name ?? crop?.name ?? productions[key]?.name}
                      {id.endsWith(':watered') ? ' · regado' : ''}
                      {id.startsWith('product:') ? (
                        <>
                          <button
                            onClick={() =>
                              send({ type: 'sell', id, quantity: 1 })
                            }
                          >
                            Vender 1
                          </button>
                          <button
                            onClick={() => {
                              if (confirm('Vender as ' + n + ' unidades?'))
                                send({ type: 'sell', id, quantity: n });
                            }}
                          >
                            Vender tudo
                          </button>
                        </>
                      ) : item?.category === 'seed' ? (
                        <button
                          onClick={() => {
                            c.seed = key;
                            c.tool = 'plant';
                            select('plant');
                            open('');
                          }}
                        >
                          Plantar
                        </button>
                      ) : item?.category === 'pet' ? (
                        <button
                          onClick={() =>
                            send({
                              type: 'pet',
                              id: s.pet === id ? '' : id,
                              name: s.petName,
                            })
                          }
                        >
                          {s.pet === id ? 'Descansar' : 'Acompanhar'}
                        </button>
                      ) : item &&
                        ['decor', 'production'].includes(item.category) ? (
                        <button onClick={() => equip(id)}>Colocar</button>
                      ) : null}
                    </article>
                  );
                })}
            {menu === 'Fila' && (
              <>
                <button
                  onClick={() => send({ type: 'pause', paused: !s.paused })}
                >
                  {s.paused ? 'Retomar' : 'Pausar'} fila
                </button>
                {s.tasks.map((t, i) => (
                  <article key={t.id}>
                    {i + 1}. {labels[t.action]} · {t.target}{' '}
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
              <>
                <article>
                  <input
                    aria-label="Nome"
                    defaultValue={s.name}
                    maxLength={30}
                    onBlur={(ev) =>
                      send({
                        type: 'avatar',
                        name: ev.target.value,
                        appearance: s.appearance,
                        farmName: s.farmName,
                      })
                    }
                  />
                  <input
                    aria-label="Fazenda"
                    maxLength={40}
                    defaultValue={s.farmName}
                    onBlur={(ev) =>
                      send({
                        type: 'avatar',
                        name: s.name,
                        appearance: s.appearance,
                        farmName: ev.target.value,
                      })
                    }
                  />
                </article>
                {(['skin', 'hairColor', 'primary', 'secondary'] as const).map(
                  (k, i) => (
                    <article key={k}>
                      {
                        [
                          'Pele',
                          'Cor do cabelo',
                          'Cor principal',
                          'Cor de detalhe',
                        ][i]
                      }
                      <input
                        type="range"
                        min={0}
                        max={i === 0 ? 11 : 15}
                        value={s.appearance[k]}
                        onChange={(ev) =>
                          send({
                            type: 'avatar',
                            name: s.name,
                            farmName: s.farmName,
                            appearance: {
                              ...s.appearance,
                              [k]: Number(ev.target.value),
                            },
                          })
                        }
                      />
                    </article>
                  ),
                )}
                {Object.entries(clothing).map(([k, options], i) => (
                  <article key={k}>
                    {
                      [
                        'Corpo',
                        'Cabelo',
                        'Blusa',
                        'Calça',
                        'Vestido',
                        'Calçado',
                        'Chapéu',
                        'Acessório',
                      ][i]
                    }
                    <select
                      value={s.appearance[k as keyof typeof clothing]}
                      onChange={(ev) =>
                        send({
                          type: 'avatar',
                          name: s.name,
                          farmName: s.farmName,
                          appearance: {
                            ...s.appearance,
                            [k]: Number(ev.target.value),
                          },
                        })
                      }
                    >
                      {options.map((v, j) => (
                        <option
                          key={j}
                          value={j}
                          disabled={
                            j >= 2 && !s.inventory['cosmetic:' + k + '-' + j]
                          }
                        >
                          {v}
                        </option>
                      ))}
                    </select>
                  </article>
                ))}
              </>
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
                    {q.name} · {n}/{q.target}
                    <button
                      disabled={n < q.target || s.claimed.includes(q.id)}
                      onClick={() => send({ type: 'claim', id: q.id })}
                    >
                      {s.claimed.includes(q.id)
                        ? 'Recebida'
                        : q.coins + ' moedas + ' + q.xp + ' XP'}
                    </button>
                  </article>
                );
              })}
            {menu === 'Mapa' && (
              <>
                {e && (
                  <button onClick={() => send({ type: 'expand' })}>
                    Expandir · nível {e.level} · {e.price} moedas
                  </button>
                )}
                {s.objects.map((o) => (
                  <article key={o.id}>
                    {catalog.find((i) => i.id === o.itemId)?.name}
                    <button onClick={() => equip(o.itemId, o.id)}>Mover</button>
                    <button onClick={() => send({ type: 'store', id: o.id })}>
                      Guardar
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
            {menu === 'Opções' && (
              <>
                <p>
                  Para instalar no iPhone, abra no Safari e use Compartilhar →
                  Adicionar à Tela de Início. No Android, use Instalar
                  aplicativo no menu do navegador.
                </p>
                <p>
                  {mock ? 'Prévia local · ' : ''}
                  {r.status}
                </p>
                <button onClick={() => void r.sync()}>Sincronizar</button>
                <button
                  onClick={() =>
                    void r.export().then((data) => {
                      const a = document.createElement('a');
                      a.href = URL.createObjectURL(
                        new Blob([JSON.stringify(data)]),
                      );
                      a.download = 'fazenda.json';
                      a.click();
                      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
                    })
                  }
                >
                  Exportar
                </button>
                <button
                  onClick={() =>
                    void logout().then(() =>
                      location.assign(import.meta.env.BASE_URL),
                    )
                  }
                >
                  Sair
                </button>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
