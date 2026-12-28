import {
  departure,
  report,
  work,
  type Report,
  type Departure,
} from '../domain/absence';
import { advanceQueue, type Progress } from '../domain/background';
import Dexie, { type Table } from 'dexie';
import { apply, fresh, seedChoice } from '../domain/engine';
import {
  stateSchema,
  type State,
  type Payload,
  type Envelope,
} from '../domain/state';
import { catalog } from '../content/catalog';
import { mock, supabase } from '../services/auth';

type Local = {
  userId: string;
  state: State;
  confirmed: State;
  deviceId: string;
  epoch: number;
};
class GameDB extends Dexie {
  worlds!: Table<Local, string>;
  commands!: Table<Envelope & { userId: string }, string>;
  backups!: Table<
    { id?: number; userId: string; at: number; data: unknown; reason: string },
    number
  >;
  constructor() {
    super('devs-farm-live');
    this.version(1).stores({
      worlds: 'userId',
      commands: 'id,[userId+sequence],userId',
      backups: '++id,userId',
    });
  }
}
export const gameDB = new GameDB();
type Reply = {
  state: State;
  epoch: number;
  serverTime: number;
  accepted: string[];
  rejected?: { id: string; reason: string }[];
  conflict?: boolean;
};
export class Runtime {
  state: State;
  confirmed: State;
  deviceId: string;
  epoch: number;
  status = 'Salvo neste dispositivo';
  notice = '';
  writer = false;
  switched = false;
  private listeners = new Set<() => void>();
  private chain = Promise.resolve();
  private syncing: Promise<void> | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private retry = 1000;
  private disposed = false;
  private unlock: (() => void) | undefined;
  private offset = 0;
  private clockBase = Date.now();
  private monoBase = performance.now();
  private lease: ReturnType<typeof setInterval> | undefined;
  private online = () => {
    if (this.switched) return;
    void this.sync().catch(() => undefined);
  };
  constructor(local: Local) {
    this.state = local.state;
    this.confirmed = local.confirmed;
    this.deviceId = local.deviceId;
    this.epoch = local.epoch;
  }
  static async open(userId: string) {
    let local = await gameDB.worlds.get(userId);
    if (local) {
      local.state = stateSchema.parse(local.state);
      local.state.inventory.plot ??= 3;
      local.confirmed = stateSchema.parse(local.confirmed);
      if (local.state.userId !== userId || local.confirmed.userId !== userId)
        throw new Error('Conta divergente no armazenamento local.');
    }
    if (!local) {
      if (!mock && !navigator.onLine)
        throw new Error('Conecte para preparar esta conta neste dispositivo.');
      const state = fresh(userId, Date.now());
      local = {
        userId,
        state,
        confirmed: state,
        deviceId: crypto.randomUUID(),
        epoch: 0,
      };
    }
    const runtime = new Runtime(local);
    await runtime.acquire();
    if (!mock && navigator.onLine && runtime.writer) {
      try {
        await runtime.activate();
      } catch (error) {
        if (!(await gameDB.worlds.get(userId))) {
          runtime.dispose();
          throw error;
        }
        runtime.notice = 'Conexão indisponível. Progresso local preservado.';
      }
    }
    if (!runtime.writer)
      runtime.notice =
        'Outra aba está cuidando desta fazenda. Esta aba está em leitura.';
    if (runtime.writer) {
      try {
        await runtime.restoreQueue();
        await runtime.save();
      } catch (error) {
        runtime.dispose();
        throw error;
      }
    }
    window.addEventListener('online', runtime.online);
    document.addEventListener('visibilitychange', runtime.onVisibility);
    window.addEventListener('focus', runtime.online);
    window.addEventListener('pagehide', runtime.hide);
    window.addEventListener('pageshow', runtime.onVisibility);
    if (runtime.writer) {
      runtime.autosave = setInterval(runtime.flush, 180000);
      runtime.onVisibility();
    }
    return runtime;
  }
  now() {
    return Math.max(
      this.state.lastClock,
      Math.floor(
        this.clockBase + (performance.now() - this.monoBase) + this.offset,
      ),
    );
  }
  subscribe = (callback: () => void) => {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  };
  emit() {
    for (const l of this.listeners) l();
  }

