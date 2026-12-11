import Dexie, { type Table } from 'dexie';
import type { Save } from '../core/types';
import { commandSchema, saveSchema, type Command } from './schemas';

export type Snapshot = {
  userId: string;
  schemaVersion: 2;
  contentVersion: number;
  revision: number;
  adminRevision: number;
  data: Save;
};
type Recovery = {
  id?: number;
  userId: string;
  createdAt: number;
  reason: string;
  data: unknown;
};
export class FarmDatabase extends Dexie {
  snapshots!: Table<Snapshot, string>;
  outbox!: Table<Command, string>;
  recovery!: Table<Recovery, number>;
  session!: Table<{ key: string; userId: string }, string>;
  constructor(name = 'devs-farm-v2') {
    super(name);
    this.version(1).stores({
      snapshots: 'userId',
      outbox: 'id,[userId+sequence],userId',
      recovery: '++id,userId',
      session: 'key',
    });
  }
  async commitLocal(snapshot: Snapshot, commands: Command[]) {
    saveSchema.parse(snapshot.data);
    if (snapshot.userId !== snapshot.data.userId)
      throw new Error('Conta divergente no snapshot.');
    const validated = commands.map((command) => commandSchema.parse(command));
    if (validated.some((command) => command.userId !== snapshot.userId))
      throw new Error('Comando de outra conta.');
    await this.transaction('rw', this.snapshots, this.outbox, async () => {
      for (const command of validated) {
        const existing = await this.outbox.get(command.id);
        if (existing && JSON.stringify(existing) !== JSON.stringify(command))
          throw new Error('ID de comando reutilizado.');
        await this.outbox.put(command);
      }
      await this.snapshots.put(snapshot);
    });
  }
  async acknowledge(snapshot: Snapshot, ids: string[]) {
    saveSchema.parse(snapshot.data);
    if (snapshot.userId !== snapshot.data.userId)
      throw new Error('Conta divergente.');
    await this.transaction('rw', this.snapshots, this.outbox, async () => {
      for (const id of ids) {
        const command = await this.outbox.get(id);
        if (command && command.userId !== snapshot.userId)
          throw new Error('Resposta de outra conta.');
      }
      await this.outbox.bulkDelete(ids);
      await this.snapshots.put(snapshot);
    });
  }
}
export const database = new FarmDatabase();
