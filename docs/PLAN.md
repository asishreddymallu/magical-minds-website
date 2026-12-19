# Build plan: Magical Minds Abacus Academy website

> Source of truth for design: [DESIGN.md](../DESIGN.md). This file is the delivery plan.
> Each phase is built, gated and reviewed on its own before the next one starts.

## Status

| Phase | Name | Status |
|---|---|---|
| 1 | Foundations | done |
| 2 | Layout | done |
| 3 | Loader | done |
| 4 | Home hero and 3D abacus | in progress (4a: shell and SVG abacus; 4b: 3D) |
| 5 | The Journey | pending |
| 6 | Other home sections | pending |
| 7 | Inner pages | pending |
| 8 | Book-a-demo form | pending |
| 9 | Mobile, accessibility and performance | pending |
| 10 | Deploy to Vercel | pending |

## Decisions (approved)

1. **Day/night toggle:** home page only for v1. It jumps to `#stars`. No site-wide night theme yet; the toggle is hidden on inner pages.
2. **Journey vehicles:** flat SVG in the brand palette, not 3D. The hero abacus is the only WebGL canvas on the site.
3. **Floating WhatsApp button:** added to Phase 2. Bottom-right, number from `src/content/site.ts` (placeholder for now), must never overlap mobile CTAs.
4. **Vercel Analytics:** added to Phase 10.
5. **Demo storage:** most likely a `demo_requests` table in the existing `abacus-portal` Supabase project. Confirm in Phase 8.

## Requirements in short

- Seven routes: `/`, `/about`, `/programs`, `/competitions`, `/gallery`, `/faq`, `/contact`. Audience: parents first (mostly on Android phones), children second.
- Colours, fonts, motion tokens, approved and banned effects all come from DESIGN.md.
- Home centrepiece: the 8-level journey from ground to stars (scroll-driven sky, golden path, badges, abacus solving real sums).
- **Login** links to `NEXT_PUBLIC_PORTAL_URL`. Dev server runs on port **3001** (the portal uses 3000).
- Every scene has a reduced-motion version and its own phone layout.
- Targets: Lighthouse ≥ 90 on mobile (performance and accessibility), LCP < 2.5s, CLS < 0.1.

## What the repo and the Next 16 docs mean for this plan

- **`cacheComponents` and `partialPrefetching` are on.** Pages prerender as static shells. Browser-only state (sessionStorage, `window`) stays out of the server render:
  - The 3D canvas loads with `next/dynamic` and `ssr: false` (`node_modules/next/dist/docs/app/guides/lazy-loading.md`).
  - The first-visit loader uses an inline `<head>` script that sets a `data-*` attribute before first paint (`guides/preventing-flash-before-hydration.md`).
- **Page transitions** use React 19.3's `<ViewTransition>`, triggered by `<Link>` navigation (`guides/view-transitions.md`).
- **`NEXT_PUBLIC_*` values are inlined at build time** (`guides/environment-variables.md`). Preview and production builds need their own values.
- **Forms** use a Server Action with `useActionState` and Zod (`guides/forms.md`).

## Testing approach (every phase)

- **Vitest** for pure logic (bead model, sum data, scramble and count-up helpers, form schemas, env parsing, design-token sync). 80% coverage on `src/lib`.
- **Playwright** end-to-end against a production build (`next start` on port 3101, so it never clashes with the dev server on 3001).
- **Screenshots:** `tests/e2e/screens.spec.ts` loops over routes at **375×812** and **1440×900**, with reduced motion and with full motion. Output: `screenshots/phase-N/` (gitignored, for review). From Phase 9 these become `toHaveScreenshot` baselines.
- **Phase gate:** `npm run lint` → `npm run typecheck` → `npm run test` → `npm run build` → `npm run test:e2e` (includes screenshots) → code review.

---

## Phase 1: Foundations (Medium)

**Libraries:** `gsap`, `@gsap/react` (ScrollTrigger, SplitText, CustomEase included), `lenis`, `motion`, `three`, `@react-three/fiber`, `@react-three/drei`, `zod`. Dev: `@types/three`, `vitest`, `@vitest/coverage-v8`, `@vitejs/plugin-react`, `@testing-library/react`, `jsdom`, `@playwright/test`.

