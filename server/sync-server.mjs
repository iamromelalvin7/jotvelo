#!/usr/bin/env node
/**
 * Jotvelo reference sync server. Dependency-free Node (18+).
 *
 *   node server/sync-server.mjs [--port 8787] [--data ./sync-data.json]
 *
 * Protocol (JSON over HTTP, bearer tokens):
 *   POST /v1/spaces                      -> { spaceId, token }            create a space; token has role "owner"
 *   POST /v1/spaces/:id/invites {role}   -> { token }                     owner only; role "editor" | "viewer"
 *   GET  /v1/spaces/:id/changes?since=N  -> { changes, cursor, role }     any member
 *   POST /v1/spaces/:id/changes {changes}-> { applied, rejected, cursor } owner or editor
 *
 * A change is { key, json, clock, device }; json === null is a delete (tombstone).
 * Conflicts resolve per record, last writer wins: higher clock, then higher device id.
 * The server stores exactly what clients send. Locked entries stay ciphertext; ordinary
 * records are readable by whoever runs the server, so run it yourself and behind HTTPS.
 */
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const PORT = Number(arg('--port', process.env.PORT || 8787));
const DATA = arg('--data', process.env.SYNC_DATA || '');
const MAX_BODY = 25 * 1024 * 1024;
const MAX_BATCH = 2000;

/** @type {{ spaces: Record<string, { tokens: Record<string, string>, seq: number, records: Record<string, { key: string, json: string|null, clock: number, device: string, rev: number }> }> }} */
let db = { spaces: {} };
if (DATA && existsSync(DATA)) db = JSON.parse(readFileSync(DATA, 'utf8'));
let saveTimer;
const save = () => {
  if (!DATA) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    writeFileSync(DATA + '.tmp', JSON.stringify(db));
    renameSync(DATA + '.tmp', DATA); // atomic replace
  }, 50);
};

const id = (n = 18) => randomBytes(n).toString('base64url');
const wins = (a, b) => a.clock > b.clock || (a.clock === b.clock && a.device > b.device);

function roleOf(space, header) {
  const token = /^Bearer (.+)$/.exec(header || '')?.[1];
  if (!token) return null;
  for (const [t, role] of Object.entries(space.tokens)) {
    const x = Buffer.from(t);
    const y = Buffer.from(token);
    if (x.length === y.length && timingSafeEqual(x, y)) return role;
  }
  return null;
}

function validChange(c) {
  return c && typeof c.key === 'string' && c.key.length < 300 && (c.json === null || (typeof c.json === 'string' && c.json.length < 5_000_000)) && Number.isFinite(c.clock) && typeof c.device === 'string' && c.device.length < 100;
}

export function handle(method, path, query, auth, body) {
  if (method === 'POST' && path === '/v1/spaces') {
    const spaceId = id(12);
    const token = id();
    db.spaces[spaceId] = { tokens: { [token]: 'owner' }, seq: 0, records: {} };
    save();
    return [201, { spaceId, token }];
  }
  const m = /^\/v1\/spaces\/([\w-]+)\/(changes|invites)$/.exec(path);
  if (!m) return [404, { error: 'Not found' }];
  const space = db.spaces[m[1]];
  if (!space) return [404, { error: 'Unknown space' }];
  const role = roleOf(space, auth);
  if (!role) return [401, { error: 'Invalid token' }];

  if (m[2] === 'invites') {
    if (method !== 'POST') return [405, { error: 'Method not allowed' }];
    if (role !== 'owner') return [403, { error: 'Only the owner can invite' }];
    const r = body?.role;
    if (r !== 'editor' && r !== 'viewer') return [400, { error: 'role must be editor or viewer' }];
    const token = id();
    space.tokens[token] = r;
    save();
    return [201, { token, role: r }];
  }

  if (method === 'GET') {
    const since = Math.max(0, Number(query.get('since')) || 0);
    const changes = Object.values(space.records)
      .filter((r) => r.rev > since)
      .sort((a, b) => a.rev - b.rev)
      .map(({ key, json, clock, device }) => ({ key, json, clock, device }));
    return [200, { changes, cursor: space.seq, role }];
  }
  if (method === 'POST') {
    if (role === 'viewer') return [403, { error: 'This device has read-only access' }];
    const changes = body?.changes;
    if (!Array.isArray(changes) || changes.length > MAX_BATCH || !changes.every(validChange)) return [400, { error: 'Invalid changes' }];
    const applied = [];
    const rejected = [];
    for (const c of changes) {
      const cur = space.records[c.key];
      if (!cur || wins(c, cur)) {
        space.records[c.key] = { key: c.key, json: c.json, clock: c.clock, device: c.device, rev: ++space.seq };
        applied.push(c.key);
      } else rejected.push({ key: cur.key, json: cur.json, clock: cur.clock, device: cur.device }); // the newer version wins
    }
    save();
    return [200, { applied, rejected, cursor: space.seq }];
  }
  return [405, { error: 'Method not allowed' }];
}

const server = createServer((req, res) => {
  const headers = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'authorization, content-type',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'content-type': 'application/json',
  };
  if (req.method === 'OPTIONS') return res.writeHead(204, headers).end();
  const url = new URL(req.url || '/', 'http://localhost');
  if (url.pathname === '/health') return res.writeHead(200, headers).end('{"ok":true}');
  let size = 0;
  const chunks = [];
  req.on('data', (c) => {
    size += c.length;
    if (size > MAX_BODY) req.destroy();
    else chunks.push(c);
  });
  req.on('end', () => {
    let body = null;
    try {
      body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : null;
    } catch {
      return res.writeHead(400, headers).end('{"error":"Invalid JSON"}');
    }
    const [status, out] = handle(req.method, url.pathname, url.searchParams, req.headers.authorization, body);
    res.writeHead(status, headers).end(JSON.stringify(out));
  });
});

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  server.listen(PORT, () => console.log(`Jotvelo sync server on http://localhost:${PORT}${DATA ? ` (data: ${DATA})` : ' (in memory)'}`));
}
