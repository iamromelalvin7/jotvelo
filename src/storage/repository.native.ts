import * as SQLite from 'expo-sqlite';

import { assemble, type Change, type Repository } from './diff';

/**
 * SQLite repository (iOS). Schema versioned with PRAGMA user_version; every save is one
 * transaction, so a failed write rolls back completely and the previous data stays intact.
 */
const SCHEMA_VERSION = 1;

async function migrate(db: SQLite.SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const version = row?.user_version ?? 0;
  if (version > SCHEMA_VERSION) throw new Error('This workspace was saved by a newer version of Jotvelo.');
  if (version === SCHEMA_VERSION) return;
  await db.withTransactionAsync(async () => {
    if (version < 1) {
      await db.execAsync(`
        CREATE TABLE records (
          kind TEXT NOT NULL,
          id TEXT NOT NULL,
          json TEXT NOT NULL,
          pos INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY (kind, id)
        );
        CREATE INDEX records_kind_pos ON records (kind, pos);
        CREATE TABLE meta (key TEXT PRIMARY KEY NOT NULL, json TEXT NOT NULL);
        CREATE TABLE snapshots (label TEXT PRIMARY KEY NOT NULL, json TEXT NOT NULL, created_at TEXT NOT NULL);
      `);
    }
    await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  });
}

export function createRepository(): Repository {
  let ready: Promise<SQLite.SQLiteDatabase> | null = null;
  const db = () => (ready ??= SQLite.openDatabaseAsync('jotvelo.db').then(async (d) => (await migrate(d), d)));

  return {
    async load() {
      const d = await db();
      const meta = await d.getAllAsync<{ key: string; json: string }>('SELECT key, json FROM meta');
      if (!meta.length) return null;
      const rows = await d.getAllAsync<{ kind: string; json: string }>('SELECT kind, json FROM records ORDER BY kind, pos');
      return assemble(rows, meta);
    },
    async apply(changes: Change[]) {
      if (!changes.length) return;
      const d = await db();
      await d.withTransactionAsync(async () => {
        for (const c of changes) {
          if (c.type === 'put') {
            await d.runAsync('INSERT OR REPLACE INTO records (kind, id, json, pos) VALUES (?, ?, ?, ?)', c.kind, c.id, c.json, c.pos);
          } else if (c.type === 'delete') {
            await d.runAsync('DELETE FROM records WHERE kind = ? AND id = ?', c.kind, c.id);
          } else if (c.json === null) {
            await d.runAsync('DELETE FROM meta WHERE key = ?', c.key);
          } else {
            await d.runAsync('INSERT OR REPLACE INTO meta (key, json) VALUES (?, ?)', c.key, c.json);
          }
        }
      });
    },
    async snapshot(label: string, json: string) {
      const d = await db();
      await d.runAsync('INSERT OR REPLACE INTO snapshots (label, json, created_at) VALUES (?, ?, ?)', label, json, new Date().toISOString());
    },
  };
}
