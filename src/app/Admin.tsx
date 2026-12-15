import { useState, useEffect } from 'react';
import { mock, supabase } from '../services/auth';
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
};
const maximum = {
  coins: Number.MAX_SAFE_INTEGER,
  crystals: Number.MAX_SAFE_INTEGER,
  level: levels.length,
  xp: levels.at(-1)!.xp,
};
const format = (n: number) => n.toLocaleString('pt-BR');

export function Options({ r, exit }: { r: Runtime; exit: () => void }) {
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
  if (allowed && open)
    return (
      <Ledger
        r={r}
        back={() => show(false)}
        deny={() => {
          allow(false);
          show(false);
        }}
      />
    );
  return (
    <>
      {allowed && (
        <button className="ledgerDoor" onClick={() => show(true)}>
          <Art id="Missões" />
          <span>
            Administração<small>Pesquisar jogadores e ajustar progresso</small>
          </span>
          <b aria-hidden>›</b>
        </button>
      )}
      <Settings r={r} exit={exit} />
    </>
  );
}

function Ledger({
  r,
  back,
  deny,
}: {
  r: Runtime;
  back: () => void;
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
  async function search(at: number) {
    if (busy) return;
    wait(true);
    note('');
    list([]);
    try {
      if (r.writer) await r.sync();
      const { data, error } = await supabase!.rpc('farm_admin_search', {
        p_query: query.trim(),
        p_offset: at,
      });
      if (error?.code === '42501') return deny();
      if (error) throw error;
      list(data);
      page(at);
      if (!data.length) note('Nenhum jogador encontrado. Confira a pesquisa.');
    } catch {
      note('Falha na consulta. Confira a conexão e tente novamente.');
    } finally {
      wait(false);
    }
  }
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
      list([]);
      confirm(false);
      wait(false);
    }
  }
  return (
    <div className="ledger" aria-busy={busy}>
      <div className="ledgerBar">
        <strong>Administração</strong>
        <button
          disabled={busy}
          onClick={() => {
            if (!player) return back();
            if (review) confirm(false);
            else pick(undefined);
          }}
        >
          Voltar
        </button>
      </div>
      {!player ? (
        <>
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              void search(0);
            }}
          >
            <label htmlFor="lookup">Nome, fazenda, e-mail completo ou ID</label>
            <div className="ledgerBar">
              <input
                type="search"
                id="lookup"
                value={query}
                maxLength={128}
                disabled={busy}
                placeholder="Buscar jogador"
                spellCheck={false}
                onChange={(e) => {
                  setQuery(e.target.value);
                  list([]);
                  note('');
                }}
              />
              <button disabled={busy || query.trim().length < 2}>Buscar</button>
            </div>
          </form>
          {!rows.length && !message && !busy && (
            <div className="ledgerEmpty">
              <Art id="Casa" />
              Digite pelo menos dois caracteres.
            </div>
          )}
          {rows.slice(0, 10).map((p) => (
            <button
              className="ledgerRow"
              key={p.id}
              disabled={busy}
              onClick={() => select(p)}
            >
              <Art id="Casa" />
              <span>
                {p.name} · {p.farm}
                <small>
                  Nv. {p.level} · {format(p.coins)} moedas ·{' '}
                  {format(p.crystals)} cristais
                </small>
                <small>#{p.id.slice(0, 8)}</small>
              </span>
              <b aria-hidden>›</b>
            </button>
          ))}
          {rows.length > 0 && (offset > 0 || rows.length > 10) && (
            <div className="ledgerBar">
              <button
                disabled={!offset || busy}
                onClick={() => void search(offset - 10)}
              >
                Anterior
              </button>
              Página {offset / 10 + 1}
              <button
                disabled={rows.length <= 10 || busy}
                onClick={() => void search(offset + 10)}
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
            <small>{player.id}</small>
          </div>
          {review ? (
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
      <div role="status">{busy ? 'Aguarde…' : message}</div>
    </div>
  );
}
