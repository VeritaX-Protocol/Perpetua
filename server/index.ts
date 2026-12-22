import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { exigirCarpeta, exigirLibre, mover, MAX_BYTES, resumen, rutaDe } from './arbol.ts';
import { verificarCors } from './cors.ts';
import { prisma } from './db.ts';
import { guardarConfigGithub, leerConfigGithub, subirAGithub, urlPublica } from './github.ts';

const PUERTO = Number(process.env.PORT ?? 8787);
const LOCAL = /^(localhost|127\.0\.0\.1)(:\d+)?$/;

export const app = new Hono();

// Solo se acepta tráfico local: evita que una web ajena use esta API desde el navegador (DNS rebinding / CSRF).
app.use('/api/*', async (c, next) => {
  const host = c.req.header('host') ?? '';
  const origen = c.req.header('origin');
  if (!LOCAL.test(host) || (origen && !LOCAL.test(new URL(origen).host))) return c.json({ error: 'prohibido' }, 403);
  await next();
});

app.onError((e, c) => c.json({ error: e instanceof Error ? e.message : String(e) }, 400));

const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));
const cadena = (v: unknown) => (typeof v === 'string' ? v : '');

app.get('/api/arbol', async (c) => c.json(await prisma.nodo.findMany({ orderBy: [{ tipo: 'asc' }, { nombre: 'asc' }] })));
app.get('/api/resumen', async (c) => c.json(await resumen()));

app.post('/api/carpeta', async (c) => {
  const b = (await c.req.json()) as Record<string, any>;
  const padreId = num(b.padreId);
  await exigirCarpeta(padreId);
  await exigirLibre(padreId, cadena(b.nombre));
  return c.json(await prisma.nodo.create({ data: { tipo: 'carpeta', nombre: cadena(b.nombre), padreId } }));
});

app.patch('/api/nodo/:id', async (c) => {
  const b = (await c.req.json()) as Record<string, any>;
  await mover(Number(c.req.param('id')), b.nombre, 'padreId' in b ? num(b.padreId) : undefined);
  return c.json({ ok: true });
});

// Borra solo el índice: lo subido a Arweave sigue existiendo (y es público).
app.delete('/api/nodo/:id', async (c) => {
  await prisma.nodo.delete({ where: { id: Number(c.req.param('id')) } });
  return c.json({ ok: true });
});

app.post('/api/nodo/:id/verificar', async (c) => {
  const n = await prisma.nodo.findUniqueOrThrow({ where: { id: Number(c.req.param('id')) } });
  if (!n.url) throw new Error('Sin URL');
  const r = await verificarCors(n.url);
  await prisma.nodo.update({ where: { id: n.id }, data: { corsOk: r.ok } });
  return c.json(r);
});

// ar.io: el navegador firma y sube con la billetera; aquí solo se registra el resultado.
app.post('/api/archivo/ario', async (c) => {
  const b = (await c.req.json()) as Record<string, any>;
  const padreId = num(b.padreId);
  const bytes = Number(b.bytes);
  if (!(bytes > 0 && bytes <= MAX_BYTES)) throw new Error('Máximo 5 MB');
  const url = cadena(b.url);
  if (!URL.canParse(url) || new URL(url).protocol !== 'https:') throw new Error('URL no válida');
  await exigirCarpeta(padreId);
  await exigirLibre(padreId, cadena(b.nombre));
  const n = await prisma.nodo.create({
    data: { tipo: 'archivo', nombre: cadena(b.nombre), padreId, destino: 'ario', url, bytes, mime: cadena(b.mime), sha256: cadena(b.sha256), costoWinc: cadena(b.costoWinc) || '0' },
  });
  return c.json(n);
});

app.post('/api/archivo/github', async (c) => {
  const form = await c.req.parseBody();
  const f = form.file;
  if (!(f instanceof File)) throw new Error('Falta el archivo');
  if (f.size > MAX_BYTES) throw new Error('Máximo 5 MB');
  const padreId = num(form.padreId);
  await exigirCarpeta(padreId);
  await exigirLibre(padreId, f.name);
  const cfg = leerConfigGithub();
  if (!cfg) throw new Error('Configura GitHub primero (Ajustes)');
  const datos = new Uint8Array(await f.arrayBuffer());
  const ruta = [...(await rutaDe(padreId)), f.name].join('/');
  await subirAGithub(cfg, ruta, datos);
  const n = await prisma.nodo.create({
    data: { tipo: 'archivo', nombre: f.name, padreId, destino: 'github', url: urlPublica(cfg, ruta), bytes: f.size, mime: f.type, sha256: createHash('sha256').update(datos).digest('hex') },
  });
  return c.json(n);
});

// El token solo entra; nunca se devuelve.
app.get('/api/config/github', (c) => {
  const g = leerConfigGithub();
  return c.json(g ? { configurado: true, owner: g.owner, repo: g.repo, branch: g.branch } : { configurado: false });
});
app.put('/api/config/github', async (c) => {
  const b = (await c.req.json()) as Record<string, any>;
  const previo = leerConfigGithub();
  const token = cadena(b.token) || previo?.token;
  if (!token || !cadena(b.owner) || !cadena(b.repo)) throw new Error('Faltan token, usuario o repo');
  guardarConfigGithub({ token, owner: cadena(b.owner), repo: cadena(b.repo), branch: cadena(b.branch) || 'main' });
  return c.json({ ok: true });
});

app.use('/*', serveStatic({ root: './dist' }));

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  serve({ fetch: app.fetch, port: PUERTO, hostname: '127.0.0.1' }, () => console.log(`Perpetua en http://127.0.0.1:${PUERTO}`));
}
