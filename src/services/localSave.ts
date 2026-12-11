import { openDB } from 'idb';
import type { Save } from '../core/types';
import { database } from '../persistence/database';
import { saveSchema } from '../persistence/schemas';

// Leitura apenas: ponte de migração para o armazenamento anterior.
async function legacy() {
  const databases = await indexedDB.databases();
  if (!databases.some((entry) => entry.name === 'devs-farm')) return undefined;
  return openDB('devs-farm');
}
let writes = Promise.resolve();
export async function loadSave(userId: string): Promise<Save | undefined> {
  const current = await database.snapshots.get(userId);
  if (current) return saveSchema.parse(current.data);
  const previous = await legacy();
  const raw: unknown = await previous?.get('saves', userId);
  previous?.close();
  if (!raw) return undefined;
  const validated = saveSchema.safeParse(raw);
  await database.recovery.add({
    userId,
    createdAt: Date.now(),
    reason: 'Cópia anterior à migração Dexie',
    data: raw,
  });
  if (!validated.success || validated.data.userId !== userId)
    throw new Error(
      'Save anterior preservado para recuperação; migração não aplicada.',
    );
  await persist(validated.data);
  return validated.data;
}
export function persist(save: Save): Promise<void> {
  const snapshot = saveSchema.parse(structuredClone(save));
  writes = writes
    .catch(() => undefined)
    .then(async () => {
      const current = await database.snapshots.get(snapshot.userId);
      await database.commitLocal(
        {
          userId: snapshot.userId,
          schemaVersion: 2,
          contentVersion: 1,
          revision: current?.revision ?? 0,
          adminRevision: current?.adminRevision ?? 0,
          data: snapshot,
        },
        [],
      );
    });
  return writes;
}
export async function rememberUser(userId?: string) {
  if (userId) await database.session.put({ key: 'active', userId });
  else await database.session.put({ key: 'active', userId: '' });
}
export async function cachedUser(): Promise<string | undefined> {
  const current = await database.session.get('active');
  if (current) return current.userId || undefined;
  const previous = await legacy();
  const id: unknown = await previous?.get('session', 'active');
  previous?.close();
  if (typeof id === 'string') {
    await rememberUser(id);
    return id;
  }
}
export async function deleteLocal(userId: string) {
  await database.transaction(
    'rw',
    database.snapshots,
    database.outbox,
    database.recovery,
    async () => {
      await database.snapshots.delete(userId);
      await database.outbox.where('userId').equals(userId).delete();
      await database.recovery.where('userId').equals(userId).delete();
    },
  );
  const previous = await legacy();
  await previous?.delete('saves', userId);
  previous?.close();
}
