import { prisma } from './db.ts';
import { nombreValido } from './github.ts';

export const MAX_BYTES = 5 * 1024 * 1024;

export async function rutaDe(padreId: number | null): Promise<string[]> {
  const partes: string[] = [];
  let id = padreId;
  while (id !== null) {
    const n = await prisma.nodo.findUniqueOrThrow({ where: { id } });
    partes.unshift(n.nombre);
    id = n.padreId;
  }
  return partes;
}

// SQLite no aplica el unique con padre nulo (raíz), así que se valida aquí.
export async function exigirLibre(padreId: number | null, nombre: string, ignorarId?: number): Promise<void> {
  if (!nombreValido(nombre)) throw new Error('Nombre no válido (letras, números, espacios, . - _ ( ))');
  const otro = await prisma.nodo.findFirst({ where: { padreId, nombre, NOT: ignorarId ? { id: ignorarId } : undefined } });
  if (otro) throw new Error('Ya existe un elemento con ese nombre aquí');
}

export async function exigirCarpeta(id: number | null): Promise<void> {
  if (id === null) return;
  const n = await prisma.nodo.findUnique({ where: { id } });
  if (n?.tipo !== 'carpeta') throw new Error('La carpeta destino no existe');
}

async function esDescendiente(id: number, candidato: number | null): Promise<boolean> {
  for (let c = candidato; c !== null; ) {
    if (c === id) return true;
    c = (await prisma.nodo.findUniqueOrThrow({ where: { id: c } })).padreId;
  }
  return false;
}

export async function mover(id: number, nombre?: string, padreId?: number | null): Promise<void> {
  const n = await prisma.nodo.findUniqueOrThrow({ where: { id } });
  const nuevoPadre = padreId === undefined ? n.padreId : padreId;
  await exigirCarpeta(nuevoPadre);
  if (await esDescendiente(id, nuevoPadre)) throw new Error('No se puede mover una carpeta dentro de sí misma');
  const nuevoNombre = nombre ?? n.nombre;
  await exigirLibre(nuevoPadre, nuevoNombre, id);
  await prisma.nodo.update({ where: { id }, data: { nombre: nuevoNombre, padreId: nuevoPadre } });
}

export async function resumen() {
  const a = await prisma.nodo.findMany({ where: { tipo: 'archivo' }, select: { destino: true, bytes: true, costoWinc: true } });
  const por = (d: string) => a.filter((x) => x.destino === d).reduce((s, x) => s + x.bytes, 0);
  return {
    archivos: a.length,
    bytesAr: por('ario'),
    bytesGithub: por('github'),
    wincAcumulado: a.reduce((s, x) => s + BigInt(x.costoWinc ?? '0'), 0n).toString(),
  };
}
