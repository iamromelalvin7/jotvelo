// Run with: node --test server/
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { test } from 'node:test';

async function start() {
  const port = 18000 + Math.floor(Math.random() * 1000);
  const p = spawn(process.execPath, ['server/sync-server.mjs', '--port', String(port)], { stdio: ['ignore', 'pipe', 'inherit'] });
  await once(p.stdout, 'data');
  const url = `http://localhost:${port}`;
  const call = async (path, token, body, method = body ? 'POST' : 'GET') => {
    const r = await fetch(url + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json() };
  };
  return { call, stop: () => p.kill() };
}

test('spaces, roles, last-writer-wins and cursors over HTTP', async () => {
  const s = await start();
  try {
    const { body: space } = await s.call('/v1/spaces', null, {});
    const base = `/v1/spaces/${space.spaceId}`;
    assert.equal((await s.call(`${base}/changes?since=0`, 'wrong')).status, 401);

    const { body: editor } = await s.call(`${base}/invites`, space.token, { role: 'editor' });
    const { body: viewer } = await s.call(`${base}/invites`, space.token, { role: 'viewer' });
    assert.equal((await s.call(`${base}/invites`, editor.token, { role: 'editor' })).status, 403, 'only owners invite');

    const put = (token, key, json, clock, device) => s.call(`${base}/changes`, token, { changes: [{ key, json, clock, device }] });
    assert.deepEqual((await put(space.token, 'notes:1', '{"t":"a"}', 10, 'A')).body.applied, ['notes:1']);
    const older = await put(editor.token, 'notes:1', '{"t":"b"}', 5, 'B');
    assert.deepEqual(older.body.applied, []);
    assert.equal(older.body.rejected[0].json, '{"t":"a"}', 'older write loses and the winner is returned');
    assert.deepEqual((await put(editor.token, 'notes:1', '{"t":"c"}', 20, 'B')).body.applied, ['notes:1']);
    assert.equal((await put(viewer.token, 'notes:1', '{"t":"v"}', 99, 'V')).status, 403, 'viewers cannot write');

    const all = await s.call(`${base}/changes?since=0`, viewer.token);
    assert.equal(all.body.role, 'viewer');
    assert.deepEqual(
      all.body.changes.map((c) => c.json),
      ['{"t":"c"}'],
    );
    const none = await s.call(`${base}/changes?since=${all.body.cursor}`, viewer.token);
    assert.deepEqual(none.body.changes, []);

    await put(space.token, 'notes:1', null, 30, 'A'); // delete = tombstone
    const after = await s.call(`${base}/changes?since=${all.body.cursor}`, editor.token);
    assert.deepEqual(
      after.body.changes.map((c) => [c.key, c.json]),
      [['notes:1', null]],
    );
    assert.equal((await s.call(`${base}/changes`, space.token, { changes: [{ key: 1 }] })).status, 400);
  } finally {
    s.stop();
  }
});
