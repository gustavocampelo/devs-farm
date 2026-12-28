import { FarmUpdate } from './FarmUpdate';
import { Hud, LevelSummary } from './Hud';
import type { Walker } from '../game/Visitors';
import { snowSeason } from '../content/christmas';
import { Chat, Village, VillageLink, useVillage } from './Village';
import { VisitField } from './Visit';
import { defaultAppearance } from '../core/game';
import { ReturnReport, DailyHeader } from './Return';
import { dailyQuests } from '../domain/absence';
import { Interior, Stable } from './Rooms';
import { defaultTack } from '../domain/haven';
import { trackPresence } from '../services/presence';
import { Options } from './Admin';
import { logout } from '../services/auth';
import { Wardrobe, Atlas } from './FieldMenus';
import { Art } from './Art';
import { Stock } from './Stock';
import { animalCall, unlockSounds } from '../game/barnSounds';
import { Guide } from './Guide';
import { Home, Actions, Album } from './Homestead';
import { trees, fish, fishValues, pens } from '../content/catalog';
import { hour, cost } from '../domain/landscape';
import { Icon, ToolArt } from './ToolArt';
import { useEffect, useRef, useState } from 'react';
import Phaser from 'phaser';
import { Runtime } from '../sync/runtime';
import { Valley, type Controls } from '../game/Valley';
import {
  seedChoice,
  available,
  energy,
  reserved,
  growth,
} from '../domain/engine';
import { catalog, quests, expansions } from '../content/catalog';
import { cultures } from '../content/cultures';

import type { Payload, Task } from '../domain/state';

