# GETTING STARTED

**Applies to:** v0.1 (Node.js backend + web client in `apps/backend`). Commands below were run on the build machine unless marked "not run".

## 1. Prerequisites

| Tool | Version | Check |
|---|---|---|
| Node.js | 24.x (minimum 22.5 for `node:sqlite`) | `node --version` |
| npm | comes with Node | `npm --version` |
| Git | any | `git --version` |

No database server, no Docker, no Flutter needed for v0.1. There are no npm packages to install.

Install Node.js:

- Windows: download the LTS installer from nodejs.org, or `winget install OpenJS.NodeJS.LTS` in PowerShell.
- macOS: `brew install node`
- Linux: use your distro packages or nvm.

Verified versions on the build machine: Node v24.22.1, npm 11.19.1.

## 2. Get the code

```bash
git clone https://github.com/buatkrek/UMKM-OS.git
cd UMKM-OS
git switch development/umkm-os-build
```

Windows local folder used by the owner: `E:\UMKM-OS`. In PowerShell: `cd E:\UMKM-OS`. Check the folder first; do not delete or reclone over existing work.

## 3. Configure

Optional. Defaults work for local use:

```bash
# Linux/macOS
cp .env.example .env
```

The server reads `PORT`, `HOST`, `DB_PATH`, `PUBLIC_DIR` from the environment (it does not load `.env` by itself; export the values or set them in your shell).

PowerShell example:

```powershell
$env:PORT = "3000"
```

## 4. Initialize the database

From `apps/backend`:

```bash
npm run migrate
```

This creates `apps/backend/data/umkm-os.db` and applies migration v1.

Sample data (optional, development only; refuses to run if users exist):

```bash
npm run seed
```

Demo login: phone `081234567890`, PIN `1234`. The sample business is "Warung Bu Sari".

## 5. Run the app

```bash
cd apps/backend
npm start
```

Open http://localhost:3000. The API is under `/v1` (try http://localhost:3000/v1/health).

Auto-restart on file change: `npm run dev`.

## 6. Run tests

```bash
cd apps/backend
npm test
```

Expected: 22 tests, 22 pass (2026-12-15). Tests use in-memory SQLite and an ephemeral HTTP port.

## 7. Build

There is no build step. The server runs the source directly and serves the client from `apps/backend/public`.

## 8. Environment setup notes

- Linux/macOS: export variables inline: `PORT=3000 npm start`.
- Windows PowerShell: `$env:PORT="3000"; npm start`.
- Android device / emulator: not part of v0.1 (no Flutter app yet).

## 9. Where to go next

- [CODEBASE_GUIDE.md](CODEBASE_GUIDE.md)
- [API_GUIDE.md](API_GUIDE.md)
- [TROUBLESHOOTING.md](TROUBLESHOOTING.md)
- [SECURITY/FILE_SAFETY_POLICY.md](SECURITY/FILE_SAFETY_POLICY.md)