**Files**
- `package.json`: `dev`/`start` on port 3001; `typecheck`, `test`, `test:coverage`, `test:e2e` scripts
- `.env.example`: `NEXT_PUBLIC_PORTAL_URL`, `NEXT_PUBLIC_SITE_URL`
- `src/lib/env/`: Zod parsing of public env vars; the build fails with a clear message if one is missing
- `src/app/globals.css`: `@theme` with every DESIGN.md token (colours incl. journey sky stops, fluid type scale, shadows, easings, durations); base type; focus rings; reduced-motion rules
- `src/app/layout.tsx`: Outfit and Nunito Sans through `next/font`, metadata, providers
- `src/lib/motion/`: `tokens.ts` (shared timing, easing, spring), `gsap.ts` (registers plugins and brand eases once)
- Reduced motion needs no custom hook: Lenis honours it natively (`respectReducedMotion`), GSAP scenes use `gsap.matchMedia()`, Motion uses `MotionConfig reducedMotion="user"`, and CSS animations are neutralised in `globals.css`. Phase 4 can use Motion's `useReducedMotion` for the 3D still image.
- `src/components/providers/`: `AppProviders.tsx` (Motion `reducedMotion="user"`), `SmoothScroll.tsx` (Lenis driven by the GSAP ticker, synced to ScrollTrigger)
- `vitest.config.mts`, `playwright.config.ts` (loads `.env.local` through `@next/env`), `tests/unit/design-tokens.test.ts`, `tests/unit/contrast.test.ts`, `tests/e2e/foundations.spec.ts`, `tests/e2e/screens.spec.ts`
- `src/app/favicon.ico` (16/32/48), `src/app/icon.png` (192px, under 20 KB) and `src/app/apple-icon.png` (180px on ivory), all made from `public/brand/logo.png`; scaffold sample SVGs removed
- `src/components/providers/HydrationSignal.tsx`: sets `data-hydrated` on `<html>`; Playwright waits for it (with `document.fonts.ready`) before screenshots
- `.nvmrc` (22) and `engines.node >= 22` in `package.json`
- **Reveal pattern** (reuse for every entrance or scroll animation, see the comment in `globals.css`): the start pose lives in CSS (`[data-reveal]` with `--reveal-x/-y/-opacity`), so server HTML never paints the end pose first; GSAP only runs `gsap.to`, never `from` or `set`; reduced-motion and no-JS visitors get the final pose. No global GSAP ease: pick one per animation, and scrubbed tweens use `SCRUB_EASE` (`"none"`).
- **Production env check:** with `VERCEL_ENV=production`, `parse-public-env.ts` rejects localhost and plain-http URLs (local builds and the gate still accept them)
- `src/app/page.tsx`: temporary token preview page (replaced in Phase 4)

**Risks:** React Three Fiber and drei peer support for React 19.3; Lenis/ScrollTrigger sync; Tailwind v4 `@theme` through the Turbopack CSS loader.

**Verify:** token preview screenshots at both widths; unit tests prove CSS tokens match DESIGN.md and pass WCAG AA; Playwright proves fonts load, Lenis is on with motion and off with reduced motion, and the Login link uses the env value.

## Phase 2: Layout (Medium)

**Files**
- `src/content/site.ts`: nav links, contact details, WhatsApp number, socials (placeholders)
- `src/components/layout/`:
  - `Navbar.tsx`: transparent over the hero, glass pill after a scroll threshold
  - `MobileMenu.tsx`: sheet with 52px tap targets, focus trap, Escape to close
  - `DayNightToggle.tsx`: sun ↔ moon in Motion; **rendered on `/` only**, scrolls to `#stars` with Lenis; no stored theme
  - `LoginButton.tsx`, `Footer.tsx` (navy-950)
  - `WhatsAppButton.tsx`: floating bottom-right, respects `env(safe-area-inset-bottom)`, hides while the mobile menu is open and while any `[data-cta-zone]` section (demo CTAs, journey end, form) is in view, so it never covers a mobile CTA
- `src/components/ui/`: `Button.tsx` (primary, secondary, ghost × light and dark), `Container.tsx`, `Star.tsx`
- View transitions: `<ViewTransition>` wrapper plus CSS in `globals.css` (none under reduced motion)
- Placeholder `page.tsx` for the six inner routes

**Risks:** view transitions with pinned ScrollTriggers (kill or refresh triggers and reset Lenis on route change); glass blur cost on low-end Android (`@supports` fallback); the WhatsApp button colliding with sticky or bottom CTAs.

**Verify:** screenshots of the navbar at the top and scrolled, and the mobile menu open; Playwright checks the Login `href`, the toggle is present on `/` and absent on inner pages, keyboard navigation of the menu, and at 375px the WhatsApp button's box never intersects any CTA's box.

## Phase 3: Loader (Low–Medium)

**Files:** `src/components/loader/Loader.tsx` (2D bead counter 0→100 in tabular Outfit digits, text orbiting the logo, push reveal), `loader-script.ts` (head script sets `data-first-visit` on `<html>` when the sessionStorage flag is missing), CSS hides the loader without that attribute.

**Risks:** must not hurt LCP (overlay; the page paints behind it); hard cap 2.5s; reduced motion shows the logo briefly then fades.

**Verify:** loader on first visit, not on the second in the same session; ≤ 2.5s timing assertion; screenshots mid-count and at the end.

## Phase 4: Home hero and the 3D abacus (High)

Built in two parts. **4a** (build steps 1–4): spike, pure modules, device head script, hero shell with the SVG abacus. **4b** (steps 5–10): the 3D canvas, interaction, intro, stills, phone polish, gate.

**Hero:** daylight ivory. Giant "MAGICAL / MINDS" lettering behind the abacus (Outfit, navy-100, decorative texture, subtle parallax on scroll and cursor). The real H1 "Maths feels like magic.", a short sub-line, CTAs "Book a free demo" (primary → `/contact`) and "See the journey" (secondary → `#journey`). A code-built 3D soroban (React Three Fiber): navy frame, brushed-gold rods, glossy gold bicone beads, one red accent bead, 1 upper + 4 lower beads per rod. On load the beads glide from zero to show a number, with the value beside it via scramble-decode. Visitors can tap beads (soroban rules) and use the keyboard; a live readout shows the value.

### What shaped this plan

