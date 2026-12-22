import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';

const dir = mkdtempSync(join(tmpdir(), 'perpetua-'));
process.env.DATABASE_URL = `file:${join(dir, 't.db')}`;
process.env.PERPETUA_CONFIG = join(dir, 'config.json');
const db = new Database(join(dir, 't.db'));
for (const m of readdirSync('prisma/migrations').filter((m) => existsSync(`prisma/migrations/${m}/migration.sql`)))
  db.exec(readFileSync(`prisma/migrations/${m}/migration.sql`, 'utf8'));
db.close();

const { app } = await import('../server/index.ts');
const { verificarCors } = await import('../server/cors.ts');
const { urlPublica, nombreValido } = await import('../server/github.ts');

const llamar = (ruta: string, metodo = 'GET', cuerpo?: unknown, host = 'localhost:8787') =>
  app.request(`http://${host}${ruta}`, {
    method: metodo,
    headers: { host, 'content-type': 'application/json' },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });

test('crea, renombra, mueve y borra; sin duplicados ni ciclos', async () => {
  const a = await (await llamar('/api/carpeta', 'POST', { nombre: 'A' })).json();
  const b = await (await llamar('/api/carpeta', 'POST', { nombre: 'B', padreId: a.id })).json();
  assert.equal((await llamar('/api/carpeta', 'POST', { nombre: 'A' })).status, 400);
  assert.equal((await llamar(`/api/nodo/${a.id}`, 'PATCH', { padreId: b.id })).status, 400); // ciclo
  assert.equal((await llamar(`/api/nodo/${b.id}`, 'PATCH', { nombre: 'C' })).status, 200);
  assert.equal((await llamar('/api/carpeta', 'POST', { nombre: '../x' })).status, 400);
  assert.equal((await llamar(`/api/nodo/${a.id}`, 'DELETE')).status, 200);
  assert.equal((await (await llamar('/api/arbol')).json()).length, 0); // cascada
});

test('registra ar.io, respeta 5 MB y suma el resumen', async () => {
  const base = { nombre: 'x.png', url: 'https://ar-io.dev/abc', mime: 'image/png', sha256: 'h', costoWinc: '10' };
  assert.equal((await llamar('/api/archivo/ario', 'POST', { ...base, bytes: 5 * 1024 * 1024 + 1 })).status, 400);
  assert.equal((await llamar('/api/archivo/ario', 'POST', { ...base, bytes: 100 })).status, 200);
  const r = await (await llamar('/api/resumen')).json();
  assert.deepEqual([r.bytesAr, r.wincAcumulado], [100, '10']);
});

test('rechaza hosts y orígenes no locales', async () => {
  assert.equal((await llamar('/api/arbol', 'GET', undefined, 'evil.com')).status, 403);
});

test('el token de GitHub nunca se devuelve', async () => {
  await llamar('/api/config/github', 'PUT', { token: 'SECRETO', owner: 'o', repo: 'r' });
  const t = await (await llamar('/api/config/github')).text();
  assert.ok(!t.includes('SECRETO') && t.includes('"repo":"r"'));
});

test('URL de jsDelivr y validación de nombres', () => {
  assert.equal(urlPublica({ owner: 'o', repo: 'r', branch: 'main' }, 'a b/c.svg'), 'https://cdn.jsdelivr.net/gh/o/r@main/a%20b/c.svg');
  assert.ok(!nombreValido('..') && !nombreValido('a/b'));
});

test('verificarCors detecta ACAO', async () => {
  const s = createServer((q, r) => {
    if (q.url === '/ok') r.setHeader('access-control-allow-origin', '*');
    r.end('x');
  }).listen(0);
  const { port } = s.address() as { port: number };
  assert.equal((await verificarCors(`http://127.0.0.1:${port}/ok`)).ok, true);
  assert.equal((await verificarCors(`http://127.0.0.1:${port}/no`)).ok, false);
  s.close();
});
