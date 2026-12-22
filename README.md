# Perpetua

🌐 **English** · [Español](README.es.md)

A local file explorer to organize files like on your own computer (folders and subfolders) and get a **public URL per file**, ready to use in other projects, with no CORS problems.

Files are stored in one of two destinations; Perpetua only keeps the index (names, folders, URLs) in a local SQLite database.

| Destination | What it is | URL |
|---|---|---|
| **ar.io / Arweave** | Permanent, public storage. Signed with a Solana wallet in the browser. | `https://ar-io.dev/<id>` |
| **GitHub** | A public repository of yours. | jsDelivr (`cdn.jsdelivr.net/gh/...`) |

## Status

Local prototype. For now:
- ar.io works only against the **sandbox (Solana devnet)**: it spends no real money and does not reach real Arweave.
- Maximum **5 MB per file**.
- Deleting and renaming only change the index. **What is uploaded to Arweave cannot be deleted and is public.**
- No multi-user mode and no online service: it runs on your machine (`127.0.0.1`).

## Requirements

Node.js 22.12 or later and, for ar.io, a Solana browser wallet (Phantom, Solflare or any Wallet Standard compatible one).

## Usage

```bash
npm install
npx prisma migrate dev     # creates perpetua.db
npm run dev                # API on 127.0.0.1:8787, web on 127.0.0.1:5173
```

Local production: `npm run build && npm start` (everything on `http://127.0.0.1:8787`).

Tests: `npm test`.

## How to generate the GitHub token

Perpetua uploads to GitHub with a token that can only touch **one repository**.

1. Create a **public** repository (jsDelivr only serves public repos), for example `perpetua-files`, with at least one commit (you can tick "Add a README").
2. On GitHub: profile picture → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
3. Fill in:
   - **Token name:** `perpetua`.
   - **Expiration:** the shortest that works for you (for example 90 days).
   - **Repository access:** **Only select repositories** → choose just that repo.
   - **Permissions → Repository permissions → Contents:** **Read and write**. No other permission is needed.
4. **Generate token** and copy the value (it starts with `github_pat_`); GitHub will not show it again.
5. In Perpetua: gear icon (Settings) → user, repository, branch (`main`) and paste the token. It is saved only in `config.local.json` (permissions 600, outside git), never in the browser or in the database.

To revoke or rotate it: the same GitHub screen → **Delete**/**Regenerate**; then paste the new one in Settings (leaving the field empty keeps the current one).

## Security

- The server only listens on `127.0.0.1` and rejects requests whose `Host` or `Origin` is not local.
- The GitHub token is never returned by the API and is never stored in the database.
- Checked by the tests: creating/moving without cycles or duplicates, the 5 MB limit, that the token does not leak and that foreign hosts are rejected.

## Stack

Node + [Hono](https://hono.dev) · [Prisma](https://www.prisma.io) on SQLite (`better-sqlite3`) · Vite + React + [Mantine](https://mantine.dev) · [`@ardrive/turbo-sdk`](https://github.com/ardriveapp/turbo-sdk) · `@solana/wallet-adapter-react`.

## Structure

```
server/   API (Hono), data access, GitHub, CORS check
web/      interface (React + Mantine)
prisma/   schema and migrations
test/     tests (node:test)
```