1. **A raster placeholder would become the LCP element.** Chrome never counts a `<canvas>` for LCP, but does count an `<img>`; at 1440px the abacus box is about 4× the H1's area. Inline SVG shapes are not LCP candidates. → D1
2. **A mask-rise on the H1 breaks LCP.** Clipped text is recorded late or at a tiny size, and on a first visit the H1 would wait behind the loader. → D2
3. **R3F 9.8.2 (the latest release) creates a `THREE.Clock`**, which three 0.187 deprecates with a console warning. The clean-console test would fail as soon as the canvas mounts. → D4
4. **Sizes (gzipped, measured with rolldown):** R3F + three 239 KB (R3F imports all of three, so tree-shaking cannot trim it); drei `<Environment>` adds 19 KB, mostly HDR/EXR loaders and the CDN preset list we would never use; drei `<Lightformer>` 0.8 KB. So: Lightformers plus a ~30-line local environment capture, rendered once. No drei `<Environment>`, no drei `<Text>` (fetches fonts from a CDN), no GLTF/Draco.
5. **R3F does not set `touch-action`**, so a swipe that starts on the canvas still scrolls the page. Never set it to `none`.
6. **Playwright's headless Chromium creates WebGL2** through SwiftShader (software), with no flags and no console output. 3D e2e tests work, slowly.
7. **The existing e2e tests need a tall page** (Lenis wheels 800px; the WhatsApp test needs a stretch where the button shows). Hence the temporary `#journey` section.

### Decisions (approved)

- **D1. Placeholder before the 3D loads:** an inline SVG of the abacus at rest, drawn from `model.ts` and `layout.ts` (no requests, a few KB of HTML, same box, not an LCP candidate). The canvas fades in over it (300ms) from the same pose. The AVIF still (captured from our canvas with Playwright) is for paths without WebGL: reduced motion, low-end, no JS, WebGL failure. CSS picks it before first paint, so it loads at once (≤ 40 KB). For those visitors the still is the LCP element.
- **D2. The hero H1 has no mask-rise:** it is in its final pose at first paint (the one exception to DESIGN.md §6 "mask rise every section heading"). Motion comes from the sub-line word stagger, the bead intro and the scrambled readout.
- **D3. New token `navy-100 #d5d9f5`** (halfway between navy-50 and navy-200, decorative only) in DESIGN.md §2, `@theme` and the token test. navy-50 alone is about 1.05:1 on ivory, almost invisible.
- **D4. R3F's Clock warning:** a narrow filter through three's own `setConsoleFunction` drops only that message; every other three warning passes through (unit test). Remove it when R3F stops using `THREE.Clock`.
- **D5. Decimals (the unit rod) and "sum → steps" move to Phase 5**, their first caller.
- **D6. Defaults:** intro value **627** (placeholder in `src/content/home.ts`, the answer to the Racers sum 348 + 279); **Indian digit grouping** (12,34,567) and place names (lakhs, crores) in the readout and screen-reader labels; a **Clear** button next to the readout; sub-line *"Your child learns to count, add and think fast, one bead at a time."* (at most 2 lines on phones, so it never outgrows the H1 for LCP). Reduced-motion visitors get the still and cannot play; Phase 5's 2D abacus could make it playable later.

### Files