  private envelope(
    base: State,
    payload: Payload,
    now: number,
    index: number,
  ): Envelope & { userId: string } {
    return {
      id: crypto.randomUUID(),
      userId: base.userId,
      deviceId: this.deviceId,
      epoch: this.epoch,
      sequence: base.sequence + index + 1,
      revision: base.revision + index,
      adminRevision: base.adminRevision,
      contentVersion: 2,
      protocolVersion: 1,
      at: now,
      payload,
    };
  }
  summary?: Report;
  private get departureKey() {
    return 'farm-away:' + this.state.userId;
  }
  private checkpoint() {
    if (!this.writer || this.switched || this.disposed) return;
    try {
      localStorage.setItem(
        this.departureKey,
        JSON.stringify(departure(this.state, this.now(), this.progress?.())),
      );
    } catch {
      /* IndexedDB still holds the last command. */
    }
  }
  private async restoreQueue() {
    const state = this.state,
      until = this.now();
    // A closed browser runs no timers. The authoritative queue and last
    // command survive on other devices; local metadata refines the recap.
    let previous: Departure | undefined;
    try {
      const mark = JSON.parse(
        localStorage.getItem(this.departureKey) ?? 'null',
      ) as Departure | null;
      if (
        mark &&
        mark.epoch === this.epoch &&
        mark.admin === state.adminRevision &&
        mark.sequence <= state.sequence &&
        Number.isSafeInteger(mark.at) &&
        mark.at >= 0 &&
        Array.isArray(mark.counts) &&
        mark.counts.length === work.length &&
        mark.counts.every(Number.isSafeInteger)
      )
        previous = { ...mark, at: Math.min(mark.at, until) };
    } catch {
      /* Missing or obsolete local checkpoint. */
    }
    const before = previous ?? departure(state, state.lastClock);
    if (state.tasks.length && !state.paused) {
      const progress =
        previous?.sequence === state.sequence ? previous.progress : undefined;
      this.away = {
        from: Math.max(state.lastClock, before.at),
        progress:
          progress &&
          Number.isSafeInteger(progress.remaining) &&
          progress.remaining >= 0
            ? progress
            : undefined,
      };
      this.advance(true);
      await this.chain;
      if (this.state.sequence !== state.sequence && navigator.onLine)
        await this.sync();
    }
    if (!mock && this.writer && navigator.onLine && this.state.crew)
      await this.sync();
    if (
      this.writer &&
      this.state.adminRevision === before.admin &&
      this.state.deviceEpoch === state.deviceEpoch &&
      (previous ||
        state.tasks.length ||
        state.tiles.length ||
        state.objects.length ||
        state.crew)
    )
      this.summary = report(before, this.state, until);
    this.checkpoint();
  }
  private autosave?: ReturnType<typeof setInterval>;
  private background?: ReturnType<typeof setInterval>;
  private away?: { from: number; progress?: Progress };
  progress?: () => Progress | undefined;
  resuming = false;
  resumed?: { at: number; from: number; progress?: Progress };
  private flush = () => {
    if (!this.writer || this.disposed || this.switched) return;
    void this.chain
      .then(() => this.pending())
      .then((batch) => (batch.length ? this.sync() : undefined))
      .catch(() => undefined);
  };
  private onVisibility = () => {
    if (document.hidden) this.hide();
    else this.show();
  };
  private hide = () => {
    if (!this.writer || this.disposed || this.switched) return;
    if (!this.away) {
      this.checkpoint();
      this.away = { from: this.now(), progress: this.progress?.() };
      if (this.state.tasks.length && !this.state.paused)
        this.background = setInterval(() => this.advance(false), 5000);
    }
    this.flush();
  };
  private show = () => {
    if (!this.away) return;
    if (this.background) clearInterval(this.background);
    this.background = undefined;
    this.advance(true);
    void this.chain.then(() => {
      if (!this.away) this.checkpoint();
    });
    this.flush();
  };
  private advance(returning: boolean) {
    const away = this.away;
    if (!away) return;
    if (returning) {
      this.away = undefined;
      this.resuming = true;
    }
    const until = this.now();
    this.chain = this.chain
      .then(async () => {
        if (this.disposed || !this.writer || this.switched || this.state.paused)
          return;
        while (this.state.tasks.length && !this.disposed && this.writer) {
          const { state, commands } = advanceQueue(
            this.state,
            away.from,
            until,
            away.progress,
          );
          if (!commands.length) break;
          const batch = commands.map(({ at, payload }, i) =>
            this.envelope(this.state, payload, at, i),
          );
          await gameDB.transaction(
            'rw',
            gameDB.worlds,
            gameDB.commands,
            async () => {
              await gameDB.commands.bulkPut(batch);
              await gameDB.worlds.put({ ...this.record(), state });
            },
          );
          this.state = state;
          away.from = state.lastClock;
          away.progress = undefined;
          this.status = navigator.onLine
            ? 'Salvo neste dispositivo'
            : 'Sem conexão';
          this.schedule();
          if (commands.length < 100) break;
        }
        if (returning) this.resumed = { ...away, at: until };
        if (!this.state.tasks.length && this.background) {
          clearInterval(this.background);
          this.background = undefined;
        }
      })
      .catch(() => {
        this.notice =
          'Não foi possível atualizar a fila. Verifique o armazenamento do dispositivo.';
      })
      .finally(() => {
        if (returning) this.resuming = false;
        this.emit();
      });
  }
  private async acquire() {
    if (navigator.locks) {
      await new Promise<void>((resolve) => {
        void navigator.locks.request(
          `devs-farm:${this.state.userId}`,
          { ifAvailable: true },
          async (lock) => {
            this.writer = Boolean(lock);
            resolve();
            if (lock)
              await new Promise<void>((release) => {
                this.unlock = release;
              });
          },
        );
      });
    } else {
      const key = `devs-farm-writer:${this.state.userId}`,
        token = crypto.randomUUID();
      const claim = () => {
        if (this.switched) return;
        const raw = localStorage.getItem(key);
        const prior = raw
          ? (JSON.parse(raw) as { token: string; at: number })
          : undefined;
        if (prior && prior.token !== token && Date.now() - prior.at < 15000) {
          this.writer = false;
          return;
        }
        localStorage.setItem(key, JSON.stringify({ token, at: Date.now() }));
        this.writer = true;
      };
      claim();
      this.lease = setInterval(claim, 5000);
      this.unlock = () => {
        if (this.writer) localStorage.removeItem(key);
      };
    }
  }
  private async rpc(
    name: string,
    args: Record<string, unknown>,
  ): Promise<Reply> {
    if (!supabase) throw new Error('Configuração do servidor ausente.');
    const { data, error } = await supabase.rpc(name, args);
    if (error) throw new Error(error.message);
    const reply = data as Reply;
    reply.state = stateSchema.parse(reply.state);
    if (reply.state.userId !== this.state.userId)
      throw new Error('Resposta de outra conta recusada.');
    this.offset = reply.serverTime - Date.now();
    this.clockBase = Date.now();
    this.monoBase = performance.now();
    return reply;
  }
  private async activate() {
    const reply = await this.rpc('bootstrap', {
      p_device: this.deviceId,
      p_epoch: this.epoch,
    });
    this.epoch = reply.epoch;
    if (
      reply.conflict ||
      reply.state.adminRevision !== this.state.adminRevision
    ) {
      await this.recover(
        reply.state,
        'Outro dispositivo ou edição administrativa. A cópia anterior foi preservada.',
      );
    } else {
      const pending = await this.pending();
      this.confirmed = reply.state;
      if (!pending.length) this.state = reply.state;
      else if (this.state.deviceEpoch !== reply.epoch)
        await this.recover(reply.state, 'O dispositivo escritor mudou.');
    }
    this.state.deviceEpoch = this.epoch;
    this.status = 'Salvo na conta';
    if ((await this.pending()).length) this.schedule(250);
  }
  private record(): Local {
    return {
      userId: this.state.userId,
      state: this.state,
      confirmed: this.confirmed,
      deviceId: this.deviceId,
      epoch: this.epoch,
    };
  }
  private async save() {
    await gameDB.worlds.put(this.record());
  }
  pending() {
    return gameDB.commands
      .where('userId')
      .equals(this.state.userId)
      .sortBy('sequence');
  }
  // Also cover the preflight sync of premium actions, which runs before
  // their transaction is appended to the local command chain.
  private dispatching = 0;
  async dispatch(input: Payload): Promise<void> {
    this.dispatching++;
    try {
      await this.execute(input);
    } finally {
      this.dispatching--;
    }
  }

