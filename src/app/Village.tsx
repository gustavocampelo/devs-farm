import { actionMs } from '../domain/background';
import { Encounter } from './Encounter';
import {
  voice,
  ranks,
  thresholds,
  speech,
  readyGift,
  friendshipLevel,
  type Interaction,
} from '../content/friendship';
import { catalog } from '../content/catalog';
import { useEffect, useRef, useState, useCallback } from 'react';
import type { Runtime } from '../sync/runtime';
import {
  square,
  type Registry,
  type Contact,
  type Pulse,
} from '../services/square';
import {
  localId,
  giovanni,
  neighbor,
  roles,
  jobs,
  residents,
  type Job,
  type Walker,
} from '../game/Visitors';
import { farmer } from '../game/farmer';
import { Icon, type IconName } from './ToolArt';
import { Art } from './Art';
import { recipes } from '../domain/haven';
import { cultures } from '../content/cultures';
import { mock } from '../services/auth';
import type { StaffCommand } from '../domain/state';
import type { Controls, Valley } from '../game/Valley';
import { worldToGrid } from '../game/rendering/isometric';
import './village.css';

function Face({ person }: { person: Pick<Walker, 'appearance'> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const look = JSON.stringify(person.appearance);
  useEffect(() => {
    const atlas = farmer(JSON.parse(look), true, true, false, 1);
    const g = ref.current!.getContext('2d')!;
    g.clearRect(0, 0, 64, 78);
    g.drawImage(atlas, 0, 2, 64, 78, 0, 0, 64, 78);
  }, [look]);
  return (
    <canvas
      className="localFace"
      width={64}
      height={78}
      ref={ref}
      aria-hidden
    />
  );
}
export function useVillage(
  r: Runtime,
  controls: Controls,
  scene: { current: Valley | null },
  away: boolean,
) {
  const [pulse, set] = useState<Pulse>();
  const [refresh, invalidate] = useState(0);
  const [error, problem] = useState('');
  const lastPulse = useRef(0);
  const active = Boolean(r.state.tutorial && r.writer && !away);
  useEffect(() => {
    if (!active || mock) {
      lastPulse.current = 0;
      return;
    }
    let ended = false,
      timer = 0,
      busy = false;
    async function poll() {
      if (busy || ended || document.hidden || !r.writer) return;
      busy = true;
      let delay = 15000;
      try {
        const a = scene.current?.actor;
        const pos = a ? worldToGrid(a.x, a.y) : r.state.position;
        const action = r.state.tasks[0];
        const stamp = performance.now(),
          elapsed = lastPulse.current
            ? Math.floor(stamp - lastPulse.current)
            : 0;
        const p = await square<Pulse>(r, 'home', '', {
          elapsed,
          position: { x: Math.round(pos.x), y: Math.round(pos.y) },
          pose: scene.current?.trip
            ? 'fish'
            : !r.state.paused &&
                action?.status === 'executing' &&
                action.startedAt !== undefined &&
                r.now() - action.startedAt < actionMs
              ? action.action
              : undefined,
        });
        if (ended) return;
        lastPulse.current = document.hidden ? 0 : stamp;
        if (p.people.length) delay = 2200;
        if (
          (r.state.shared ?? 0) !== (p.shared ?? 0) ||
          Object.values(r.state.crew ?? {}).some(
            (h) => h.active && h.next <= r.now(),
          ) ||
          (p.people.length && (await r.pending()).length)
        )
          await r.sync();
        if (ended) return;
        set(p);
        problem('');
        controls.people = [
          ...p.people,
          ...residents(p.guests, r.state.crew, r.now()).map((person) =>
            withProgress(person, p),
          ),
        ];
      } catch (e) {
        if (!ended) {
          problem(e instanceof Error ? e.message : 'Vila indisponível');
          controls.people = [];
        }
      } finally {
        busy = false;
        if (!ended) {
          window.clearTimeout(timer);
          timer = window.setTimeout(() => void poll(), delay);
        }
      }
    }
    const resume = () => {
      if (!document.hidden) void poll();
      else lastPulse.current = 0;
    };
    void poll();
    window.addEventListener('online', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      ended = true;
      window.clearTimeout(timer);
      window.removeEventListener('online', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [active, r, refresh, controls, scene]);
  return { pulse, error, refresh: () => invalidate((i) => i + 1) };
}
const greeting = (id: number) => voice('npc-' + id).invite;
function withProgress(person: Walker, data: Pulse): Walker {
  const key = localId(person);
  return {
    ...person,
    affection: data.hearts?.[key],
    parcels: data.parcels?.[key],
  };
}
function BondLine({ id, data }: { id: string; data: Pulse }) {
  const points = data.hearts?.[id] ?? 0,
    opened = data.parcels?.[id] ?? 0;
  return (
    <small className="bondLine">
      {voice(id).trait} · ♥ {points}
      {readyGift(points, opened) ? <b> · Presente à espera</b> : null}
    </small>
  );
}
export function VillageLink({ p, open }: { p?: Pulse; open: () => void }) {
  const guest = p?.invite != null ? neighbor(p.invite) : undefined;
  return (
    <button
      className={'villageLink' + (guest ? ' knock' : '')}
      onClick={open}
      aria-label="Vizinhança"
      title="Vizinhança"
    >
      {guest && p?.invite != null ? (
        <>
          <Face person={guest} />
          <span>
            <strong>{guest.name}</strong>
            {greeting(p.invite)}
          </span>
        </>
      ) : (
        <>
          <Icon name="heart" />
          <small>Vila</small>
          {!!(p?.requests || p?.history?.length) && <b>{p.requests || '!'}</b>}
        </>
      )}
    </button>
  );
}
type Actions = {
  visit: (code: string) => void;
  r: Runtime;
  refresh: () => void;
  initial?: Pulse;
  book: boolean;
  meet: (p: Walker) => void;
};
const labels: Record<Contact['relation'], string> = {
  new: 'Fazendeiro',
  friend: 'Amigos',
  blocked: 'Bloqueado',
  sent: 'Convite enviado',
  received: 'Quer sua amizade',
};
export function Village({ r, visit, refresh, initial, book, meet }: Actions) {
  const [tab, choose] = useState(book ? 3 : initial?.invite != null ? 1 : 0);
  const [data, set] = useState<Registry>();
  const reload = useRef(refresh);
  reload.current = refresh;
  const newest = data?.history?.[0]?.id;
  useEffect(() => {
    if (tab === 3 && newest)
      void square(r, 'read', '', { last: newest })
        .then(() => reload.current())
        .catch((e) => say(e.message));
  }, [tab, newest, r]);
  const [query, search] = useState(''),
    [match, found] = useState<Contact>();
  const [note, say] = useState(''),
    [busy, wait] = useState(false);
  const lock = useRef(false);
  const load = useCallback(async () => {
    const result = await square<Registry>(r, 'list');
    set(result);
  }, [r]);
  useEffect(() => {
    const sync = () => {
      if (!document.hidden && !lock.current)
        void load().catch((e) => say(e.message));
    };
    sync();
    const timer = setInterval(sync, 12000);
    return () => clearInterval(timer);
  }, [load]);
  const perform = async (fn: () => Promise<void>, success: string) => {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    say('');
    try {
      await fn();
      await load();
      refresh();
      say(success);
    } catch (e) {
      say(e instanceof Error ? e.message : 'Não foi possível concluir.');
    } finally {
      lock.current = false;
      wait(false);
    }
  };
  const action = (event: string, title: string, code = '', id?: number) => (
    <button
      disabled={busy}
      onClick={() =>
        void perform(
          async () => {
            await square(r, event, code, { id });
            found(undefined);
          },
          (
            {
              send: 'Convite enviado.',
              accept: 'Amizade confirmada!',
              decline: 'Convite recusado.',
              cancel: 'Convite cancelado.',
              remove: 'Amizade desfeita.',
              block: 'Jogador bloqueado.',
              unblock: 'Bloqueio removido.',
              admit: 'Visita autorizada!',
              refuse: 'Até outra hora!',
              invite: 'Visita a caminho!',
            } as Record<string, string>
          )[event]!,
        )
      }
    >
      {title}
    </button>
  );
  const card = (p: Contact) => (
    <div className="callingCard" key={p.code}>
      <Face person={p} />
      <div>
        <small>
          {labels[p.relation]} · Nível {p.level}
        </small>
        <strong>{p.name}</strong>
        {p.farmName} · {p.code}
      </div>
      <div className="postActions">
        {p.relation === 'new' && action('send', 'Enviar convite', p.code)}
        {p.relation === 'sent' && action('cancel', 'Cancelar convite', p.code)}
        {p.relation === 'received' && (
          <>
            {action('accept', 'Aceitar', p.code)}
            {action('decline', 'Recusar', p.code)}
          </>
        )}
        {p.relation === 'friend' && (
          <>
            <button onClick={() => visit(p.code)}>
              <Icon name="Casa" /> Visitar
            </button>
            {action('remove', 'Desfazer amizade', p.code)}
          </>
        )}
        {p.relation === 'blocked'
          ? action('unblock', 'Desbloquear', p.code)
          : action('block', 'Bloquear', p.code)}
      </div>
    </div>
  );
  return (
    <div className="village">
      <div className="postTabs">
        {['Amigos', 'Visitantes', 'Equipe', 'Histórico'].map((name, i) => (
          <button
            key={name}
            aria-pressed={tab === i}
            onClick={() => {
              choose(i);
              say('');
            }}
          >
            <Icon name={(['heart', 'walk', 'edit', 'Álbum'] as const)[i]!} />
            {name}
          </button>
        ))}
      </div>
      {note && <p role="status">{note}</p>}
      {!data ? (
        !note && <p>Consultando a vila…</p>
      ) : (
        <>
          {tab === 3 && <Journal data={data} />}
          {tab === 0 && (
            <>
              <div className="callingCard ownCode">
                <Face person={r.state} />
                <div>
                  <strong>{r.state.name}</strong>Meu código · <b>{data.code}</b>
                </div>
                <button
                  onClick={() =>
                    void navigator.clipboard
                      .writeText(data.code)
                      .then(() => say('Código copiado.'))
                      .catch(() =>
                        say('Selecione o código ao lado para copiar.'),
                      )
                  }
                >
                  Copiar
                </button>
              </div>
              <div className="townOptions">
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    void perform(async () => {
                      const draw = await square<{ code: string }>(r, 'random');
                      visit(draw.code);
                    }, '')
                  }
                >
                  <Icon name="Mapa" /> Visitar fazenda aleatória
                </button>
                <label>
                  <input
                    type="checkbox"
                    checked={!!data.discoverable}
                    disabled={busy}
                    onChange={(e) => {
                      const enabled = e.target.checked;
                      void perform(
                        async () => {
                          await square(r, 'privacy', '', { open: enabled });
                        },
                        enabled
                          ? 'Porteira aberta à vila.'
                          : 'Somente amigos podem visitar.',
                      );
                    }}
                  />{' '}
                  Receber visitas aleatórias
                </label>
                <small>
                  Visitantes podem tentar roubar uma colheita madura por dia.
                  Giovanni expulsa o primeiro. Veja os detalhes em Histórico.
                </small>
              </div>
              <form
                className="codeSearch"
                onSubmit={(e) => {
                  e.preventDefault();
                  void perform(async () => {
                    found(await square<Contact>(r, 'find', query));
                  }, '');
                }}
              >
                <input
                  aria-label="Código de amizade"
                  placeholder="Código de amizade"
                  maxLength={12}
                  value={query}
                  onChange={(e) => {
                    search(e.target.value.trim().toUpperCase());
                    found(undefined);
                  }}
                />
                <button disabled={busy || query.length !== 12}>
                  <Icon name="search" /> Buscar
                </button>
              </form>
              {match &&
                card(data.contacts.find((p) => p.code === match.code) ?? match)}
              {!data.contacts.length && !match && (
                <p>
                  Compartilhe seu código com outros fazendeiros para receber
                  convites. Só amigos aceitos podem visitar.
                </p>
              )}
              {data.contacts
                .filter((p) => p.code !== match?.code)
                .sort(
                  (a, b) =>
                    Number(b.relation === 'received') -
                    Number(a.relation === 'received'),
                )
                .map(card)}
            </>
          )}
          {tab === 1 && (
            <>
              {data.invite != null && (
                <div className="callingCard">
                  <Face person={neighbor(data.invite)} />
                  <div>
                    <strong>{neighbor(data.invite).name}</strong>
                    {greeting(data.invite)}
                  </div>
                  <div className="postActions">
                    {action('admit', 'Receber', '', data.invite)}
                    {action('refuse', 'Agora não', '', data.invite)}
                  </div>
                </div>
              )}
              <h3>Conhecidos da vila</h3>
              {!data.known.length && (
                <p>
                  A cada 15 minutos na fazenda, alguém bate à porteira. Você
                  escolhe quem entra.
                </p>
              )}
              {data.known.map((id) => {
                const npc = neighbor(id),
                  left = (data.guests[id]?.until ?? 0) - r.now();
                return (
                  <div className="callingCard" key={id}>
                    <Face person={npc} />
                    <div>
                      <strong>{npc.name}</strong>
                      <BondLine data={data} id={npc.code} />
                      {left > 0
                        ? 'Passeando · ' + Math.ceil(left / 60000) + ' min'
                        : 'Na vila'}
                    </div>
                    {left > 0 && (
                      <button onClick={() => meet(withProgress(npc, data))}>
                        Conversar
                      </button>
                    )}
                    {left <= 0 &&
                      data.invite !== id &&
                      action('invite', 'Convidar', '', id)}
                  </div>
                );
              })}
            </>
          )}
          {tab === 2 && (
            <>
              <p>
                <Icon name="coin" /> {r.state.coins} moedas ·{' '}
                <Icon name="gem" /> {r.state.crystals} cristais · Sem salários
              </p>
              <div className="callingCard">
                <Face person={giovanni} />
                <div>
                  <strong>Giovanni</strong>
                  <BondLine data={data} id="giovanni" />
                  {data.guarded
                    ? 'Já impedi um roubo hoje. Volto à meia-noite!'
                    : 'De guarda até a primeira tentativa de roubo.'}
                </div>
                <button onClick={() => meet(withProgress(giovanni, data))}>
                  Conversar
                </button>
              </div>
              {roles.map((job, i) => (
                <Worker
                  key={job}
                  meet={() =>
                    meet(
                      withProgress(
                        {
                          ...neighbor(27 + i, job),
                          code: r.state.crew?.[job]?.id ?? job,
                        },
                        data,
                      ),
                    )
                  }
                  job={job}
                  index={i}
                  data={data}
                  rates={data.rates}
                  r={r}
                  busy={busy}
                  send={(cmd) =>
                    void perform(() => r.dispatch(cmd), 'Equipe atualizada.')
                  }
                />
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
function Worker({
  data,
  meet,
  job,
  index,
  r,
  rates,
  busy,
  send,
}: {
  meet: () => void;
  job: Job;
  index: number;
  r: Runtime;
  data: Pulse;
  rates: Record<string, number>;
  busy: boolean;
  send: (p: StaffCommand) => void;
}) {
  const h = r.state.crew?.[job],
    role = jobs[job];
  const [confirm, offer] = useState<'hire' | 'coins' | 'crystals'>();
  const configure = (extra: Partial<StaffCommand>) =>
    send({
      type: 'staff',
      action: 'configure',
      id: job,
      active: h?.active,
      priority: h?.priority,
      recipe: h?.recipe,
      duties: h?.duties,
      seed: h?.seed,
      ...extra,
    });
  const icon: IconName = (
    { fish: 'fish', grow: 'plant', keep: 'Casa', feed: 'feed' } as const
  )[job];
  const currency = confirm === 'crystals' ? 'crystals' : 'coins',
    cost = rates[confirm === 'hire' ? job : currency]!;
  return (
    <div className="callingCard worker">
      <Face person={neighbor(27 + index, job)} />
      <div>
        <strong>
          {role.name} · {role.title}
        </strong>{' '}
        <BondLine data={data} id={job} />
        {h ? (
          <small>
            Nível {h.level} · {h.status}{' '}
            {h.active
              ? '· ' +
                Math.max(0, Math.ceil((h.next - r.now()) / 60000)) +
                ' min'
              : ''}
          </small>
        ) : (
          'Disponível para contratação'
        )}
      </div>
      <Icon name={icon} />
      {h?.active && <button onClick={meet}>Conversar</button>}
      <div className="contract">
        <p>{role.base}</p>
        {!!h?.bond && (
          <p className="shortShift">
            ♥ Amizade · intervalo entre tarefas {5 * h.bond}% menor que o tempo
            base.
          </p>
        )}
        {h && (
          <>
            <p>
              <b>{h.level === 1 ? 'Nível 2' : 'Benefício ativo'}</b> ·{' '}
              {role.upgrade}
            </p>
            <button
              disabled={busy}
              onClick={() => configure({ active: !h.active })}
            >
              {h.active ? 'Dar folga' : 'Retomar turno'}
            </button>
            {h.level === 2 && job === 'grow' && (
              <label>
                Replantar{' '}
                <select
                  disabled={busy}
                  value={h.seed}
                  onChange={(e) => configure({ seed: e.target.value })}
                >
                  <option value="">Só colher e regar</option>
                  {cultures
                    .filter((c) => c.level <= r.state.level)
                    .map((c) => (
                      <option value={c.id} key={c.id}>
                        {c.name} · {r.state.inventory['seed:' + c.id] ?? 0}
                      </option>
                    ))}
                </select>
              </label>
            )}
            {job === 'keep' && (
              <>
                {(['house', 'barn', 'cook'] as const).map((d, i) => (
                  <label key={d}>
                    <input
                      type="checkbox"
                      checked={h.duties.includes(d)}
                      disabled={busy}
                      onChange={(e) =>
                        configure({
                          duties: e.target.checked
                            ? [...h.duties, d]
                            : h.duties.filter((x) => x !== d),
                        })
                      }
                    />
                    {['Casa', 'Celeiro', 'Cozinha'][i]}{' '}
                    {d !== 'cook' && (h[d] ?? 0) > r.now() ? '✓' : ''}
                  </label>
                ))}
                <label>
                  Prioridade{' '}
                  <select
                    value={h.priority}
                    disabled={busy}
                    onChange={(e) => configure({ priority: e.target.value })}
                  >
                    <option value="house">Casa</option>
                    <option value="barn">Celeiro</option>
                    <option value="cook">Cozinha</option>
                  </select>
                </label>
                <label>
                  Receita{' '}
                  <select
                    disabled={busy}
                    value={h.recipe}
                    onChange={(e) => configure({ recipe: e.target.value })}
                  >
                    <option value="">Não cozinhar</option>
                    {recipes.map((x) => (
                      <option key={x.crop} value={x.crop}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
          </>
        )}
        <div className="postActions">
          {confirm ? (
            <>
              <button
                disabled={busy || r.state[currency] < cost}
                onClick={() => {
                  send({
                    type: 'staff',
                    id: job,
                    action: confirm === 'hire' ? 'hire' : 'upgrade',
                    currency,
                  });
                  offer(undefined);
                }}
              >
                {r.state[currency] < cost ? 'Saldo insuficiente' : 'Confirmar'}{' '}
                · {cost} {currency === 'coins' ? 'moedas' : 'cristais'}
              </button>
              <button onClick={() => offer(undefined)}>Cancelar</button>
            </>
          ) : !h ? (
            <button disabled={busy} onClick={() => offer('hire')}>
              Contratar · {rates[job]} moedas
            </button>
          ) : (
            h.level === 1 &&
            (['coins', 'crystals'] as const).map((k) => (
              <button key={k} disabled={busy} onClick={() => offer(k)}>
                <Art id={k === 'coins' ? 'coin' : 'gem'} /> Nível 2 · {rates[k]}{' '}
                {k === 'coins' ? 'moedas' : 'cristais'}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function Journal({ data }: { data: Registry }) {
  const events = {
    visit: 'entrou na fazenda',
    water: 'regou',
    heal: 'recuperou',
    caught: 'tentou roubar e foi expulso por Giovanni',
    steal: 'roubou',
  };
  return (
    <section className="logPages">
      <h3>Livro de visitas</h3>
      <p>Últimos 100 registros dos últimos 30 dias · Brasília</p>
      {!data.history?.length && (
        <p>
          Quando alguém entrar na fazenda, você verá aqui quem chegou e o que
          fez.
        </p>
      )}
      {data.history?.map((item) => {
        const crop = cultures.find((c) => c.id === item.crop)?.name;
        return (
          <div key={item.id} className="callingCard">
            <Art id={item.crop ? 'seed:' + item.crop : 'Casa'} />
            <div>
              <small>
                {new Date(item.at).toLocaleString('pt-BR', {
                  timeZone: 'America/Sao_Paulo',
                  dateStyle: 'short',
                  timeStyle: 'short',
                })}{' '}
                · {item.code}
              </small>
              <strong>{item.name}</strong>
              {events[item.event]}
              {crop ? ' · ' + crop : ''}
            </div>
          </div>
        );
      })}
    </section>
  );
}

function Parcel() {
  return (
    <svg
      className="parcelIcon"
      viewBox="0 0 24 24"
      aria-hidden
      shapeRendering="crispEdges"
    >
      <path fill="#492337" d="M4 3h2V1h5v2h2V1h5v2h2v5h3v7h-2v8H3v-8H1V8h3z" />
      <path
        fill="#ee573b"
        d="M6 3h4v2h1v3H6zM14 3h4v5h-5V5h1zM3 10h18v3H3zM5 15h14v6H5z"
      />
      <path
        fill="#9e2540"
        d="M8 5h2v2H8zM14 5h2v2h-2zM5 15h14v2H5zM17 17h2v4h-2z"
      />
      <path fill="#ffce4e" d="M10 10h4v11h-4zM10 6h4v3h-4z" />
      <path
        fill="#fff7bf"
        d="M4 10h4v1H4zM10 10h2v3h-2zM10 15h2v5h-2zM6 3h3v1H6zM14 3h3v1h-3z"
      />
    </svg>
  );
}
type Receipt = { item: string; amount: number; stage: number };
function giftName(id: string) {
  return id.startsWith('meal:')
    ? recipes.find((r) => r.crop === id.slice(5))?.name
    : catalog.find((p) => p.id === id)?.name;
}
export function Chat({
  person,
  r,
  pulse,
  reply,
}: {
  person: Walker;
  r: Runtime;
  pulse?: Pulse;
  reply: (line: string, play: boolean) => void;
}) {
  const key = localId(person),
    actor = voice(key),
    guard = key === 'giovanni',
    worker = !!person.job && !guard;
  const [points, update] = useState(person.affection ?? 0),
    [stage, open] = useState(person.parcels ?? 0);
  const love = Math.max(points, pulse?.hearts?.[key] ?? 0),
    opened = Math.max(stage, pulse?.parcels?.[key] ?? 0);
  const [used, drink] = useState<number>(),
    [present, receive] = useState<Receipt>();
  const today = Math.floor((r.now() - 10800000) / 86400000);
  const rested = used === today || (guard ? pulse?.patrol : pulse?.tea);
  const [line, say] = useState('');
  const [motion, animate] = useState<{ type: Interaction; at: number }>({
    type: 'talk',
    at: 0,
  });
  const [busy, wait] = useState(false),
    lock = useRef(false);
  const turns = useRef({
    talk: love === 0 ? 0 : (love + Math.floor(r.now() / 60000)) % 4,
    hug: Math.floor(r.now() / 60000) % 3,
    play: Math.floor(r.now() / 60000) % 3,
  });
  const rank = friendshipLevel(love),
    gift = rank > opened;
  const perk = (n: number) =>
    worker
      ? 'Intervalo entre tarefas ' + n * 5 + '% menor'
      : 'Até +' + n * 5 + ' de energia por dia';
  const act = async (action: Interaction | 'parcel' | 'tea') => {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    try {
      let message = '';
      if (action === 'tea' || action === 'parcel') {
        await r.sync();
        if ((await r.pending()).length)
          throw Error('Aguarde a sincronização e tente novamente.');
        if (action === 'parcel') {
          const result = await square<Receipt>(r, 'parcel', '', {
            person: key,
            stage: opened + 1,
          });
          receive(result);
          open(result.stage);
          message = actor.gift;
        } else {
          const result = await square<{ energy: number }>(r, 'tea', '', {
            person: key,
          });
          drink(today);
          receive(undefined);
          message =
            (guard ? 'Chá da ronda!' : 'Que boa companhia!') +
            ' +' +
            result.energy +
            ' de energia.';
        }
        await r.sync();
      } else {
        const response = await square<{
          hearts: number;
          parcels: Record<string, number>;
        }>(r, 'memory', '', { person: key, action });
        const hearts = response.hearts;
        update(hearts);
        open(response.parcels?.[key] ?? 0);
        receive(undefined);
        animate({ type: action, at: performance.now() });
        if (friendshipLevel(hearts) > rank) {
          message = actor.story[friendshipLevel(hearts)]!;
          turns.current.talk = 1;
        } else {
          let next = speech(key, action, hearts, turns.current[action]++);
          if (next === line)
            next = speech(key, action, hearts, turns.current[action]++);
          message = next;
        }
      }
      say(message);
      reply(message, action === 'play');
    } catch (error) {
      say(error instanceof Error ? error.message : 'Tente novamente.');
    } finally {
      lock.current = false;
      wait(false);
    }
  };
  return (
    <section className="talking">
      <div
        className="talkPortrait"
        style={
          {
            '--land': 'url(' + import.meta.env.BASE_URL + 'valley/meadow.png)',
          } as React.CSSProperties
        }
      >
        <p role="status">
          {line ||
            (gift
              ? 'Guardei uma coisa pra você!'
              : speech(key, 'hello', love, Math.floor(r.now() / 60000)))}
        </p>
        <Encounter person={person} owner={r.state.appearance} action={motion} />
      </div>
      <h2>{person.name}</h2>
      <p>
        {guard
          ? 'Segurança da fazenda'
          : worker
            ? jobs[key as Job].title
            : 'Visitante da vila'}{' '}
        · {actor.trait}
      </p>
      <div className="friendTrack">
        <strong>
          <Icon name="heart" /> {ranks[rank]} · {love} / 100
        </strong>
        <meter aria-label="Carinho" min={0} max={100} value={love} />
        <div>
          {thresholds.map((min, i) => (
            <span
              key={min}
              className={i < opened ? 'opened' : i < rank ? 'earned' : ''}
            >
              {i < opened ? '✓ ' : ''}
              {min} ♥
            </span>
          ))}
        </div>
      </div>
      <div className="postActions">
        {(['talk', 'play', 'hug'] as const).map((action, i) => (
          <button key={action} disabled={busy} onClick={() => void act(action)}>
            <Icon
              name={
                action === 'talk'
                  ? 'Missões'
                  : action === 'play'
                    ? 'pet'
                    : 'heart'
              }
            />
            {{ talk: 'Conversar', play: 'Brincar', hug: 'Abraçar' }[action]}
            {love < 100 && (
              <small aria-hidden> +{Math.min(100 - love, i + 1)}</small>
            )}
          </button>
        ))}
      </div>
      <div className="bondRewards">
        {present && (
          <div className="receipt" role="status" key={present.stage}>
            <Art id={present.item} /> {present.amount} ×{' '}
            {giftName(present.item)} na mochila
          </div>
        )}
        {gift ? (
          <button
            className="unwrap"
            disabled={busy}
            onClick={() => void act('parcel')}
          >
            <Parcel /> Abrir presente · {thresholds[opened]} ♥
          </button>
        ) : (
          opened < 4 && (
            <p>
              <Parcel /> Próximo presente com {thresholds[opened]} de carinho
            </p>
          )
        )}
        {opened > 0 && <strong>{perk(opened)}</strong>}
        {opened < 4 && (
          <small>
            {gift ? 'Ao abrir' : 'Próximo benefício'} · {perk(opened + 1)}
          </small>
        )}
        {!worker && opened > 0 && (
          <>
            <button
              className="teaBreak"
              disabled={busy || rested}
              onClick={() => void act('tea')}
            >
              <Icon name="energy" />
              {rested ? 'Pausa feita hoje' : 'Fazer uma pausa'}
            </button>
            <small>
              {guard
                ? 'Uma pausa por dia com Giovanni.'
                : 'Uma pausa por dia com um visitante à sua escolha.'}{' '}
              Renova à meia-noite de Brasília.
            </small>
          </>
        )}
      </div>
    </section>
  );
}