| File | Part | Action | Why |
|---|---|---|---|
| `src/app/page.tsx` | 4a | REPLACE | Server page: real metadata (drops `noindex`), `<Hero/>` and the temporary `#journey` section |
| `src/components/dev/MotionCheck.tsx` | 4a | DELETE | Phase 1 demo |
| `src/content/home.ts` | 4a | NEW | H1, sub-line, CTAs, intro value, lettering text, hint text |
| `src/lib/abacus/model.ts` (+test) | 4a | UPDATE | Bead rules (below). Still the only place bead states are computed |
| `src/lib/abacus/layout.ts` (+test) | 4a | NEW | World-space geometry (rod x, bead y at rest and counting, frame, beam), shared by the 3D scene, the SVG and the key overlay |
| `src/lib/abacus/reducer.ts` (+test) | 4a | NEW | UI actions (tap, step, set digit, intro, clear, resize) → new state, active rod and cause. Calls the model only |
| `src/lib/abacus/input.ts` (+test) | 4a | NEW | `keyToAction`, `isTap` (same bead, moved < 10px, < 600ms) |
| `src/lib/abacus/labels.ts` (+test) | 4a | NEW | en-IN formatting, place names, `aria-valuetext` |
| `src/lib/abacus/intro.ts` (+test) | 4a | NEW | Intro schedule: per-rod delay and duration, total ≤ 1s |
| `src/lib/motion/scramble.ts` (+test) | 4a | NEW | Pure scramble frames: digits settle one by one, separators fixed, length constant. Phase 5's `ScrambleNumber` reuses it |
| `src/lib/device/device-script.ts` (+test) | 4a | NEW | Pre-paint script sets `data-low-end` on `<html>` from `LOW_END_LIMITS` |
| `src/lib/three/quiet-console.ts` (+test) | 4a | NEW | D4 filter (written test-first during the spike) |
| `src/app/layout.tsx` | 4a | UPDATE | Device script concatenated onto the loader head script, so Phase 10 still needs one CSP hash |
| `src/app/globals.css` | 4a | UPDATE | Which visual the stage shows (SVG / still / canvas), lettering, navy-100 |
| `src/components/home/Hero.tsx` | 4a | NEW | Server layout: H1, sub-line, CTAs, lettering, abacus; the hero is a `data-cta-zone` |
| `src/components/home/HeroLettering.tsx` | 4a | NEW | "MAGICAL / MINDS" as `aria-hidden` SVG glyph outlines (as built; see "4a as built"); parallax is transform-only and off under reduced motion |
| `src/components/home/HeroSubline.tsx` | 4a | NEW | Word stagger using the reveal pattern (words split on the server, as built); starts as the loader begins to leave |
| `src/components/home/JourneyPlaceholder.tsx` | 4a | NEW | Temporary `#journey`: heading plus the 8 level names. Replaced in Phase 5 |
| `src/components/abacus/HeroAbacus.tsx` (+test) | 4a → 4b | NEW | Owns the state, picks live or still, renders stage, readout, controls, Clear, hint. 4a: SVG and static readout only |
| `src/components/abacus/AbacusSvg.tsx` | 4a | NEW | 2D drawing from the model (placeholder now; animated in Phase 5) |
| `src/components/abacus/AbacusReadout.tsx` (+test) | 4a → 4b | NEW | Value, scramble and an `aria-live` region. 4a: static value |
| `src/components/ui/Magnetic.tsx` | 4b | NEW | Magnetic primary CTA, desktop pointer only |
| `src/components/abacus/AbacusStill.tsx` | 4b | NEW | `<picture>` with AVIF and WebP, phone and wide crops, `loading="lazy"` so the live path never downloads it |
| `src/components/abacus/AbacusLazy.tsx` + `use-load-trigger.ts` (+test) | 4b | NEW | `next/dynamic` with `ssr: false`, rendered only once the load trigger fires |
| `src/components/abacus/AbacusCanvas.tsx` | 4b | NEW | Canvas setup (below) |
| `src/components/abacus/AbacusScene.tsx` | 4b | NEW | Navy frame, brushed-gold rods (anisotropy on desktop only), lathe bicone beads, red bead, hit areas |
| `src/components/abacus/StudioLights.tsx` | 4b | NEW | Lightformers captured once into a small environment map |
| `src/components/abacus/bead-animator.ts` | 4b | NEW | Current bead positions and the GSAP timelines that move them (three objects are mutated by design; the model state stays immutable) |
| `src/components/abacus/use-camera-motion.ts` | 4b | NEW | Desktop tilt, phone sway, neutral while a rod has keyboard focus |
| `src/components/abacus/RodControls.tsx` (+test) | 4b | NEW | Keyboard overlay, positioned by projecting the rods, `pointer-events: none` |
| `src/app/dev/abacus-still/page.tsx` | 4b | NEW | Capture page; `notFound()` in production builds |
| `tests/capture/abacus-still.capture.ts`, `playwright.capture.config.ts` | 4b | NEW | `npm run capture:still`: canvas pixels → `sharp` (new dev dependency) → AVIF and WebP |
| `public/images/hero/abacus-{phone,wide}@{1x,2x}.{avif,webp}` | 4b | NEW | Fallback stills |
| `tests/e2e/hero.spec.ts`, `hero-screens.spec.ts` | 4a → 4b | NEW | See Tests |
| `tests/e2e/hero-fallbacks.spec.ts` | 4b | NEW | See Tests |
| `tests/e2e/foundations.spec.ts` | 4a | UPDATE | Reveal tests rewritten against the hero |
| `DESIGN.md`, `docs/PLAN.md` | 4a | UPDATE | D2, D3, D5, and Phase 4 as built |

### Bead interaction rules (`model.ts`)

A rod is `{ upper: boolean, lower: 0–4 }`. Lower beads are numbered 1–4 from the beam outward (0–3 in code); bead *k* counts when *k* ≤ `lower`.

| Tap | Result | Example |
|---|---|---|
| Upper bead | `upper = !upper` (±5) | 7 → 2 |
| Resting lower bead *k* | `lower = k`: it pushes every bead between it and the beam | 1, tap bead 4 → 4 (beads 2–4 rise together) |
| Counting lower bead *k* | `lower = k − 1`: it pulls down every counting bead below it | 4, tap bead 2 → 1 (beads 2–4 drop together) |

- **Invariants** (tested on all 10 digits × 5 beads): a tap always changes the digit, only that rod changes, nothing carries to the next rod, the result is a valid rod.
- **Keyboard:** the abacus is one Tab stop (`role="group"`, roving tabindex). Each rod is a `spinbutton` (0–9, `aria-valuetext` like "6 hundreds"). ←/→ pick a rod; ↑/↓ add or take away 1, stopping at 0 and 9 (4→5 swaps four lower beads for the upper bead, as on a real soroban); PageUp/PageDown move the upper bead on or off; Home sets 0, End sets 9, keys 0–9 set the digit.
- **Red bead:** the upper bead of the active rod (last tapped or focused; the units rod by default).
- **Taps during the intro** stop it; beads move on from wherever they are.
- **Switching between 5 and 9 rods** (across 768px) keeps the value if it fits, otherwise resets to the intro value.

### How the intro and readout stay in sync

- **One source of truth:** `AbacusState` in the reducer. Beads never hold a value; they move toward `layout.ts` targets. The readout's final text is always `format(rodsToNumber(state))`.
- **The intro starts when** the canvas's first frame is compiled and drawn, the loader is gone, the stage is at least 50% on screen and the tab is visible. The canvas fades in over the matching SVG and `intro(627)` is dispatched.
- **One GSAP timeline per intro**, built from `introSchedule(from, to, rods)`: changing rods slide left to right, 0.6s each with the bead ease, staggered so the whole intro stays ≤ 1s. The readout scramble is a tween on the same timeline; each digit lands when its rod's beads land. Pausing (off-screen) or killing (a tap) affects both.
- **Ordinary taps** use 0.3s slides; the readout changes at once, with no scramble.
- **Screen readers:** the scrambling text is `aria-hidden`. The polite live region announces only the visitor's own changes ("Abacus shows 630"), half a second after the last one, never during the intro.

