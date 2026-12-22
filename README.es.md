# Perpetua

🌐 [English](README.md) · **Español**

Explorador de archivos local para organizar archivos como en un explorador de tu equipo (carpetas y subcarpetas) y obtener una **URL pública por archivo** lista para usar en otros desarrollos, sin problemas de CORS.

Los archivos se guardan en uno de dos destinos; Perpetua solo guarda el índice (nombres, carpetas, URLs) en una base SQLite local.

| Destino | Qué es | URL |
|---|---|---|
| **ar.io / Arweave** | Almacenamiento permanente y público. Se firma con una billetera Solana en el navegador. | `https://ar-io.dev/<id>` |
| **GitHub** | Un repositorio público tuyo. | jsDelivr (`cdn.jsdelivr.net/gh/...`) |

## Estado

Prototipo local. Por ahora:
- ar.io funciona solo contra el **sandbox (Solana devnet)**: no gasta dinero real ni llega a Arweave real.
- Máximo **5 MB por archivo**.
- Borrar y renombrar solo cambian el índice. **Lo subido a Arweave no se puede borrar y es público.**
- No hay multiusuario ni servicio en línea: se ejecuta en tu máquina (`127.0.0.1`).

## Requisitos

Node.js 22.12 o superior y, para ar.io, una billetera Solana en el navegador (Phantom, Solflare u otra compatible con Wallet Standard).

## Uso

```bash
npm install
npx prisma migrate dev     # crea perpetua.db
npm run dev                # API en 127.0.0.1:8787, web en 127.0.0.1:5173
```

Producción local: `npm run build && npm start` (todo en `http://127.0.0.1:8787`).

Pruebas: `npm test`.

## Cómo generar el token de GitHub

Perpetua sube a GitHub con un token que solo puede tocar **un repositorio**.

1. Crea un repositorio **público** (jsDelivr solo sirve repos públicos), por ejemplo `perpetua-archivos`, con al menos un commit (puedes marcar "Add a README").
2. En GitHub: foto de perfil → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
3. Rellena:
   - **Token name:** `perpetua`.
   - **Expiration:** la más corta que te sirva (p. ej. 90 días).
   - **Repository access:** **Only select repositories** → elige solo ese repo.
   - **Permissions → Repository permissions → Contents:** **Read and write**. No hace falta ningún otro permiso.
4. **Generate token** y copia el valor (empieza por `github_pat_`); GitHub no lo vuelve a mostrar.
5. En Perpetua: engranaje (Ajustes) → usuario, repositorio, rama (`main`) y pega el token. Se guarda solo en `config.local.json` (permisos 600, fuera de git), nunca en el navegador ni en la base de datos.

Para revocarlo o rotarlo: la misma pantalla de GitHub → **Delete**/**Regenerate**; luego pega el nuevo en Ajustes (dejar el campo vacío conserva el actual).

## Seguridad

- El servidor solo escucha en `127.0.0.1` y rechaza peticiones cuyo `Host` u `Origin` no sean locales.
- El token de GitHub nunca se devuelve por la API ni se guarda en la base de datos.
- Verificado en las pruebas: crear/mover sin ciclos ni duplicados, límite de 5 MB, que el token no se filtre y que se rechacen hosts ajenos.

## Pila

Node + [Hono](https://hono.dev) · [Prisma](https://www.prisma.io) sobre SQLite (`better-sqlite3`) · Vite + React + [Mantine](https://mantine.dev) · [`@ardrive/turbo-sdk`](https://github.com/ardriveapp/turbo-sdk) · `@solana/wallet-adapter-react`.

## Estructura

```
server/   API (Hono), acceso a datos, GitHub, verificación CORS
web/      interfaz (React + Mantine)
prisma/   esquema y migraciones
test/     pruebas (node:test)
```
