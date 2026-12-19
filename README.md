# Magical Minds Abacus Academy website

The marketing site for Magical Minds Abacus Academy: "Maths feels like magic."

- **Design rules:** [DESIGN.md](DESIGN.md) is the source of truth for colours, fonts, motion and pages.
- **Build plan:** [docs/PLAN.md](docs/PLAN.md) lists the phases and their status.

Stack: Next.js 16 (App Router, Cache Components), TypeScript, Tailwind CSS v4, GSAP, Lenis, Motion, React Three Fiber.

## Getting started

Node 22 or newer is required (`.nvmrc` pins 22; run `nvm use`).

```bash
cp .env.example .env.local
```

```bash
npm install
```

```bash
npm run dev
```

The site runs on [http://localhost:3001](http://localhost:3001). Port 3000 is left for the student portal, which the Login button links to (`NEXT_PUBLIC_PORTAL_URL`).

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Dev server on port 3001 |
| `npm run build` / `npm run start` | Production build, then serve it on port 3001 |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generates Next route types, then runs `tsc` |
| `npm run test` | Unit tests (Vitest), including the DESIGN.md token and contrast checks |
| `npm run test:coverage` | Unit tests with coverage (80% minimum on `src/lib`) |
| `npm run test:e2e` | Playwright tests and review screenshots against the production build on port 3101 (run `npm run build` first) |
| `npm run gate` | The full phase gate: lint, typecheck, coverage, build, e2e |

Playwright needs its browser once: `npx playwright install chromium`.
Review screenshots land in `screenshots/phase-<N>/` (set `PHASE=<N>`; gitignored).

## Environment variables

See [.env.example](.env.example). `NEXT_PUBLIC_` values are baked in at build time, so each environment (local, Vercel Preview, Production) needs its own values before it builds. A missing or invalid value fails the build with a message naming it. On Vercel Production (`VERCEL_ENV=production`) the portal and site URLs must also be `https` and must not point at localhost, so a build that still has the local `.env.example` values fails instead of shipping a dead Login button.