### Layouts

- **Phones (< 768px, 5 rods), stacked:** abacus, readout and hint, then H1, sub-line and CTAs. Stage 5:4, `min(268px, 32svh)` tall, closer camera and a slight top-down angle; tap areas are rod-wide slices at least 44×28px. Lettering on two lines behind the abacus, `overflow-x: clip`. Full-width CTAs (52px), primary first, in the bottom third at 375×812; the primary CTA is fully visible without scrolling at 360×640. Slow idle sway: about ±2°, at most 30fps, on screen only, paused 4s after a touch and after 30s without input.
- **Tablet (768–1023px, 9 rods):** stacked, 4:3 stage up to 640px wide, CTAs side by side.
- **Desktop (≥ 1024px, 9 rods):** 12 columns, copy 5 and stage 7, `min-h-svh`. The abacus tilts toward the cursor (≤ 6° yaw, ≤ 4° pitch, damped) and renders only while moving. The lettering moves at about 0.85× scroll speed and up to 12px against the cursor.
- **WhatsApp button:** the whole hero is a CTA zone, so the button stays hidden over its CTAs and beads.

### Canvas and loading (4b)

- `dpr={[1, 1.5]}`, `frameloop="demand"`, `invalidate()` only on tweens, tilt/sway and resize; neutral tone mapping keeps the brand gold accurate. Off-screen or hidden tab: frame loop `never`, timelines paused. One WebGL context per page (e2e).
- **Loads** after `load`, when the browser is idle, with the hero on screen and the loader gone; any earlier pointer, touch or key input loads it sooner. Setup is split with yields; shaders use `compileAsync`. If Lighthouse TBT goes over 200ms, switch to "first input, or 3s after load".
- **No 3D** for reduced motion, `data-low-end`, no JS (`(scripting: none)`), WebGL creation failure, context loss or a chunk-load error: all show the still. CSS picks the visual, so nothing swaps after hydration.

### Performance budget

| Item | Budget | Checked by |
|---|---|---|
| Route JS before the 3D loads | Phase 3 baseline + ≤ 15 KB gz | e2e against the spike baseline below |
| Lazy 3D chunks | ≤ 260 KB gz | e2e sums the chunks after the trigger |
| 3D chunk timing | Never before `load`; never on the fallback paths | e2e |
| Stills / SVG | ≤ 40 KB each / ≤ 6 KB of HTML | unit test on the files |
| Lighthouse mobile | Performance ≥ 90, Accessibility ≥ 90 (aim 100), first and returning visit | scratch Lighthouse script (LHCI in Phase 9) |
| LCP | < 2.5s, element is the H1 | Lighthouse + e2e `PerformanceObserver` |
| CLS | < 0.1 (aim 0) through fade-in and intro | e2e layout-shift sum |
| TBT | ≤ 200ms | Lighthouse |
| Scene | ≤ 70 draw calls, ≤ 60k triangles, no texture downloads, every request same-origin | e2e request log |

### Spike results (4a, step 1, 2026-12-19)

**Setups.** A = the Phase 3 home (the token preview page) as committed. B = A plus a temporary bare canvas shaped like the planned scene (9 rods × 5 lathe beads in `meshPhysicalMaterial` with clearcoat, anisotropic rods, navy frame, three Lightformers captured once into a 64px cube map, neutral tone mapping, `dpr [1, 1.5]`, `frameloop="demand"`), loaded with `next/dynamic` (`ssr: false`) after `load` + `requestIdleCallback` (2s timeout). Both are production builds served side by side. The spike code was deleted afterwards.

| Measure | A (baseline) | B (bare canvas) |
|---|---|---|
| JS before `load`, 375px returning visit | 11 scripts, **249.9 KB** gz | 11 scripts, 251.7 KB gz (+1.8 KB lazy-load wrapper) |
| JS after `load` | 13.2 KB gz (2 small chunks) | 13.2 KB + **239.1 KB** gz: three + R3F + Lightformer chunk 237.0 KB gz (901 KB raw), scene chunk 2.1 KB |
| three.js before `load` / WebGL contexts | no / 0 | no / 1 |
| Canvas first frame (from navigation) | — | 0.9s on this desktop; 1.14–1.29s at 4× CPU |
| Lighthouse mobile, simulated throttling (3 rounds, first and returning visit) | Perf 100, LCP 756–760ms, TBT 0–11ms, CLS 0.0003 first / 0 returning | Perf 100, LCP 756–777ms, TBT 0–2ms, CLS 0.0003 / 0 |
| Lighthouse mobile, devtools throttling (2 rounds) | Perf 100, LCP 1.50–1.53s, TBT 0 (returning) | Perf 99–100, LCP 1.52–1.53s, TBT 26–51ms |
| Long tasks after `load`, 375px at 4× CPU (Playwright, 3 runs) | none | about 100ms (evaluating three) then **642–738ms** (renderer creation, environment capture, shader compile and first draw, in SwiftShader) |
| Console | clean | the Clock warning is gone with the D4 filter; **new:** Chrome's `GL Driver Message … GPU stall due to ReadPixels` warning when the canvas starts (SwiftShader) |

**What this means**

