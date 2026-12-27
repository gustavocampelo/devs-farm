import { useState, useEffect, useCallback } from 'react';
import { mock, supabase } from '../services/auth';
import type { RescueInfo } from '../services/square';
import type { Runtime } from '../sync/runtime';
import { levels } from '../content/levels';
import { Settings } from './FieldMenus';
import { Art } from './Art';
import './admin.css';

const labels = {
  coins: 'Moedas',
  crystals: 'Cristais',
  level: 'Nível',
  xp: 'XP total',
};
type Key = keyof typeof labels;
const keys = Object.keys(labels) as Key[];
type Player = Record<Key, number> & {
  id: string;
  name: string;
  farm: string;
  revision: number;
  ready: boolean;
  seen: string | null;
  online: boolean;
};
const maximum = {
  coins: Number.MAX_SAFE_INTEGER,
  crystals: Number.MAX_SAFE_INTEGER,
  level: levels.length,
  xp: levels.at(-1)!.xp,
};
const format = (n: number) => n.toLocaleString('pt-BR');

export function Options({
  recovered,
  r,
  exit,
  visit,
}: {
  r: Runtime;
  exit: () => void;
  recovered: () => void;
  visit: (id: string) => void;
}) {
  const [allowed, allow] = useState(false);
  const [open, show] = useState(false);
  const user = r.state.userId;
  useEffect(() => {
    const client = supabase;
    if (mock || !client?.auth) return;
    let generation = 0;
    function clear() {
      generation++;
      allow(false);
      show(false);
    }
    async function check() {
      const id = ++generation;
      try {
        const { data } = await client!.auth.getSession();
        if (id !== generation) return;
        if (!navigator.onLine || data.session?.user.id !== user) return clear();
        const reply = await client!.rpc('farm_admin_allowed', {});
        if (id === generation) {
          if (reply.data === true && !reply.error) allow(true);
          else clear();
        }
      } catch {
        if (id === generation) clear();
      }
    }
    const { data } = client.auth.onAuthStateChange((_, session) => {
      if (session?.user.id !== user) clear();
    });
    void check();
    window.addEventListener('offline', clear);
    window.addEventListener('online', check);
    window.addEventListener('focus', check);
    return () => {
      generation++;
      data.subscription.unsubscribe();
      window.removeEventListener('offline', clear);
      window.removeEventListener('online', check);
      window.removeEventListener('focus', check);
    };
  }, [user]);
  const deny = useCallback(() => {
    allow(false);
    show(false);
  }, []);
  if (allowed && open)
    return <Ledger r={r} visit={visit} back={() => show(false)} deny={deny} />;
  return (
    <>
      {allowed && (
        <button className="ledgerDoor" onClick={() => show(true)}>
          <Art id="Missões" />
          <span>
            Administração<small>Jogadores, presença e histórico</small>
          </span>
          <b aria-hidden>›</b>
        </button>
      )}
      <Settings r={r} exit={exit} recovered={recovered} />
    </>
  );
}

const dateTime = (t: string) =>
  new Date(t).toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