import './live.css';
import './menus.css';
import './kit.css';
import './hud.css';
import './menus-theme.css';
import './guide.css';
const labels = {
  walk: 'Andar',
  plow: 'Arar',
  plant: 'Plantar',
  water: 'Regar',
  harvest: 'Colher',
  produce: 'Produzir',
  collect: 'Coletar',
};
const recap = 'Enquanto você esteve fora';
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
    <main className="loading">
      {error && <FarmUpdate blocked={false} />}
      {error || 'Preparando a fazenda…'}
    </main>
  );
}
function Field({ r }: { r: Runtime }) {
  useEffect(trackPresence, []);
  const host = useRef<HTMLDivElement>(null),
    [, tick] = useState(0),
    [menu, setMenu] = useState(
      r.state.tutorial ? (r.summary ? recap : '') : 'Tutorial',
    ),
    [tool, select] = useState<Controls['tool']>('walk');
  function open(m: string) {
    if (scene.current?.entering && m !== 'Quarto' && m !== 'Celeiro') return;
    if (m === 'Quarto' || m === 'Celeiro') {
      setMenu('');
      scene.current?.enter(m);
      return;
    }
    scene.current?.leave();
    setMenu(m);
  }
  const [animalIndex, selectAnimal] = useState(0);
  const [picked, pick] = useState('');
  const [celebrate, showLevel] = useState(0);
  const lastAdmin = useRef(r.state.adminRevision);
  const lastLevel = useRef(r.state.level);
  useEffect(() => {
    if (
      lastAdmin.current === r.state.adminRevision &&
      r.state.level > lastLevel.current
    )
      showLevel(r.state.level);
    lastAdmin.current = r.state.adminRevision;
    lastLevel.current = r.state.level;
  }, [r.state.level, r.state.adminRevision]);
  useEffect(() => {
    if (!celebrate) return;
    const timer = setTimeout(() => showLevel(0), 2400);
    return () => clearTimeout(timer);
  }, [celebrate]);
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
  const indoors = menu === 'Quarto' || menu === 'Celeiro';
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!menu || indoors) return;
    const el = panel.current!;
    el.scrollTop = 0;
    const stock = menu === 'Loja' || menu === 'Mochila';
    if (!stock || !el.contains(document.activeElement))
      el.focus({ preventScroll: true });
    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const buttons = [
        ...el.querySelectorAll<HTMLElement>(
          'button:not([disabled]):not([hidden]),input:not([disabled]),select,a[href]',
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
  }, [menu, indoors]);
  const controls = useRef<Controls>({
    tool: 'walk',
    seed: 'radish',
    open: setMenu,
    focus: (id, animal = 0) => {
      selectAnimal(animal);
      pick(id);
      open('Propriedade');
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
  const [visiting, travel] = useState('');
  const visitingRef = useRef(false);
  const village = useVillage(r, controls.current, scene, !!visiting);
  const [person, talk] = useState<Walker>();
  const meet = (other: Walker) => {
    talk(other);
    open('Conversa');
  };
  controls.current.meet = meet;
  const checked = useRef(false);
  useEffect(() => {
    if (checked.current || !village.pulse || menu || visiting) return;
    checked.current = true;
    if (village.pulse.history?.length) setMenu('Livro de visitas');
  }, [menu, visiting, village.pulse]);
  const visit = (code: string) => {
    if (
      r.state.tasks.length ||
      scene.current?.moving ||
      scene.current?.trip ||
      scene.current?.placing
    ) {
      r.notice = 'Termine a fila e o passeio antes de visitar.';
      r.emit();
      return;
    }
    controls.current.place = undefined;
    open('');
    visitingRef.current = true;
    scene.current?.scene.setVisible(false).pause();
    travel(code);
  };
  const back = (why?: string) => {
    visitingRef.current = false;
    travel('');
    scene.current?.scene.setVisible(true).resume();
    r.notice = why ?? 'De volta à sua fazenda.';
    r.emit();
    void r.sync();
  };
  useEffect(() => {
    const update = () => {
        const c = controls.current;
        const choice = seedChoice(r.state, c.seed);
        if (!choice && r.notice.startsWith('Semente selecionada'))
          r.notice = '';
        if (choice && choice.id !== c.seed) {
          c.seed = choice.id;
          if (c.tool === 'plant')
            r.notice = 'Semente selecionada · ' + choice.name;
        }
        tick((n) => n + 1);
      },
      off = r.subscribe(update),
      timer = setInterval(update, 500);
    const v = new Valley(r, controls.current);
    scene.current = v;
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: host.current!,
      // A hidden or unmounting field can measure 0 × 0 before Phaser stops.
      scale: { mode: Phaser.Scale.RESIZE, min: { width: 16, height: 16 } },
      pixelArt: true,
      backgroundColor: '#83ba72',
      scene: v,
      audio: { noAudio: true },
    });
    let playing = 0;
    const nature = setInterval(() => {
      if (
        document.hidden ||
        visitingRef.current ||
        !r.writer ||
        !r.state.tutorial
      )
        return;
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
      if (e.key === 'Escape' && visitingRef.current) {
        back();
        return;
      }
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
          if (i >= 0 && !panel.current?.querySelector('.pier'))
            r.notice = fish[i] + ' · +' + fishValues[i] + ' moedas';
          const o = r.state.objects.find((o) => o.id === p.id);
          if (o && i >= 0 && scene.current?.trip?.id === o.id)
            scene.current.trip.species = i;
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
    c.place = {
      id,
      itemId,
      rotation: s.objects.find((o) => o.id === id)?.rotation ?? 0,
    };
    r.notice = '';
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
  const property = s.objects.find((o) => o.id === picked),
    plot = s.tiles.find((t) => t.id === picked);
  const nameFor = (id: string) =>
    catalog.find((i) => i.id === id)?.name ?? 'Canteiro';
  const selectedName =
    picked === 'home'
      ? 'Casa'
      : property
        ? nameFor(property.itemId)
        : 'Canteiro';
  const placed = c.place;
  const moving =
    placed &&
    (s.tiles.some((t) => t.id === placed.id) ||
      s.objects.some((o) => o.id === placed.id));
  const inspect = (id: string) => {
    selectAnimal(0);
    pick(id);
    open('Propriedade');
  };
  const entries =
    menu === 'Mapa'
      ? [
          ...s.objects.map((o) => ({
            id: o.id,
            art: o.itemId,
            name: nameFor(o.itemId),
            x: o.x,
            y: o.y,
          })),
          ...s.tiles.map((t, i) => ({
            id: t.id,
            art: t.cropId ? 'seed:' + t.cropId : 'plot',
            name: 'Canteiro ' + (i + 1),
            x: t.x,
            y: t.y,
          })),
        ]
      : [];
  const activeId =
    menu === 'Mapa' && !entries.some((e) => e.id === picked)
      ? entries[0]?.id
      : picked;

  return (
    <main
      className={indoors ? 'live indoors' : 'live'}
      onPointerDownCapture={(e) => {
        e.currentTarget.dataset.input = 'pointer';
        unlockSounds();
      }}
      onKeyDownCapture={(e) => {
        e.currentTarget.dataset.input = 'keyboard';
      }}
    >
      <FarmUpdate
        r={r}
        scene={scene}
        blocked={!!menu || !!visiting || !!placed || leaving}
      />
      <div className="field" ref={host} />
      {visiting && <VisitField r={r} code={visiting} back={back} />}
      {!visiting && !menu && !c.place && (
        <VillageLink p={village.pulse} open={() => open('Vizinhança')} />
      )}
      {celebrate > 0 && menu && (
        <div className="celebrate" role="status">
          ★ Nível {celebrate} · +5 cristais
        </div>
      )}
      <Hud
        s={s}
        now={now}
        inert={!!menu || !!visiting}
        open={open}
        exit={exit}
      />
      <div className="zoom fieldZoom" inert={!!menu || !!visiting}>
        {[1, -1].map((d) => (
          <button
            key={d}
            aria-label={d > 0 ? 'Aproximar câmera' : 'Afastar câmera'}
            onClick={() => cam?.setZoom(Phaser.Math.Clamp(cam.zoom + d, 1, 4))}
          >
            {d > 0 ? '+' : '−'}
          </button>
        ))}
        {s.pet && !s.riding && !visiting && !c.place && (
          <button
            className="fieldFriend"
            aria-label="Brincar com o pet"
            title="Brincar de bola"
            onClick={() => scene.current?.playPet()}
          >
            <Art id={s.pet} />
          </button>
        )}
        {s.pet === 'horse' && (
          <button
            aria-label={s.riding ? 'Desmontar' : 'Montar'}
            onClick={() =>
              send({
                type: 'ride',
                mounted: !s.riding,
                colors: s.tack ?? defaultTack,
              })
            }
          >
            <Art id="horse" />
            {s.riding ? '↓' : '↑'}
          </button>
        )}
        <button
          aria-label="Centralizar na casa"
          onClick={() => cam?.centerOn(10, 255)}
        >
          <Icon name="Casa" />
        </button>
      </div>
      {r.switched && !menu && (
        <button className="takeOver" onClick={() => location.reload()}>
          Outro dispositivo ativo · Retomar aqui
        </button>
      )}
      <div className="belt" inert={!!menu || !!visiting}>
        <div
          className="hint"
          data-idle={
            !r.notice &&
            !c.place &&
            tool === 'walk' &&
            !s.tasks.length &&
            !(s.rain > now)
          }
        >
          {r.notice && !c.place ? (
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
              {c.place.itemId !== 'plot' && (
                <button
                  onClick={() => {
                    c.place!.rotation = 1 - c.place!.rotation;
                    tick((n) => n + 1);
                  }}
                >
                  Girar
                </button>
              )}
              <button onClick={c.placed}>
                {moving ? 'Cancelar' : 'Concluir'}
              </button>{' '}
              {moving ? 'Mover' : nameFor(c.place.itemId)}{' '}
              {moving ? '' : '× ' + s.inventory[c.place.itemId]} ·{' '}
              {r.notice || 'Escolha o local'}
            </>
          ) : tool === 'plant' && !seedChoice(s, c.seed) ? (
            'Sem sementes disponíveis. Compre mais na Loja.'
          ) : s.rain > now ? (
            snowSeason(now) ? (
              'Neve forte · crescimento acelerado'
            ) : (
              'Chuva · crescimento acelerado'
            )
          ) : s.tasks.length ? (
            <button onClick={() => open('Fila')}>
              {s.paused ? 'Pausada' : labels[s.tasks[0]!.action]} ·{' '}
              {s.tasks.length} na fila
            </button>
          ) : tool === 'plant' ? (
            cultures.find((i) => i.id === c.seed)?.name +
            ' · ' +
            (seedChoice(s, c.seed)?.count ?? 0) +
            ' sementes'
          ) : tool === 'walk' ? (
            'Toque no destino · Arraste o mapa'
          ) : s.tiles.length ? (
            'Toque ou arraste sobre os canteiros'
          ) : (
            'Casa → Canteiro para começar'
          )}
        </div>
        <div className="farmDock">
          <div className="tools" role="group" aria-label="Ferramentas">
            {(['walk', 'plow', 'plant', 'water', 'harvest'] as const).map(
              (k) => (
                <button
                  key={k}
                  aria-label={labels[k]}
                  data-tip={labels[k]}
                  aria-pressed={tool === k}
                  onClick={() => {
                    c.place = undefined;
                    r.notice = '';
                    c.tool = k;
                    select(k);
                  }}
                >
                  <ToolArt action={k} />
                  {labels[k]}
                </button>
              ),
            )}
          </div>
          <nav aria-label="Menus da fazenda">
            {menus.map((m) => (
              <button
                key={m}
                data-tip={m}
                aria-label={m === 'Fila' ? m + ' ' + s.tasks.length : m}
                data-count={
                  m === 'Fila' && s.tasks.length ? s.tasks.length : undefined
                }
                onClick={() => open(m)}
              >
                <Art id={m} />
                {m}
                {m === 'Fila' ? ' ' + s.tasks.length : ''}
              </button>
            ))}
          </nav>
        </div>
      </div>
      {indoors && (
        <Interior
          key={menu}
          room={menu === 'Quarto' ? 'house' : 'barn'}
          r={r}
          open={open}
        />
      )}
      {menu && !indoors && (
        <div
          className={menu === 'Propriedade' ? 'veil focused' : 'veil'}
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
            {menu !== 'Tutorial' && (
              <div className="cap">
                <Art
                  id={
                    menu === 'Propriedade'
                      ? (property?.itemId ?? (plot ? 'plot' : 'Casa'))
                      : menu === 'Conversa'
                        ? 'Vizinhança'
                        : menu === 'Livro de visitas'
                          ? 'Álbum'
                          : menu === recap
                            ? 'Fila'
                            : menu
                  }
                />
                <b>{menu === 'Propriedade' ? selectedName : menu}</b>
                {menu !== recap &&
                  menu !== 'Propriedade' &&
                  menu !== 'Casa' &&
                  menu !== 'Sair' && (
                    <button className="back" onClick={() => open('Casa')}>
                      Casa
                    </button>
                  )}
                <button
                  className="dismiss"
                  disabled={leaving}
                  aria-label="Fechar"
                  onClick={() => open('')}
                >
                  Fechar ×<Icon name="close" />
                </button>
              </div>
            )}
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
              menu !== 'Tutorial' &&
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
                s={s}
                now={now}
                finish={async (farmName) => {
                  if (r.state.tutorial) {
                    open('');
                    return;
                  }
                  // Older cloud templates use the original starter outfit. Only
                  // equip the new free pieces on a pristine first visit.
                  const initial = {
                    ...defaultAppearance,
                    shoes: 0,
                    accessory: 0,
                  };
                  const fresh =
                    r.state.revision === 0 &&
                    Object.entries(initial).every(
                      ([key, n]) =>
                        r.state.appearance[key as keyof typeof initial] === n,
                    );
                  const ready =
                    fresh || farmName !== r.state.farmName
                      ? r.dispatch({
                          type: 'avatar',
                          appearance: fresh
                            ? { ...defaultAppearance }
                            : r.state.appearance,
                          name: r.state.name,
                          farmName,
                        })
                      : Promise.resolve();
                  await ready;
                  // Completion uses the original protocol marker, independent of the number of lessons.
                  await r.dispatch({ type: 'tutorial', step: 10 });
                  open('');
                  void r.sync();
                }}
              />
            )}
            {menu === 'Conversa' && person && (
              <Chat
                person={person}
                r={r}
                pulse={village.pulse}
                reply={(words, play) => {
                  scene.current?.reply(person, words, play);
                  village.refresh();
                }}
              />
            )}
            {(menu === 'Vizinhança' || menu === 'Livro de visitas') && (
              <Village
                book={menu === 'Livro de visitas'}
                meet={meet}
                r={r}
                initial={village.pulse}
                visit={visit}
                refresh={village.refresh}
              />
            )}
            {menu === 'Montaria' && <Stable r={r} />}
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
                  r.notice = '';
                  c.seed = id;
                  c.tool = 'plant';
                  select('plant');
                  open('');
                }}
              />
            )}
            {menu === 'Fila' && (
              <>
                {r.summary && (
                  <button onClick={() => open(recap)}>
                    Resumo da última ausência
                  </button>
                )}
                <div className="queueEnergy">
                  <Icon name="energy" />
                  {available(s, now)} disponíveis · {reserved(s)} reservada ·{' '}
                  {energy(s, now).value} total
                </div>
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
                    <ToolArt action={t.action} />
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
            {menu === recap && r.summary && (
              <ReturnReport data={r.summary} open={open} />
            )}
            {menu === 'Missões' && <LevelSummary s={s} />}
            {menu === 'Missões' && (
              <DailyHeader
                now={now}
                claimed={
                  dailyQuests(now).filter((q) => s.claimed.includes(q.id))
                    .length
                }
              />
            )}
            {menu === 'Missões' &&
              [...dailyQuests(now), ...quests].map((q) => {
                const n =
                  (q.id.startsWith('daily:') ? s.daily : s.counters)[
                    q.counter
                  ] ?? 0;
                return (
                  <div key={q.id}>
                    {q === quests[0] && (
                      <h3 className="questSection">Missões permanentes</h3>
                    )}
                    <article>
                      <ToolArt action={q.counter.split(':').at(-1)!} />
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
                  </div>
                );
              })}
            {menu === 'Propriedade' && picked === 'home' && (
              <div className="property">
                <p>
                  {s.farmName} · {8 + s.house} × {8 + s.house}
                </p>
                <button onClick={() => open('Quarto')}>Entrar na casa</button>
                <button onClick={() => open('Casa')}>Abrir Casa</button>
                {s.house < 3 && (
                  <button
                    disabled={
                      s.level < 5 + s.house * 10 || s.coins < cost(s.house)
                    }
                    onClick={() =>
                      send({ type: 'manage', action: 'house', id: 'home' })
                    }
                  >
                    <Icon name="upgrade" /> Ampliar · Nível {5 + s.house * 10} ·{' '}
                    {cost(s.house)} moedas
                  </button>
                )}
                <small>A casa tem posição fixa junto à cerca.</small>
              </div>
            )}
            {menu === 'Mapa' && (
              <>
                <Atlas
                  snowy={snowSeason(now)}
                  selected={activeId}
                  inspect={inspect}
                  s={s}
                  go={(x, y) => {
                    cam?.centerOn(x, y);
                    open('');
                  }}
                />
                <div className="tabs">
                  <button
                    onClick={() =>
                      s.inventory.plot
                        ? equip('plot')
                        : (request('plot'), open('Loja'))
                    }
                  >
                    {s.inventory.plot ? 'Novo canteiro' : 'Comprar canteiro'}
                  </button>
                  {e && (
                    <button
                      disabled={s.level < e.level}
                      onClick={() => send({ type: 'expand' })}
                    >
                      Expandir para {e.size} × {e.size} · nível {e.level}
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
                {entries.length > 0 && (
                  <div className="registry">
                    <label>
                      Localizar no lote
                      <select
                        aria-label="Localizar no lote"
                        value={activeId}
                        onChange={(e) => pick(e.target.value)}
                      >
                        {entries.map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.name} · {e.x + 1}, {e.y + 1}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button onClick={() => inspect(activeId!)}>Editar</button>
                  </div>
                )}
              </>
            )}
            {(menu === 'Mapa' || menu === 'Propriedade') && (
              <>
                {s.objects
                  .filter((o) => o.id === activeId)
                  .map((o) => (
                    <article
                      className="property"
                      key={o.id}
                      id={'object-' + o.id}
                    >
                      {menu === 'Mapa' && (
                        <>
                          <Art id={o.itemId} />
                          {catalog.find((i) => i.id === o.itemId)?.name}
                        </>
                      )}
                      {o.itemId.startsWith('decor-9-') && (
                        <button
                          onClick={() => {
                            setMenu('');
                            scene.current?.enter('Celeiro', o.id);
                          }}
                        >
                          Entrar no celeiro
                        </button>
                      )}
                      <Actions
                        animalIndex={menu === 'Propriedade' ? animalIndex : 0}
                        greet={(g) => scene.current?.greet(g)}
                        trip={scene.current?.trip}
                        cast={() =>
                          scene.current?.fish(o.id, () =>
                            send({ type: 'manage', action: 'fish', id: o.id }),
                          )
                        }
                        s={s}
                        now={now}
                        o={o}
                        send={send}
                      />
                      <button
                        disabled={
                          !!o.readyAt || scene.current?.trip?.id === o.id
                        }
                        onClick={() => equip(o.itemId, o.id)}
                      >
                        <Icon name="pan" /> Mover
                      </button>
                      <button
                        disabled={
                          !!o.readyAt || scene.current?.trip?.id === o.id
                        }
                        onClick={() =>
                          send({
                            type: 'place',
                            itemId: o.itemId,
                            id: o.id,
                            x: o.x,
                            y: o.y,
                            rotation: 1 - o.rotation,
                          })
                        }
                      >
                        <Icon name="turn" /> Girar · {o.rotation ? 'B' : 'A'}
                      </button>
                      <button
                        disabled={scene.current?.trip?.id === o.id}
                        onClick={() =>
                          void r
                            .dispatch({ type: 'store', id: o.id })
                            .then(() => open(''))
                            .catch(() => {})
                        }
                      >
                        <Icon
                          name={trees.includes(o.itemId) ? 'axe' : 'Mochila'}
                        />{' '}
                        {trees.includes(o.itemId)
                          ? 'Cortar e guardar'
                          : 'Remover e guardar'}
                      </button>
                      {catalog.find((i) => i.id === o.itemId)?.category ===
                        'production' && (
                        <button
                          onClick={() =>
                            task(o.readyAt ? 'collect' : 'produce', o.id)
                          }
                        >
                          <ToolArt action={o.readyAt ? 'collect' : 'produce'} />{' '}
                          {o.readyAt ? 'Coletar' : 'Produzir'}
                        </button>
                      )}
                    </article>
                  ))}
                {s.tiles.map(
                  (p, i) =>
                    p.id === activeId && (
                      <article className="property" key={p.id}>
                        <button onClick={() => equip('plot', p.id)}>
                          <Icon name="pan" /> Mover
                        </button>
                        <button
                          onClick={() =>
                            send({
                              type: 'manage',
                              action: 'turnPlot',
                              id: p.id,
                            })
                          }
                        >
                          <Icon name="turn" /> Girar · {p.rotation ? 'B' : 'A'}
                        </button>
                        <Art id={p.cropId ? 'seed:' + p.cropId : 'plot'} />
                        {p.state !== 'planted' && (
                          <button
                            onClick={() =>
                              void r
                                .dispatch({
                                  type: 'manage',
                                  action: 'remove',
                                  id: p.id,
                                })
                                .then(() => open(''))
                                .catch(() => {})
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
                            : growth(p, now).rotten
                              ? 'Apodrecida'
                              : growth(p, now).ready
                                ? 'Pronto'
                                : Math.ceil(growth(p, now).remaining / 1000) +
                                  's'}
                        {p.tended !== undefined && (
                          <small>Protegida pela equipe</small>
                        )}
                        {growth(p, now).rotten ? (
                          <button
                            onClick={() =>
                              s.inventory.medicine
                                ? send({
                                    type: 'heal',
                                    id: p.id,
                                    readyAt: p.readyAt!,
                                  })
                                : (request('medicine'), open('Loja'))
                            }
                          >
                            <Art id="medicine" />
                            {s.inventory.medicine
                              ? 'Recuperar · 1 remédio'
                              : 'Comprar remédio · 5 moedas'}
                          </button>
                        ) : (
                          (['plow', 'plant', 'water', 'harvest'] as const).map(
                            (k) => (
                              <button key={k} onClick={() => task(k, p.id)}>
                                {labels[k]}
                              </button>
                            ),
                          )
                        )}
                      </article>
                    ),
                )}
              </>
            )}
            {menu === 'Opções' && (
              <Options
                r={r}
                visit={visit}
                exit={exit}
                recovered={() => {
                  c.place = undefined;
                  c.tool = 'walk';
                  select('walk');
                  open('');
                }}
              />
            )}{' '}
          </section>
        </div>
      )}
    </main>
  );
}