- **Bundle:** 239 KB gz for the 3D chunks, inside the 260 KB budget. The route-JS baseline for "+≤ 15 KB" is **249.9 KB** gz before `load`.
- **Trigger:** keep the planned one (after `load` + idle, sooner on first input). Lighthouse TBT stays ≤ 51ms, far under the 200ms switch point, because the canvas starts after Lighthouse's measurement window.
- **The real cost is invisible to Lighthouse:** the 0.64–0.74s setup task at 4× CPU would delay a tap made during it (INP). 4b must split setup into separate tasks (renderer, environment capture, then each material compiled with a yield between) and use cheaper materials on phones (`meshStandardMaterial`, no clearcoat or anisotropy). 4b target: no single task over 200ms in the same 4× probe.
- **The ReadPixels warning** would fail the clean-console e2e test. 4b must find its source (the half-float cube render target of the environment capture is the first suspect) and remove it, not filter it.
- The Phase 3 home's LCP element was the preview page's paragraph, not its H1. That confirms the hero sub-line must stay smaller than the H1 (D6).

### 4a as built (2026-12-19)

Steps 1–4 are done; the 3D canvas is not built yet, so the SVG abacus is what shows. Not committed.

**Gate.** `npm run gate` passes:
- lint and typecheck clean;
- Vitest: 644 tests in 40 files, `src/lib` coverage 100% (statements, branches, functions, lines);
- build: every route static;
- Playwright: 317 passed, 58 skipped by project.

Screenshots are in `screenshots/phase-4a/`: every page, the hero, the hero at 360×640, and the loader, at 375, 1024 and 1440.

**Measures.**
- Route JS before `load` (375px): 253.2 KB gz, which is +3.3 KB on the 249.9 KB baseline (budget +15 KB). After `load`: 13.1 KB gz.
- The H1 is the LCP element at 375, 1024 and 1440, on first and returning visits.
- CLS < 0.01.

**Changes from the plan**

| Plan | As built | Why |
|---|---|---|
| Lettering as SVG `<text>` | Glyph outlines (`<path>`), generated into `src/components/home/lettering-outlines.ts` by `scripts/outline-lettering.mjs` | Chrome counted the `<text>` as the LCP element at every width. Text inside a `<clipPath>` counted too (about 315k px²). The script uses the fontkit that ships inside Next, so there is no new dependency. It reads the static Outfit WOFFs from an unpacked `@fontsource/outfit` (`npm pack`); the package is not installed here |
| Loader (Phase 3) untouched | Its text ring is outlined too (`src/components/loader/ring-outline.ts`): each glyph is drawn once and placed with `<use>`, about 1.8 KB gz of HTML | On a first visit the ring's `<textPath>` was the LCP element at 375 and 1024: its box (191² and 224² px) beat the H1. That had been true since Phase 3. Side effect: the gap at the seam now matches the other gaps (with `textLength`, the last "·" touched the "M") |
| SplitText word stagger | Words split on the server, start pose in CSS (`[data-reveal]`) | The reveal pattern needs the start pose at first paint; SplitText only runs after hydration |
| Tablet stage 4:3 | 16:9 from 768px | 4:3 left a wide empty band above and below the 9 rods |
| Desktop columns 5 + 7 | 6 + 6 from 1024px, 5 + 7 from 1280px | At 1024 the two CTAs wrapped in 5 columns |
| Static readout value | "The abacus shows 627": a visible small label plus the value, as the figure's caption | It names the figure for screen readers |
| — | `src/content/levels.ts`: the 8 level names and scenes (placeholder copy) | The `#journey` placeholder lists them; Phase 5 reuses the file. The placeholder's heading has no mask rise |
| — | e2e: the WhatsApp checks in `layout.spec` and `loader.spec` scroll past the hero first (`scrollPastHero`) | The hero is a CTA zone. The helper scrolls 100px clear, because an IntersectionObserver counts a touching edge as on screen, and it retries because a Lenis wheel scroll still under way undoes a plain `scrollTo` |
| — | e2e: the foundations Login test uses `includeHidden` | The preview page's own Login link is gone; on phones the navbar's link is inside the closed menu |
| — | `.claude/launch.json` (dev server for the preview pane), untracked | Tooling only |

DESIGN.md: navy-100 added to §2 (decorative lettering only, never text to read), and the mask-rise row in §6 now names the hero H1 as its one exception (D2).

### What happens to the Phase 1 preview page's tests

| Test | After Phase 4 |
|---|---|
| foundations: fonts, 16px body, colour tokens, Login href, hydrated + Lenis class | Kept unchanged; they now hit the hero H1 |
| foundations: no console errors/warnings | Kept. Needs D4 once the canvas lands |
| foundations: Tab walk with instant focus rings | Kept. The walk passes the CTAs (and in 4b the abacus and Clear); the footer still provides the dark surface |
| foundations: Lenis wheel tests | Kept; the `#journey` placeholder keeps the page long enough |
| foundations: reveal pattern (5 tests + 1 without JS) | MotionCheck is deleted. Rewritten against the hero sub-line words: start pose before JS, no snap on hydration, animates to the final pose, final pose under reduced motion and without JS. The scroll-scrubbed variant returns in Phase 5 with the Journey |
| screens.spec | Kept (`PHASE=4a`, then `4`) |
| layout: WhatsApp overlap on `/`, navbar pill, day/night | Kept; the button hides over the hero and shows over `#journey` |
| loader specs | Kept; their screenshots show the hero under the overlay |

### Tests

