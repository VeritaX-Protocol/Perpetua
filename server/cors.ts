// Comprueba que una URL pública se pueda invocar desde otro origen (CORS) y con el tipo correcto.
export interface ResultadoCors {
  ok: boolean;
  status: number;
  allowOrigin: string | null;
  contentType: string | null;
}

export async function verificarCors(url: string, origen = 'http://localhost:3000'): Promise<ResultadoCors> {
  const r = await fetch(url, { headers: { Origin: origen }, signal: AbortSignal.timeout(20_000) });
  await r.body?.cancel();
  const allowOrigin = r.headers.get('access-control-allow-origin');
  const ok = r.ok && (allowOrigin === '*' || allowOrigin === origen);
  return { ok, status: r.status, allowOrigin, contentType: r.headers.get('content-type') };
}
