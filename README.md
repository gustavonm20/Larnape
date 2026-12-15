# Larnape

*Your career is a series. Learn to level up, one episode at a time.*

[Leia em português](README.pt-BR.md)

Larnape is a local study app shaped like a TV series. It turns a 2027 career plan (an IT intern working towards a full-time role) into seasons, episodes and milestones, and it runs entirely on your own computer. The interface and content are in Brazilian Portuguese; the code is in English.

> **Status:** Phase 1 (foundation) is done: onboarding, the generated plan ("Seu roteiro"), settings, backup and a style guide. The onboarding works for anyone: several people can share one Larnape, and the plan adapts to each person's situation, goal, interests, level and needs (even for a theme outside tech). The whole app works in Portuguese or in English, chosen per person. Activities open when the ones before them are done, never by date. The learning engine is under way in Phase 2. See [docs/PROGRESSO.md](docs/PROGRESSO.md).

## Privacy and safety

- The server listens on **127.0.0.1 only**. Nothing is reachable from your network.
- No account, no telemetry, no cloud. Your data lives in `data/larnape.db` (SQLite), which git ignores.
- The app **never runs real system commands**. Lint rules and a test forbid `child_process` (see [ADR 0005](docs/adr/0005-terminal-simulado.md)).
- The only third-party content the Content Security Policy allows is privacy-enhanced YouTube embeds.

## Requirements

- Windows 10 or 11 (other systems work with `npm`, but the launcher is a `.cmd`).
- [Node.js](https://nodejs.org) 24 or newer. Developed and tested on Node 26 LTS.
- No native compiler: SQLite comes built into Node.

## Getting started

**The easy way:** double-click `iniciar-larnape.cmd`. The first run installs the dependencies. Every run builds the interface, starts the server and opens `http://127.0.0.1:3717` in your browser. Close the window to stop it.

**From a terminal:**

```powershell
npm install
```

```powershell
npm run build
```

```powershell
npm start
```

Then open http://127.0.0.1:3717.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | API on port 3717 and Vite on 5717, both with reload. Open http://127.0.0.1:5717. |
| `npm run build` | Builds the interface into `dist/`. |
| `npm start` | Serves the built app and the API on http://127.0.0.1:3717. |
| `npm run check` | Type check, lint, tests and content validation. |
| `npm test` | Tests only (Vitest). |
| `npm run content:validate` | Validates the YAML in `content/` against the Zod schemas. |

Ports and the data folder can be changed in a `.env` file; see [.env.example](.env.example).

## Backup

Settings → Backup exports everything you entered as a JSON file and imports it back (after a confirmation). Content such as seasons and milestone rules comes from the repository, not from the backup.

## Stack

Node 26 running TypeScript directly (type stripping) · Hono · `node:sqlite` with Drizzle · Zod · React 19 · React Router · TanStack Query · Radix UI · Tailwind CSS 4 · Vite · Vitest and Testing Library · ESLint with jsx-a11y · Prettier.

The reasons behind each choice are in [docs/adr](docs/adr).

## Project layout

```
client/     React interface (Vite)
server/     Local API (Hono), database and migrations
shared/     Pure domain rules and Zod schemas used by both sides
content/    Seasons and milestones as YAML, validated at startup
docs/       Plan, progress, items awaiting verification, ADRs
```

## Fonts

Atkinson Hyperlegible Next and JetBrains Mono, both under the SIL Open Font License 1.1, bundled locally through `@fontsource`.
