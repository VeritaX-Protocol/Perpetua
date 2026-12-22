export interface Nodo {
  id: number;
  padreId: number | null;
  tipo: 'carpeta' | 'archivo';
  nombre: string;
  destino: 'ario' | 'github' | null;
  url: string | null;
  bytes: number;
  corsOk: boolean | null;
}
export interface Resumen { archivos: number; bytesAr: number; bytesGithub: number; wincAcumulado: string }

async function llamar<T>(ruta: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`/api${ruta}`, init);
  const cuerpo = await r.json();
  if (!r.ok) throw new Error(cuerpo.error ?? `HTTP ${r.status}`);
  return cuerpo as T;
}
const json = (metodo: string, cuerpo: unknown): RequestInit => ({ method: metodo, headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });

export const api = {
  arbol: () => llamar<Nodo[]>('/arbol'),
  resumen: () => llamar<Resumen>('/resumen'),
  carpeta: (nombre: string, padreId: number | null) => llamar<Nodo>('/carpeta', json('POST', { nombre, padreId })),
  editar: (id: number, cambios: { nombre?: string; padreId?: number | null }) => llamar('/nodo/' + id, json('PATCH', cambios)),
  borrar: (id: number) => llamar('/nodo/' + id, { method: 'DELETE' }),
  verificar: (id: number) => llamar<{ ok: boolean; contentType: string | null }>(`/nodo/${id}/verificar`, { method: 'POST' }),
  registrarAr: (d: Record<string, unknown>) => llamar<Nodo>('/archivo/ario', json('POST', d)),
  subirGithub: (f: File, padreId: number | null) => {
    const fd = new FormData();
    fd.set('file', f);
    fd.set('padreId', padreId === null ? '' : String(padreId));
    return llamar<Nodo>('/archivo/github', { method: 'POST', body: fd });
  },
  githubConfig: () => llamar<{ configurado: boolean; owner?: string; repo?: string; branch?: string }>('/config/github'),
  guardarGithub: (d: Record<string, string>) => llamar('/config/github', json('PUT', d)),
};