  async readyForUpdate() {
    if (
      this.disposed ||
      this.switched ||
      this.dispatching ||
      this.resuming ||
      this.away
    )
      return false;
    if (!this.writer) return true;
    await this.chain;
    if ((await this.pending()).length) await this.sync();
    const tail = this.chain;
    await tail;
    const remaining = await this.pending();
    // Another tap or a queue tick may have added a transaction while awaiting I/O.
    if (
      remaining.length ||
      tail !== this.chain ||
      this.dispatching ||
      this.disposed ||
      this.switched ||
      !this.writer ||
      this.away ||
      this.resuming
    )
      return false;
    this.checkpoint();
    return true;
  }

  private async execute(input: Payload): Promise<void> {
    const premium =
      input.type === 'unstick' ||
      input.type === 'staff' ||
      input.type === 'heal' ||
      input.type === 'eat' ||
      (input.type === 'manage' && input.action === 'premium') ||
      (input.type === 'buy' &&
        catalog.find((i) => i.id === input.id)?.currency === 'crystals');
    if (premium && !mock) {
      if (!navigator.onLine) {
        this.notice = 'Esta ação precisa de conexão.';
        this.emit();
        throw new Error(this.notice);
      }
      await this.sync();
      if (this.status !== 'Salvo na conta')
        throw new Error('Não foi possível confirmar o saldo na conta.');
    }
    const operation = this.chain.then(async () => {
      if (!this.writer || this.disposed)
        throw new Error('Esta aba não é o dispositivo escritor.');
      const now = this.now();
      let payload = input;
      if (payload.type === 'enqueue' && payload.action === 'plant') {
        const choice = seedChoice(this.state, payload.cropId ?? '');
        if (!choice)
          throw Error('Sem sementes disponíveis. Compre mais na Loja.');
        payload = { ...payload, cropId: choice.id };
      }

      const command = this.envelope(this.state, payload, now, 0);
      if (premium && !mock) {
        if ((await this.pending()).length)
          throw new Error('Sincronize as ações pendentes e tente de novo.');
        const { userId, ...envelope } = command;
        void userId;
        const reply = await this.rpc('sync_commands', {
          p_device: this.deviceId,
          p_epoch: this.epoch,
          p_commands: [envelope],
        });
        if (reply.conflict || !reply.accepted.includes(command.id))
          throw new Error(
            input.type === 'unstick'
              ? 'Respawn não confirmado. Sincronize a fazenda e tente de novo.'
              : 'Ação não confirmada. Confira seu saldo e se o alvo ainda está disponível.',
          );
        this.state = reply.state;
        this.confirmed = reply.state;
        await this.save();
        this.emit();
        return;
      }
      const next = apply(this.state, payload, now);
      await gameDB.transaction(
        'rw',
        gameDB.worlds,
        gameDB.commands,
        async () => {
          await gameDB.commands.put(command);
          await gameDB.worlds.put({ ...this.record(), state: next });
        },
      );
      this.state = next;
      if (!this.away) this.checkpoint();
      this.status = navigator.onLine
        ? 'Salvo neste dispositivo'
        : 'Sem conexão';
      this.emit();
      this.schedule();
    });
    this.chain = operation.catch((error) => {
      this.notice =
        error instanceof Error ? error.message : 'Ação não concluída.';
      this.emit();
    });
    await operation;
  }
  private schedule(delay = 8000) {
    if (this.timer && delay === 8000) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = undefined;
      void this.sync().catch(() => undefined);
    }, delay);
  }
  sync(): Promise<void> {
    if (this.syncing) return this.syncing;
    const operation = this.chain.then(() => this.performSync());
    this.chain = operation.catch(() => undefined);
    this.syncing = operation.finally(() => {
      this.syncing = undefined;
    });
    return this.syncing;
  }
  private async performSync() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }
    if (this.disposed || !this.writer) return;
    if (mock) {
      const rows = await this.pending();
      await gameDB.commands.bulkDelete(rows.map((r) => r.id));
      this.confirmed = structuredClone(this.state);
      await this.save();
      this.status = 'Salvo neste dispositivo';
      this.emit();
      return;
    }
    if (!navigator.onLine) {
      this.status = 'Sem conexão';
      this.emit();
      return;
    }
    this.status = 'Sincronizando';
    this.emit();
    try {
      const batch = (await this.pending()).slice(0, 100);
      const reply = await this.rpc('sync_commands', {
        p_device: this.deviceId,
        p_epoch: this.epoch,
        p_commands: batch.map(({ userId: _, ...envelope }) => {
          void _;
          return envelope;
        }),
      });
      if (reply.conflict) {
        const lost = reply.epoch !== this.epoch;
        await this.recover(
          reply.state,
          'Uma alteração administrativa ou outro dispositivo mudou a base. Seu progresso anterior foi preservado para exportação.',
        );
        if (lost) {
          this.writer = false;
          this.switched = true;
          this.status = 'Outro dispositivo ativo';
          this.notice = 'A fazenda foi aberta em outro dispositivo.';
          this.emit();
          return;
        }
      } else {
        await gameDB.transaction(
          'rw',
          gameDB.worlds,
          gameDB.commands,
          gameDB.backups,
          async () => {
            await gameDB.commands.bulkDelete([
              ...reply.accepted,
              ...(reply.rejected ?? []).map((r) => r.id),
            ]);
            const remaining = await this.pending();
            let state = reply.state;
            for (const command of remaining) {
              try {
                const rebased = {
                  ...command,
                  at: Math.max(command.at, state.lastClock),
                  sequence: state.sequence + 1,
                  revision: state.revision,
                };
                const next = apply(state, command.payload, rebased.at);
                if (
                  command.at !== rebased.at ||
                  command.sequence !== rebased.sequence ||
                  command.revision !== rebased.revision
                )
                  await gameDB.commands.put(rebased);
                state = next;
              } catch {
                await gameDB.backups.add({
                  userId: state.userId,
                  at: Date.now(),
                  data: command,
                  reason: 'Comando não reaplicável após sincronização',
                });
                await gameDB.commands.delete(command.id);
              }
            }
            this.state = state;
            this.confirmed = reply.state;
            await this.save();
          },
        );
        if (reply.rejected?.length)
          this.notice = `${reply.rejected.length} ação(ões) corrigida(s): ${reply.rejected[0]!.reason}`;
      }
      this.retry = 1000;
      this.status = 'Salvo na conta';
      if ((await this.pending()).length) this.schedule(1000);
    } catch (error) {
      this.status = 'Salvo neste dispositivo';
      this.notice =
        error instanceof Error ? error.message : 'Conexão indisponível';
      if (/jwt|token|authenticated/i.test(this.notice))
        this.status = 'Precisa entrar novamente';
      this.retry = Math.min(60000, this.retry * 2);
      this.schedule(this.retry + Math.random() * 1000);
    }
    this.emit();
  }
  private async recover(state: State, reason: string) {
    await gameDB.transaction(
      'rw',
      gameDB.worlds,
      gameDB.commands,
      gameDB.backups,
      async () => {
        await gameDB.backups.add({
          userId: this.state.userId,
          at: Date.now(),
          data: { state: this.state, commands: await this.pending() },
          reason,
        });
        await gameDB.commands
          .where('userId')
          .equals(this.state.userId)
          .delete();
        this.state = state;
        this.confirmed = state;
        this.epoch = state.deviceEpoch;
        await this.save();
      },
    );
    this.notice = reason;
  }
  async export() {
    return {
      state: this.state,
      confirmed: this.confirmed,
      pending: await this.pending(),
      recovery: await gameDB.backups
        .where('userId')
        .equals(this.state.userId)
        .toArray(),
    };
  }
  dispose() {
    if (!this.away) this.checkpoint();
    this.disposed = true;
    window.removeEventListener('pagehide', this.hide);
    window.removeEventListener('pageshow', this.onVisibility);
    if (this.autosave) clearInterval(this.autosave);
    if (this.background) clearInterval(this.background);
    this.unlock?.();
    if (this.lease) clearInterval(this.lease);
    if (this.timer) clearTimeout(this.timer);
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('online', this.online);
    window.removeEventListener('focus', this.online);
    this.listeners.clear();
  }
}