- **Vitest:** the model (0, 7, 42, 627, all 9s on 9 rods, out of range, the exhaustive tap table, keyboard steps, resizing); the reducer (inputs never mutated); layout (no overlapping beads, counting beads touch the beam); intro schedule (never over 1s) and scramble (last frame equals the formatted value); key mapping and the tap rule; labels; the device script (same answers as `isLowEndDevice` over a grid); the console filter; `RodControls`, `AbacusReadout`, `HeroAbacus` mode selection (canvas mocked). 80%+ on `src/lib`.
- **Playwright** (375 / 1024 / 1440): the H1 is the LCP element on first and returning visits; CLS stays near 0; three.js only after `load`, exactly one WebGL context; the intro lands on 627 and the readout matches; taps (upper +5, push a group up, pull a group down); keyboard (Tab, arrows, PageUp, digits, Home/End, Clear); `aria-live` text; a swipe starting on the abacus scrolls the page; the canvas pauses off-screen; fallbacks (reduced motion, `deviceMemory = 1`, WebGL missing) show the still with no canvas and no 3D chunk; every request same-origin; `/dev/abacus-still` is a 404 in production. Screenshots to `screenshots/phase-4/`.

### Build order (test first in each step)

1. **(4a) Spike:** bare canvas in a production build; chunk sizes, TBT and LCP on Lighthouse mobile; the D4 filter keeps the console clean. Record the baselines above.
2. **(4a)** Model, reducer, input, labels, layout, intro, scramble.
3. **(4a)** Device head script and the CSS that picks the stage's visual.
4. **(4a)** Hero shell: page, content, H1, sub-line, CTAs, lettering, `#journey`, SVG abacus, static readout. Rewrite the reveal tests; LCP and CLS tests green.
5. **(4b)** 3D scene, lights, bead animator, hit areas, tilt and sway, pausing, error and context-loss fallback.
6. **(4b)** Tap wiring, keyboard overlay, live region, Clear.
7. **(4b)** Intro and readout timeline.
8. **(4b)** Still capture → AVIF/WebP → `<picture>`.
9. **(4b)** Phone polish and screenshots.
10. **(4b)** Gate: lint, typecheck, coverage, build, e2e, Lighthouse (first and returning visit), bundle check, React/TypeScript and accessibility review; update this file.

### Risks

| Risk | Likelihood | Mitigation |
|---|---|---|
| Evaluating three.js pushes TBT over budget and Performance under 90 on mobile | High | Load after `load` + idle, split setup, spike measures it, switch the trigger if needed |
| Three/R3F console warnings break the clean-console test | Certain today | D4 |
| The giant lettering counts as LCP text | Happened (4a) | Outlined glyph paths, generated by `scripts/outline-lettering.mjs` with the fontkit inside Next (no new dependency); the loader's text ring too. e2e LCP test |
| The abacus traps scrolling on phones | Medium | No `touch-action: none`, no `preventDefault`, taps only through the tap rule; e2e swipe test |
| Beads too small to tap at 375px | Medium | 5 rods, closer camera, rod-wide hit slices; e2e taps every bead |
| Phone sway costs battery | Medium | ≤ 30fps, on screen only, pauses on touch and when idle |
| Headless WebGL is software-rendered and slow | Medium | Tests wait for a `data-settled` state, never fixed times; generous timeouts |
| WebGL missing or lost, or the chunk fails to load | Medium | Error boundary and `contextlost` → still; tested |
| Visible jump when the SVG crossfades to the canvas | Low | Shared `layout.ts`, narrow-FOV camera, 300ms fade |
| The still drifts from the live scene after tweaks | Low | Re-capture is a gate step; a test checks the still's aspect ratio against the stage |

## Phase 5: The Journey (High; may split into 5a desktop, 5b phone)

**Files**
- `src/lib/abacus/model.ts` (moved here from Phase 4, decision D5): decimals with a unit rod (`7.5 + 2.75 = 10.25`) and sums turned into bead steps, tested with 10.25 and the eight level sums.
- `src/content/levels.ts` (+ test that every sum is correct arithmetic): 8 levels with sky stop, scene, copy, sum, badge icon. Sums are placeholders until the real syllabus arrives.
- `src/components/journey/`: `Journey.tsx` (`gsap.matchMedia` picks the layout), `JourneyDesktop.tsx` (pinned, scrubbed), `JourneyMobile.tsx` (one level per `min-h-svh`, vertical gold line on the left), `useJourneyTimeline.ts`, `SkyBackground.tsx`, `GoldenPath.tsx` (`stroke-dashoffset`), `LevelBadge.tsx`, `AbacusSvg.tsx` (2D, shared model, scrambled answers), `vehicles/*.tsx` (flat SVG), `JourneyEnd.tsx` (`data-cta-zone`)
- `src/components/ui/`: `StarBurst.tsx`, `ScrambleNumber.tsx`, `LetterBounce.tsx`

**Risks:** pinning + Lenis + view transitions jitter; scrubbing must never hijack scroll; mobile address bar (`svh`, `ignoreMobileResize`); transform/opacity only; all text lives in the DOM.

**Stars finale (scroll image sequence):** at the Stars level, the child's silhouette bursts into gold stardust that swirls together into the Magical Minds logo, played frame by frame on a `<canvas>` as the visitor scrolls (Apple-style). Frames are rendered from our own Three.js scene (beads scatter into dust and re-form as the logo), not AI-generated, so it stays exactly on-brand. Limits: 60–90 frames, WebP/AVIF, half resolution on phones, loaded only when the visitor nears the Stars level, and reduced motion shows only the final logo frame. Must not affect LCP.