type Edit = {
  revision: number;
  recorded_at: string;
  previous: Record<Key, number>;
  updated: Record<Key, number> & { respawn?: RescueInfo };
};
function History({ id, deny }: { id: string; deny: () => void }) {
  const [entries, setEntries] = useState<Edit[]>([]);
  const [before, older] = useState<number | null>(null);
  const [more, setMore] = useState(false);
  const [error, fail] = useState(false);
  const [loading, wait] = useState(true);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    async function load() {
      wait(true);
      fail(false);
      try {
        const { data, error } = await supabase!.rpc('farm_admin_history', {
          p_player: id,
          p_before: before,
        });
        if (!active) return;
        if (error?.code === '42501') return deny();
        if (error) throw error;
        setEntries((prev) => [...prev, ...data.slice(0, 10)]);
        setMore(data.length > 10);
      } catch {
        if (active) fail(true);
      } finally {
        if (active) wait(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id, before, attempt, deny]);
  return (
    <div className="editLog">
      <strong>Histórico de alterações</strong>
      {!loading && !error && !entries.length && (
        <small>Você ainda não fez alterações pelo painel nesta conta.</small>
      )}
      {entries.map((e) => (
        <div key={e.revision} className="editItem">
          <time dateTime={e.recorded_at}>{dateTime(e.recorded_at)}</time>
          {e.updated.respawn && (
            <p>
              <b>
                Respawn ·{' '}
                {e.updated.respawn.cleared
                  ? 'Canteiros reiniciados'
                  : 'Plantação preservada'}
              </b>
              <br />
              Tarefas canceladas · {e.updated.respawn.tasks}
              {e.updated.respawn.cleared && (
                <>
                  {' '}
                  · Canteiros · {e.updated.respawn.plots} · Sementes devolvidas
                  · {e.updated.respawn.seeds}
                </>
              )}
              {e.updated.respawn.pausedGrow && <> · Flora de folga</>}
            </p>
          )}
          {keys
            .filter((k) => e.previous[k] !== e.updated[k])
            .map((k) => (
              <div className="ledgerBar" key={k}>
                <span>{labels[k]}</span>
                <b>
                  {format(e.previous[k])} → {format(e.updated[k])}
                </b>
              </div>
            ))}
        </div>
      ))}
      {loading ? (
        <small>Consultando histórico…</small>
      ) : error ? (
        <button onClick={() => retry(attempt + 1)}>
          Tentar carregar histórico novamente
        </button>
      ) : (
        more && (
          <button onClick={() => older(entries.at(-1)!.revision)}>
            Ver mais antigas
          </button>
        )
      )}
    </div>
  );
}
function Status({ p }: { p: Player }) {
  return (
    <small>
      <b className={p.online ? 'isHere' : 'isAway'}>
        {p.online ? 'Online' : 'Offline'}
      </b>{' '}
      · Último acesso {p.seen ? dateTime(p.seen) : 'sem registro'}
    </small>
  );
}
function Ledger({
  visit,
  r,
  back,
  deny,
}: {
  r: Runtime;
  back: () => void;
  visit: (id: string) => void;
  deny: () => void;
}) {
  const [query, setQuery] = useState('');
  const [rows, list] = useState<Player[]>([]);
  const [offset, page] = useState(0);
  const [player, pick] = useState<Player>();
  const [draft, set] = useState<Record<Key, string>>({
    coins: '',
    crystals: '',
    level: '',
    xp: '',
  });
  const [review, confirm] = useState(false);
  const [message, note] = useState('');
  const [busy, wait] = useState(false);
  const valid = keys.every(
    (k) =>
      /^\d+$/.test(draft[k]) &&
      +draft[k] <= maximum[k] &&
      +draft[k] >= (k === 'level' ? 1 : 0),
  );
  const changes = keys.filter((k) => player?.[k] !== +draft[k]);
  function change(k: Key, value: string) {
    const next = { ...draft, [k]: value };
    if (value && k === 'level' && levels[+value - 1])
      next.xp = String(levels[+value - 1]!.xp);
    if (value && k === 'xp')
      next.level = String(levels.filter((l) => l.xp <= +value).length);
    set(next);
  }
  function select(p: Player) {
    pick(p);
    confirm(false);
    note('');
    set({
      coins: String(p.coins),
      crystals: String(p.crystals),
      level: String(p.level),
      xp: String(p.xp),
    });
  }
  const [filter, searchFor] = useState('');
  const [online, restrict] = useState(false);
  const [refresh, refreshNow] = useState(0);
  const [counts, count] = useState({ total: 0, online: 0 });
  const [problem, report] = useState('');
  const [loading, loadingList] = useState(true);
  const size = online ? counts.online : counts.total;
  function search(at: number, term = filter, only = online) {
    page(at);
    searchFor(term);
    restrict(only);
    note('');
    list([]);
    loadingList(true);
    refreshNow((x) => x + 1);
  }
  useEffect(() => {
    if (player) return;
    let active = true,
      pending = false;
    async function load(initial = false) {
      if (pending || (!initial && document.hidden)) return;
      pending = true;
      try {
        if (initial && r.writer) await r.sync();
        if (!active) return;
        const { data, error } = await supabase!.rpc('farm_admin_directory', {
          p_query: filter,
          p_offset: offset,
          p_online: online,
        });
        if (!active) return;
        if (error?.code === '42501') return deny();
        if (error) throw error;
        if (!data.players.length && offset) {
          page(0);
          return;
        }
        list(data.players);
        count({ total: data.total, online: data.online });
        report('');
      } catch {
        if (active) {
          list([]);
          count({ total: 0, online: 0 });
          report('Falha na consulta. Tente atualizar a lista.');
        }
      } finally {
        pending = false;
        if (active) loadingList(false);
      }
    }
    void load(true);
    const update = () => void load();
    const timer = window.setInterval(update, 30000);
    document.addEventListener('visibilitychange', update);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [filter, offset, online, refresh, player, r, deny]);
  async function save() {
    if (!player || !review || busy || !valid || !changes.length) return;
    wait(true);
    note('');
    try {
      const own = player.id === r.state.userId;
      if (own) {
        await r.sync();
        if (!r.writer || r.status !== 'Salvo na conta') {
          note('Retome e sincronize sua fazenda antes de editar.');
          return;
        }
      }
      const { error } = await supabase!.rpc('farm_admin_save', {
        p_player: player.id,
        p_revision: player.revision,
        p_coins: +draft.coins,
        p_crystals: +draft.crystals,
        p_level: +draft.level,
        p_xp: +draft.xp,
      });
      if (error?.code === '42501') return deny();
      if (error?.code === '40001') {
        note('O progresso mudou. Pesquise novamente antes de editar.');
        return;
      }
      if (error) throw error;
      note('Alterações salvas para ' + player.name + '.');
      if (own) {
        await r.sync().catch(() => undefined);
        if (r.status !== 'Salvo na conta')
          note('Alterações salvas. Sincronize para atualizar sua fazenda.');
      }
    } catch {
      note(
        'Não foi possível confirmar a gravação. Pesquise novamente para conferir os valores.',
      );
    } finally {
      pick(undefined);
      loadingList(true);
      list([]);
      confirm(false);
      wait(false);
    }
  }
  return (
    <div className="adminLedger" aria-busy={busy}>
      <div className="ledgerBar">
        <strong>Administração</strong>
        <button
          disabled={busy}
          onClick={() => {
            if (!player) return back();
            if (review) confirm(false);
            else {
              list([]);
              loadingList(true);
              pick(undefined);
            }
          }}
        >
          Voltar
        </button>
      </div>
      {!player ? (
        <>
          <div className="playerFilters">
            <button
              aria-pressed={!online}
              onClick={() => search(0, filter, false)}
            >
              Todos · {counts.total}
            </button>
            <button
              aria-pressed={online}
              onClick={() => search(0, filter, true)}
            >
              Online · {counts.online}
            </button>
            <button aria-label="Atualizar lista" onClick={() => search(offset)}>
              ↻
            </button>
          </div>
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              search(0, query.trim());
            }}
          >
            <label htmlFor="lookup">Nome, fazenda, e-mail completo ou ID</label>
            <div className="ledgerBar">
              <input
                type="search"
                id="lookup"
                value={query}
                maxLength={128}
                placeholder="Buscar jogador"
                spellCheck={false}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (!e.target.value && filter) search(0, '');
                }}
              />
              <button>Buscar</button>
            </div>
            {filter && (
              <button
                type="button"
                className="clearQuery"
                onClick={() => {
                  setQuery('');
                  search(0, '');
                }}
              >
                Limpar filtro · {filter}
              </button>
            )}
            <small>
              Online indica atividade nos últimos 2 minutos. Horários locais.
            </small>
          </form>
          {message && <div role="status">{message}</div>}
          {loading ? (
            <small>Consultando jogadores…</small>
          ) : problem ? (
            <div role="alert">{problem}</div>
          ) : (
            !rows.length && (
              <div className="ledgerEmpty">
                <Art id="Casa" />
                {online
                  ? 'Nenhum jogador online neste filtro.'
                  : 'Nenhum jogador encontrado.'}
              </div>
            )
          )}
          {rows.map((p) => (
            <button className="ledgerRow" key={p.id} onClick={() => select(p)}>
              <Art id="Casa" />
              <span>
                {p.name} · {p.farm}
                <Status p={p} />
                {p.ready && (
                  <small>
                    Nv. {p.level} · {format(p.coins)} moedas ·{' '}
                    {format(p.crystals)} cristais
                  </small>
                )}
                <small>#{p.id.slice(0, 8)}</small>
              </span>
              <b aria-hidden>›</b>
            </button>
          ))}
          {size > 10 && (
            <div className="ledgerBar">
              <button
                disabled={!offset || loading}
                onClick={() => search(offset - 10)}
              >
                Anterior
              </button>
              {offset / 10 + 1} de {Math.ceil(size / 10)}
              <button
                disabled={offset + 10 >= size || loading}
                onClick={() => search(offset + 10)}
              >
                Próxima
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="ledgerName">
            <Art id="Casa" /> {player.name} · {player.farm}
            <Status p={player} />
            <small>{player.id}</small>
            {player.ready && player.id !== r.state.userId && (
              <button type="button" onClick={() => visit(player.id)}>
                Visitar fazenda
              </button>
            )}
          </div>
          {!player.ready ? (
            <small>
              A edição ficará disponível quando o jogador iniciar a fazenda.
            </small>
          ) : review ? (
            <>
              <strong>Confira antes de salvar</strong>
              {changes.map((k) => (
                <div key={k} className="ledgerBar">
                  <span>{labels[k]}</span>
                  <b>
                    {format(player[k])} → {format(+draft[k])}
                  </b>
                </div>
              ))}
              <small>
                A alteração entra no histórico e aparece na próxima
                sincronização do jogador.
              </small>
              <button disabled={busy} onClick={() => void save()}>
                Confirmar alterações
              </button>
            </>
          ) : (
            <>
              <div className="ledgerGrid">
                {keys.map((k) => (
                  <label key={k}>
                    {labels[k]}
                    <input
                      inputMode="numeric"
                      autoComplete="off"
                      value={draft[k]}
                      maxLength={16}
                      onChange={(e) => {
                        if (/^\d*$/.test(e.target.value))
                          change(k, e.target.value);
                      }}
                    />
                    <small>Atual · {format(player[k])}</small>
                  </label>
                ))}
              </div>
              <small>
                O nível define o XP inicial da faixa. Ajustar o XP recalcula o
                nível. A edição não concede prêmios.
              </small>
              {!valid && (
                <small role="alert">
                  Use inteiros positivos ou zero. Nível de 1 a 100 e XP até{' '}
                  {format(maximum.xp)}.
                </small>
              )}
              <button
                disabled={!valid || !changes.length}
                onClick={() => confirm(true)}
              >
                Revisar alterações
              </button>
            </>
          )}
        </>
      )}
      {player && !review && (
        <History key={player.id} id={player.id} deny={deny} />
      )}
      {busy && <div role="status">Salvando…</div>}
    </div>
  );
}
