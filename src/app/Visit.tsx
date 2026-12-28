import Phaser from 'phaser';
import { useRef, useState, useEffect } from 'react';
import { Runtime } from '../sync/runtime';
import { blocked, fresh, growth } from '../domain/engine';
import type { Payload } from '../domain/state';
import { Valley, type Controls } from '../game/Valley';
import { square, type Visit } from '../services/square';
import { residents } from '../game/Visitors';
import { worldToGrid, gridToWorld } from '../game/rendering/isometric';
import { Art } from './Art';
import { Icon } from './ToolArt';

import { Respawn } from './Respawn';
// Isolated in-memory view: no IndexedDB, owner queue or command transport.
class GuestScene extends Runtime {
  override async dispatch(p: Payload) {
    if (p.type !== 'position')
      throw Error('Esta ação é exclusiva do proprietário.');
    this.state.position = p.position;
  }
}
type Reset = { version: string; clearBeds: boolean };
export function VisitField({
  r,
  code,
  back,
}: {
  r: Runtime;
  code: string;
  back: (why?: string) => void;
}) {
  const el = useRef<HTMLDivElement>(null),
    scene = useRef<Valley | null>(null),
    ask = useRef<(name: string, id: string, reset?: Reset) => void>(() => {});
  const [visit, show] = useState<Visit>(),
    [id, select] = useState(''),
    [note, say] = useState(''),
    [busy, setBusy] = useState(false);
  const [review, inspect] = useState<Visit>();
  const [sent, mark] = useState(false);
  const [confirm, question] = useState(false);
  const [reply, feedback] = useState('');
  const befriend = async () => {
    if (!visit || busy || sent) return;
    setBusy(true);
    try {
      await square(
        r,
        visit.relation === 'received' ? 'accept' : 'send',
        visit.farm.code,
      );
      mark(true);
      feedback(
        visit.relation === 'received'
          ? 'Amizade confirmada!'
          : 'Convite enviado!',
      );
    } catch (e) {
      feedback(e instanceof Error ? e.message : 'Tente de novo.');
    } finally {
      setBusy(false);
    }
  };
  const exit = useRef(back);
  useEffect(() => {
    exit.current = back;
  });
  useEffect(() => {
    let stopped = false,
      busy = false,
      game: Phaser.Game | undefined,
      world: GuestScene | undefined,
      c: Controls | undefined,
      timer: number | undefined,
      last: Visit | undefined,
      deferred: Reset | undefined,
      host = code;
    async function fetchView(action = 'visit', target = '', reset?: Reset) {
      if (stopped || busy || document.hidden) return;
      window.clearTimeout(timer);
      busy = true;
      if (target || reset) setBusy(true);
      try {
        if (!world) {
          await r.sync();
          if (r.status !== 'Salvo na conta' || (await r.pending()).length)
            throw Error('Sincronize sua fazenda antes da visita.');
        }
        const tile = world?.state.tiles.find((t) => t.id === target);
        const actor = scene.current?.actor;
        const cell = actor
          ? worldToGrid(actor.x, actor.y)
          : world?.state.position;
        const next = await square<Visit>(r, action, host, {
          version: reset?.version ?? last?.version,
          ...(reset ? { clearBeds: reset.clearBeds, confirmed: true } : {}),
          position: cell && { x: Math.round(cell.x), y: Math.round(cell.y) },
          id: target,
          readyAt: tile?.readyAt,
          plantedAt: tile?.plantedAt,
        });
        if (stopped) return;
        if (!next.farm && last) next.farm = last.farm;
        last = next;
        host = next.farm.code;
        if (!world) {
          const state = {
            ...fresh(r.state.userId, r.now()),
            ...next.farm,
            position: next.position,
            appearance: r.state.appearance,
          };
          world = new GuestScene({
            userId: r.state.userId,
            state,
            confirmed: state,
            deviceId: r.deviceId,
            epoch: r.epoch,
          });
          world.writer = true;
          world.now = () => r.now();
          world.emit = () => {
            if (world?.notice) say(world.notice);
          };
          c = {
            tool: 'walk',
            seed: '',
            visiting: true,
            open: () => {},
            placed: () => {},
            focus: (id) => {
              if (!last?.canHelp && !last?.canSteal) return;
              question(false);
              select(id);
              say('');
            },
          };
          scene.current = new Valley(world, c);
          c.loadError = () =>
            exit.current(
              'Os gráficos não carregaram. Confira a conexão e tente visitar de novo.',
            );
          game = new Phaser.Game({
            type: Phaser.AUTO,
            parent: el.current!,
            // A hidden or unmounting field can measure 0 × 0 before Phaser stops.
            scale: {
              mode: Phaser.Scale.RESIZE,
              min: { width: 16, height: 16 },
            },
            pixelArt: true,
            backgroundColor: '#83ba72',
            scene: scene.current,
            audio: { noAudio: true },
          });
        } else {
          const changed = world.state.revision !== next.farm.revision;
          Object.assign(world.state, next.farm);
          if (changed && scene.current && actor) {
            const walls = blocked(world.state);
            if (
              walls.has(
                world.state.position.x + ',' + world.state.position.y,
              ) ||
              scene.current.route.some((p) => walls.has(p.x + ',' + p.y))
            ) {
              scene.current.route = [];
              scene.current.moving = false;
              world.state.position = next.position;
              const point = gridToWorld(next.position.x, next.position.y);
              actor.setPosition(point.x, point.y);
            }
          }
        }
        c!.people = [
          ...next.people,
          ...residents(next.guests ?? {}, next.farm.staff, next.serverTime),
        ];
        show(next);
        if (next.respawn) {
          const result = next.respawn;
          say(
            'Respawn concluído. ' +
              'Fila cancelada · ' +
              result.tasks +
              ' ações. ' +
              (result.cleared
                ? 'Sementes devolvidas · ' + result.seeds + '.'
                : 'Plantação preservada.') +
              (result.pausedGrow
                ? ' Flora de folga até o dono retomar o turno.'
                : ''),
          );
          select('');
        }
        if (target) {
          say(
            action === 'steal'
              ? 'Colheita guardada na sua mochila.'
              : action === 'heal'
                ? 'Planta recuperada · 1 remédio usado'
                : 'Rega concluída!',
          );
          select('');
          if (c)
            c.gesture = {
              row: action === 'steal' ? 5 : action === 'heal' ? 3 : 4,
              until: r.now() + 1500,
            };
          if (action === 'heal' || action === 'steal') void r.sync();
        }
      } catch (e) {
        const why = e instanceof Error ? e.message : 'Visita encerrada.';
        if (
          !world ||
          action === 'visit' ||
          (e as { revoked?: boolean }).revoked
        ) {
          exit.current(why);
          return;
        }
        say(
          reset
            ? 'Respawn sem confirmação. Confira a fazenda e o histórico. ' + why
            : why,
        );
      } finally {
        busy = false;
        if (reset) inspect(undefined);
        const pending = deferred;
        deferred = undefined;
        if (pending && !stopped && !document.hidden)
          void fetchView('respawn', '', pending);
        else {
          setBusy(false);
          if (!stopped) timer = window.setTimeout(() => void fetchView(), 2300);
        }
      }
    }
    ask.current = (name, id, reset) => {
      if (busy) {
        if (reset) {
          deferred = reset;
          setBusy(true);
          return;
        }
        say('Atualizando a visita. Tente em um instante.');
        return;
      }
      void fetchView(name, id, reset);
    };
    const visibility = () => {
      if (!document.hidden) void fetchView();
    };
    document.addEventListener('visibilitychange', visibility);
    void fetchView();
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', visibility);
      window.clearTimeout(timer);
      game?.destroy(true);
      scene.current = null;
      void square(r, 'leave').catch(() => {});
    };
  }, [code, r]);
  const tile = visit?.farm.tiles.find(
      (t) => t.id === id && t.state === 'planted',
    ),
    rot = tile && growth(tile, r.now()).rotten,
    ripe = tile && growth(tile, r.now()).ready;
  return (
    <div className="awayField" role="dialog" aria-label="Visita à fazenda">
      <div className="field" ref={el} />
      <div className="awayHead">
        <b>
          <Icon name="Casa" />{' '}
          {visit
            ? 'Visitando ' + visit.farm.farmName + ' · ' + visit.farm.name
            : 'A caminho…'}
        </b>
        {visit?.outing &&
          !sent &&
          ['new', 'received'].includes(visit.relation) && (
            <button disabled={busy} onClick={() => void befriend()}>
              <Icon name="heart" />
              {visit.relation === 'received'
                ? 'Aceitar amizade'
                : 'Adicionar fazendeiro'}
            </button>
          )}
        {visit?.rescue && (
          <button
            className="rescueButton"
            disabled={busy}
            onClick={() => {
              select('');
              say('');
              inspect(visit);
            }}
          >
            <Icon name="Casa" /> Respawn
          </button>
        )}
        {reply && <b role="status">{reply}</b>}
        <button onClick={() => back()}>Voltar à minha fazenda</button>
      </div>
      {review?.rescue && visit?.rescue && (
        <Respawn
          view={review}
          busy={busy}
          changed={review.version !== visit.version}
          close={() => inspect(undefined)}
          confirm={(clearBeds) =>
            ask.current('respawn', '', { clearBeds, version: review.version })
          }
        />
      )}
      <div className="zoom">
        {[1, -1].map((d) => (
          <button
            key={d}
            onClick={() => {
              const cam = scene.current?.cameras?.main;
              if (cam) cam.setZoom(Phaser.Math.Clamp(cam.zoom + d, 1, 4));
            }}
          >
            {d === 1 ? '+' : '−'}
          </button>
        ))}
      </div>
      <div className="awayTools">
        {note && (
          <div className="hint" role="status">
            {note}
          </div>
        )}
        {tile && visit && (visit.canHelp || visit.canSteal) ? (
          <div className="visitCrop">
            <Art id={tile.cropId ? 'seed:' + tile.cropId : 'plot'} />
            <strong>
              {ripe
                ? 'Pronta para colher'
                : rot
                  ? 'Apodrecida'
                  : tile.watered
                    ? 'Já regada'
                    : 'Precisa de água'}
            </strong>
            {visit.canHelp && (
              <button
                disabled={
                  busy || (!rot && tile.watered) || (!!rot && !visit?.medicine)
                }
                onClick={() => ask.current(rot ? 'heal' : 'water', id)}
              >
                {rot ? 'Usar meu remédio · ' + visit?.medicine : 'Regar'}
              </button>
            )}
            {ripe && visit.canSteal && (
              <>
                {confirm && (
                  <small>
                    Se Giovanni estiver de guarda, você será expulso até amanhã.
                    A tentativa fica no histórico.
                  </small>
                )}
                <button
                  disabled={busy}
                  onClick={() =>
                    confirm ? ask.current('steal', id) : question(true)
                  }
                >
                  {confirm ? 'Confirmar roubo' : 'Roubar colheita'}
                </button>
              </>
            )}
            <button onClick={() => select('')}>Fechar</button>
          </div>
        ) : (
          visit && (
            <div className="hint">
              {visit.canHelp
                ? 'Toque no chão para andar ou numa planta para ajudar.'
                : visit.outing
                  ? visit.canSteal
                    ? 'Arraste para explorar ou toque numa planta madura.'
                    : 'Você já colheu aqui hoje.'
                  : visit.rescue
                    ? 'Visita administrativa · Respawn disponível'
                    : 'Visita somente para leitura'}
            </div>
          )
        )}
      </div>
    </div>
  );
}