**Verify:** screenshots at each level's scroll position (8 × 2 widths) plus reduced motion; `aria-live` badge announcements; night toggle lands on `#stars`; no long tasks over 50ms while scrolling.

## Phase 6: Other home sections (Medium)

**Files:** `src/components/home/` `WhyAbacus.tsx` (asymmetric, not three identical cards), `Stats.tsx`, `Testimonials.tsx` (accessible carousel with pause), `GalleryStrip.tsx` (CSS marquee, pauses on hover/focus), `DemoCta.tsx` (`data-cta-zone`); `src/components/ui/` `CountUp.tsx`, `ZeroGravityBeads.tsx`, `Card.tsx`, `SectionHeading.tsx`; `src/content/stats.ts`, `testimonials.ts`, `gallery.ts` (placeholders).

**Risks:** placeholder vs real photos (parental permission); marquee off under reduced motion; keep quiet sections between big scenes.

**Verify:** full-page `/` screenshots; unit tests of count-up formatting; axe check of the carousel.

## Phase 7: Inner pages (Medium)

**Files:** `src/app/{about,programs,competitions,gallery,faq,contact}/page.tsx` with metadata; `src/content/faq.ts`, `programs.ts`, `competitions.ts`, `about.ts`; `src/components/pages/` `LevelDetail.tsx`, `FaqAccordion.tsx`, `WinnersGrid.tsx`, `InfiniteGallery.tsx`, `ContactChannels.tsx`; `src/app/sitemap.ts`, `robots.ts`, `opengraph-image.tsx`, `not-found.tsx`; FAQ JSON-LD.

**Risks:** real copy missing; `/gallery` image weight.

**Verify:** screenshots of all six routes; nav smoke tests; sitemap lists every route.

## Phase 8: Book-a-demo form (Medium)

**Confirm first:** the `demo_requests` table in the `abacus-portal` Supabase project (columns, RLS insert-only policy, which key the site uses; a service-role key must stay server-only).

**Files:** `src/lib/schemas/demo.ts` (shared Zod schema); `src/app/contact/actions.ts` (validate → Turnstile `siteverify` → honeypot → rate limit → store); `src/lib/demo/store.ts` (storage interface; Supabase implementation once confirmed); `src/components/forms/` `BookDemoForm.tsx`, `FormField.tsx`, `SuccessState.tsx`.

**Risks:** no silent lead loss (fail safely until storage is live); never log personal details; Turnstile test keys in dev, real keys in production.

**Verify:** unit tests of the schema and the action with mocked `siteverify`; Playwright with Cloudflare's always-pass test key, screenshots of error and success states.

## Phase 9: Mobile, accessibility and performance (Medium)

**Tools:** `@axe-core/playwright`, `@lhci/cli`.

**Work:** throttled 375px audit of every scene; reduced-motion parity; keyboard and screen-reader pass (skip link, landmarks, focus order, `aria-live`); contrast of every token pair; bundle analysis (three.js not in the shared chunk; GSAP and Lenis are about 59 KB gzipped on every route today, so lazy-load them where a route does not need them, register SplitText and ScrollTrigger only in the scenes that use them, and set a first-load JS budget per route); fonts and images; reserved sizes for CLS; `lighthouserc.json` with mobile ≥ 90 assertions; switch screenshots to `toHaveScreenshot` baselines.

**Verify:** Lighthouse CI ≥ 90 on every route; zero serious axe issues; LCP < 2.5s; CLS < 0.1.

## Phase 10: Deploy to Vercel (Low)

**Files:** security headers (in `next.config.ts` or `vercel.json`); `@vercel/analytics` `<Analytics />` in the root layout; README deploy section.

**Steps:** link the project (needs the owner's Vercel account and go-ahead); env vars per environment (`NEXT_PUBLIC_PORTAL_URL`, `NEXT_PUBLIC_SITE_URL`, Turnstile keys, Supabase keys); enable Analytics; attach the domain; Lighthouse on the preview URL; promote.

**Also:** add a CSP nonce or hash for the inline head scripts (first-visit loader flag, day/night toggle) so they still run once security headers are on (from the Phase 3 review). Use a hash, not a nonce: a nonce needs dynamic rendering (Next's CSP guide), which the static shells (`cacheComponents`) rule out. Today the only inline head script is `LOADER_HEAD_SCRIPT` in `src/components/loader/loader-script.ts`: allow it with `script-src 'sha256-…'` of that exact string, and recompute the hash whenever the string changes (a unit test that pins it would catch a forgotten update).

**Also:** make the Login e2e test work against a preview URL. It currently compares the link with the local env value, so when `E2E_BASE_URL` is set it should read a separate `E2E_EXPECTED_PORTAL_URL` instead (from the Phase 1 review). The production env check is already done in Phase 1.

**Risks:** `NEXT_PUBLIC_*` fixed per build; production portal URL and domain unknown; demo storage must be live before launch.

**Verify:** Lighthouse and screenshots on the preview URL; Login opens the production portal; a real Turnstile submission is stored; Analytics shows page views.

## Open questions

1. Production portal URL and site domain.
2. Real content: syllabus and sums per level, stats, testimonials, student photos (with permission), Latha's bio, contact numbers, competition winners. Placeholders live in `src/content/` until then.
3. Demo storage details (Phase 8).
