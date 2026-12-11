import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { FarmDatabase, type Snapshot } from '../../src/persistence/database';
import { createSave } from '../../src/core/game';
import type { Command } from '../../src/persistence/schemas';
const databases: FarmDatabase[] = [];
function setup() {
  const db = new FarmDatabase(`test-${crypto.randomUUID()}`);
  databases.push(db);
  return db;
}
function snapshot(userId = 'a'): Snapshot {
  return {
    userId,
    schemaVersion: 2,
    contentVersion: 1,
    revision: 0,
    adminRevision: 0,
    data: createSave(userId, 0),
  };
}
function command(userId = 'a'): Command {
  return {
    id: crypto.randomUUID(),
    userId,
    deviceId: crypto.randomUUID(),
    deviceEpoch: 0,
    sequence: 1,
    baseRevision: 0,
    adminRevision: 0,
    protocolVersion: 1,
    contentVersion: 1,
    type: 'enqueue',
    target: 'plot-0',
    args: {},
    dependencies: [],
    occurredAt: 0,
  };
}
afterEach(async () => {
  for (const db of databases.splice(0)) await db.delete();
});
describe('Persistência transacional', () => {
  it('grava estado e outbox juntos e confirma sem repetir', async () => {
    const db = setup();
    const c = command();
    await db.commitLocal(snapshot(), [c]);
    await db.commitLocal(snapshot(), [c]);
    expect(await db.outbox.count()).toBe(1);
    await db.acknowledge(snapshot(), [c.id]);
    expect(await db.outbox.count()).toBe(0);
    expect((await db.snapshots.get('a'))?.data.coins).toBe(150);
  });
  it('rejeita mistura de contas antes de gravar', async () => {
    const db = setup();
    await expect(db.commitLocal(snapshot(), [command('b')])).rejects.toThrow(
      'outra conta',
    );
    expect(await db.snapshots.count()).toBe(0);
    expect(await db.outbox.count()).toBe(0);
  });
  it('faz rollback se ID repetido tiver conteúdo diferente', async () => {
    const db = setup();
    const c = command();
    await db.commitLocal(snapshot(), [c]);
    const changed = snapshot();
    changed.data.coins = 1;
    await expect(
      db.commitLocal(changed, [{ ...c, target: 'plot-9' }]),
    ).rejects.toThrow('reutilizado');
    expect((await db.snapshots.get('a'))?.data.coins).toBe(150);
  });
  it('não confirma comandos de outra conta', async () => {
    const db = setup();
    const c = command('b');
    await db.commitLocal(snapshot('b'), [c]);
    await expect(db.acknowledge(snapshot(), [c.id])).rejects.toThrow(
      'outra conta',
    );
    expect(await db.outbox.count()).toBe(1);
  });
  it('não aceita saldos inválidos', async () => {
    const db = setup();
    const s = snapshot();
    s.data.coins = -1;
    await expect(db.commitLocal(s, [])).rejects.toThrow();
    expect(await db.snapshots.count()).toBe(0);
  });
});
