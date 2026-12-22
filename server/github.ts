import { readFileSync, writeFileSync, existsSync } from 'node:fs';

// El token vive solo en este archivo local (permisos 600). Nunca va a la BD ni al navegador.
export const RUTA_CONFIG = process.env.PERPETUA_CONFIG ?? 'config.local.json';

export interface ConfigGithub {
  token: string;
  owner: string;
  repo: string;
  branch: string;
}

export function leerConfigGithub(): ConfigGithub | null {
  return existsSync(RUTA_CONFIG) ? (JSON.parse(readFileSync(RUTA_CONFIG, 'utf8')) as ConfigGithub) : null;
}

export function guardarConfigGithub(c: ConfigGithub): void {
  writeFileSync(RUTA_CONFIG, JSON.stringify(c, null, 2), { mode: 0o600 });
}

const SEGURO = /^[\w.\- ()]+$/;
export function nombreValido(n: string): boolean {
  return n.length > 0 && n.length <= 120 && n !== '.' && n !== '..' && SEGURO.test(n);
}

export function urlPublica(c: Pick<ConfigGithub, 'owner' | 'repo' | 'branch'>, ruta: string): string {
  // jsDelivr sirve el tipo MIME correcto (raw.githubusercontent sirve SVG como text/plain); solo repos públicos.
  return `https://cdn.jsdelivr.net/gh/${c.owner}/${c.repo}@${c.branch}/${ruta.split('/').map(encodeURIComponent).join('/')}`;
}

export async function subirAGithub(c: ConfigGithub, ruta: string, datos: Uint8Array): Promise<void> {
  const url = `https://api.github.com/repos/${c.owner}/${c.repo}/contents/${ruta.split('/').map(encodeURIComponent).join('/')}`;
  const r = await fetch(url, {
    method: 'PUT',
    headers: {
      authorization: `Bearer ${c.token}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ message: `perpetua: ${ruta}`, content: Buffer.from(datos).toString('base64'), branch: c.branch }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!r.ok) {
    // No se devuelve el cuerpo completo: no debe filtrar nada sensible.
    const msg = ((await r.json().catch(() => ({}))) as { message?: string }).message ?? '';
    throw new Error(`GitHub ${r.status}: ${msg}`);
  }
}
