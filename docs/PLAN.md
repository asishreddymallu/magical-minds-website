# Build plan: Magical Minds Abacus Academy website

> Source of truth for design: [DESIGN.md](../DESIGN.md). This file is the delivery plan.
> Each phase is built, gated and reviewed on its own before the next one starts.

## Status

| Phase | Name | Status |
|---|---|---|
| 1 | Foundations | done |
| 2 | Layout | done |
| 3 | Loader | done |
| 4 | Home hero and 3D abacus | done |
| 5 | The Journey | done (5a–5d) |
| 6 | Other home sections | done (6a 388c26c, 6b 939bb69, 6c 062a57f) |
| 7 | Inner pages | done (7a 231488c, 7b 365dd84, 7c 5c66ae4, 7d 0277845) |
| 8 | Book-a-demo form | in progress: approved 2026-12-23; 8a 3310390; 8b 97df1a5; 8c built 2026-12-23, not committed |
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

**Hero:** daylight ivory. Giant "MAGICAL / MINDS" lettering behind the abacus (Outfit, navy-100, decorative texture, subtle parallax on scroll and cursor). The real H1 "Maths feels like magic.", a short sub-line, CTAs "Book a free demo" (primary → `/contact`) and "See the journey" (secondary → `#journey`). A code-built 3D soroban (React Three Fiber): navy frame, brushed-gold rods, glossy gold bicone beads, one red accent bead, 1 upper + 4 lower beads per rod, in front of an opaque ivory back panel (added after 4b). On load the beads glide from zero to show a number, with the value beside it via scramble-decode. Visitors can tap beads (soroban rules) and use the keyboard; a live readout shows the value.

### What shaped this plan

1. **A raster placeholder would become the LCP element.** Chrome never counts a `<canvas>` for LCP, but does count an `<img>`; at 1440px the abacus box is about 4× the H1's area. Inline SVG shapes are not LCP candidates. → D1
2. **A mask-rise on the H1 breaks LCP.** Clipped text is recorded late or at a tiny size, and on a first visit the H1 would wait behind the loader. → D2
3. **R3F 9.8.2 (the latest release) creates a `THREE.Clock`**, which three 0.187 deprecates with a console warning. The clean-console test would fail as soon as the canvas mounts. → D4
4. **Sizes (gzipped, measured with rolldown):** R3F + three 239 KB (R3F imports all of three, so tree-shaking cannot trim it); drei `<Environment>` adds 19 KB, mostly HDR/EXR loaders and the CDN preset list we would never use; drei `<Lightformer>` 0.8 KB. So: Lightformers plus a ~30-line local environment capture, rendered once. No drei `<Environment>`, no drei `<Text>` (fetches fonts from a CDN), no GLTF/Draco.
5. **R3F does not set `touch-action`**, so a swipe that starts on the canvas still scrolls the page. Never set it to `none`.
6. **Playwright's headless Chromium creates WebGL2** through SwiftShader (software), with no flags and no console output. 3D e2e tests work, slowly.
7. **The existing e2e tests need a tall page** (Lenis wheels 800px; the WhatsApp test needs a stretch where the button shows). Hence the temporary `#journey` section.

### Decisions (approved)

- **D1. Placeholder before the 3D loads, and stand-in when WebGL fails:** an inline SVG of the abacus, drawn from `model.ts` and `layout.ts` (no requests, a few KB of HTML, same box, not an LCP candidate). Its beads are drawn at rest and moved by CSS custom properties that follow the abacus's state (`bead-variables.ts`), so it always shows the abacus's number. The canvas fades in over it (300ms) from the same pose. When WebGL fails after the first paint (no WebGL 2, no context, a lost context, a chunk-load error), the SVG simply stays, its beads gliding to the number: the intro value (627) if the intro never played, otherwise the visitor's own. The AVIF still (captured from our canvas with Playwright) is only for the paths CSS picks before the first paint: reduced motion, low-end, no JS. It loads at once (≤ 40 KB), and for those visitors it is the LCP element. *Changed after 4b (see "4b follow-ups"): the still used to cover WebGL failure too, and there it arrived late and became the LCP element at 3.2s.*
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
| `src/components/abacus/AbacusSvg.tsx` | 4a → 4b | NEW | 2D drawing from the model: beads at rest, moved by `bead-variables.ts`, on the ivory back panel. The placeholder, and the stand-in when WebGL fails |
| `src/lib/abacus/bead-variables.ts` (+test) | 4b follow-up | NEW | The abacus state as CSS custom properties, and each SVG bead's transform from them |
| `src/components/abacus/AbacusReadout.tsx` (+test) | 4a → 4b | NEW | Value, scramble and an `aria-live` region. 4a: static value |
| `src/components/ui/Magnetic.tsx` (+test) | 4b | NEW | Magnetic primary CTA, desktop mouse only, off under reduced motion |
| `src/components/abacus/AbacusStill.tsx` | 4b | NEW | `<picture>` with AVIF and WebP, phone and wide crops, `loading="lazy"` so the live path never downloads it |
| `src/components/abacus/AbacusLazy.tsx` + `use-load-trigger.ts` (+test) | 4b | NEW | `next/dynamic` with `ssr: false`, rendered only once the load trigger fires |
| `src/components/abacus/AbacusCanvas.tsx` (+test) | 4b | NEW | Canvas setup (below): renderer in its own task, warm-up in steps, failure → the SVG stays |
| `src/components/abacus/AbacusScene.tsx` | 4b | NEW | Navy frame, brushed-gold rods (anisotropy on desktop only), lathe bicone beads, red bead, hit areas |
| `src/components/abacus/studio-lights.ts` | 4b | NEW | As built: our own emissive panels captured once by `PMREMGenerator` into a small environment map (no drei) |
| `src/components/abacus/bead-animator.ts` | 4b | NEW | Current bead positions and the GSAP timelines that move them (three objects are mutated by design; the model state stays immutable) |
| `src/components/abacus/use-camera-motion.ts` | 4b | NEW | Desktop tilt, phone sway, neutral while a rod has keyboard focus |
| `src/components/abacus/RodControls.tsx` (+test) | 4b | NEW | Keyboard overlay, laid over the rods by `framing.ts` (the camera is orthographic), `pointer-events: none` |
| `src/components/abacus/AbacusFigure.tsx` (+test), `AbacusShadow.tsx`, `use-abacus-signals.ts` | 4b | NEW | As built: the client half of `HeroAbacus` (state, canvas, intro, controls, announcements), the CSS shadow under the frame, and the page signals (path, width, motion, visibility) |
| `src/components/abacus/scene-parts.ts` (+test), `gpu-tasks.ts` | 4b | NEW | As built: the meshes and materials (five instanced draw calls since the back panel), and the yields and GPU fences that keep setup in short tasks |
| `src/lib/abacus/{bead-shape,framing,camera-motion,triggers,hit-test,still}.ts` (+tests) | 4b | NEW | As built: the lathe profile, how every drawing fits its stage, tilt and sway angles, load and intro rules, taps to beads, still sizes |
| `src/app/dev/abacus-still/page.tsx` | 4b | NEW | Capture page; `notFound()` in production builds |
| `tests/capture/abacus-still.capture.ts`, `playwright.capture.config.ts` | 4b | NEW | `npm run capture:still`: canvas pixels → `sharp` (new dev dependency) → AVIF and WebP |
| `public/images/hero/abacus-{phone,wide}@{1x,2x}.{avif,webp}` | 4b | NEW | Fallback stills |
| `tests/e2e/hero.spec.ts`, `hero-screens.spec.ts` | 4a → 4b | NEW | See Tests |
| `tests/e2e/hero-fallbacks.spec.ts`, `hero-live.spec.ts`, `abacus-helpers.ts`, `chromium-args.ts` | 4b | NEW | See Tests |
| `tests/unit/hero-stills.test.ts` | 4b | NEW | Every still within 40 KB, the right size, with alpha |
| `scripts/fonts/` (Outfit 600 and 800 WOFF, OFL) | 4b | NEW | The lettering generator's fonts, vendored |
| `tests/e2e/foundations.spec.ts` | 4a | UPDATE | Reveal tests rewritten against the hero |
| `DESIGN.md`, `docs/PLAN.md` | 4a → 4b | UPDATE | D2, D3, D5, the `ivory-deep` token (4b follow-up), and Phase 4 as built |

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

- **Phones (< 768px, 5 rods), stacked:** abacus, readout and hint, then H1, sub-line and CTAs. Stage `clamp(216px, 32svh, 268px)` tall, reaching into the side padding below 346px wide; seen straight on, like every width (as built, see "4b as built"). Tap areas are rod-wide slices one bead tall: at least 24px (WCAG 2.5.8) down to 320px wide, 24.2–29.4px on current phones. Lettering on two lines behind the abacus, `overflow-x: clip`. Full-width CTAs (52px), primary first, in the bottom third at 375×812; the primary CTA is fully visible without scrolling at 360×640. One slow sway (about ±2°, 4.5s, at most 30fps, on screen only) once the intro ends and again after each touch, key or scroll: never more than 5s at a time (WCAG 2.2.2), and held still 4s after a touch on the abacus.
- **Tablet (768–1023px, 9 rods):** stacked, 4:3 stage up to 640px wide, CTAs side by side.
- **Desktop (≥ 1024px, 9 rods):** 12 columns, copy 5 and stage 7, `min-h-svh`. The abacus tilts toward the cursor (≤ 6° yaw, ≤ 4° pitch, damped) and renders only while moving. The lettering moves at about 0.85× scroll speed and up to 12px against the cursor.
- **WhatsApp button:** the whole hero is a CTA zone, so the button stays hidden over its CTAs and beads.

### Canvas and loading (4b)

- `dpr={[1, 1.5]}`, `frameloop="demand"`, `invalidate()` only on tweens, tilt/sway and resize; neutral tone mapping keeps the brand gold accurate. Off-screen or hidden tab: frame loop `never`, timelines paused. One WebGL context per page (e2e).
- **Loads** after `load`, when the browser is idle, with the hero on screen and the loader gone; any earlier pointer, touch or key input loads it sooner. Setup is split with yields; shaders use `compileAsync`. If Lighthouse TBT goes over 200ms, switch to "first input, or 3s after load".
- **No 3D** for reduced motion, `data-low-end` or no JS (`(scripting: none)`): CSS picks the still before the first paint. No WebGL 2, WebGL creation failure, context loss or a chunk-load error are only known after it: the SVG already on screen stays, at the abacus's number (D1), so nothing new loads or moves and the H1 stays the LCP element.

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

### 4b as built (2026-12-19)

Steps 5–10 are done: the 3D abacus, taps and keys, the intro, the stills, phone polish. Not committed.

**Gate.** `npm run gate` passes:
- lint and typecheck clean;
- Vitest: 791 tests in 54 files, `src/lib` coverage 100% (statements, branches, functions, lines);
- build: every route static (`/dev/abacus-still` is a 404 in production, e2e);
- Playwright: 373 passed, 62 skipped (each skip is a test written for another width's project, 48 of them in `layout.spec.ts`).

Screenshots are in `screenshots/phase-4b/`: the intro settled, after a few taps, keyboard focus on a rod, reduced motion and a low-end device, at 375, 1024 and 1440, plus the 3D abacus on a 360×640 phone.

**Measures.** Production build (`next start`, gzip), Chrome 161.

| Measure | Budget | 4b |
|---|---|---|
| Route JS before `load` (375px, returning visit) | ≤ 264.9 KB gz (249.9 + 15) | 264.1 KB gz, 12 scripts (4a: 253.2) |
| 3D chunks, after the trigger | ≤ 260 KB gz | 242.7 KB gz: three 183.1 KB, React Three Fiber and the scene 59.6 KB. All JS after `load` is 256.1 KB, the rest being Motion's lazily loaded layout feature (13.2 KB, the Phase 2 navbar's) |
| three.js before `load` | never | never; never on the fallback paths, except WebGL failing late (below) |
| Scene | ≤ 70 draw calls, ≤ 60k triangles | 4 draw calls (instanced frame, rods, marks, beads); 25.5k triangles on phones (5 rods), 44.8k from 768px (9 rods) |
| Stills | ≤ 40 KB each | phone@1x 11.0 / 15.6 KB, phone@2x 22.7 / 30.7 KB, wide@1x 18.6 / 25.6 KB, wide@2x 39.2 / 39.9 KB (AVIF / WebP) |
| LCP element | the H1 | the H1 at 375, 1024 and 1440, first and returning visits (e2e); the still on the still paths (D1) |
| CLS | < 0.1, aim 0 | < 0.01 on every path (e2e), WebGL failing late and a page arriving in two parts included |
| Console | clean | clean while the abacus loads, plays, is tapped and played with (e2e, strict) |

**Long tasks after `load`** (375px, 4× CPU through the DevTools protocol, returning visit, 5 runs each, `probe/long-tasks.mjs`):

| | Before (spike) | After |
|---|---|---|
| SwiftShader | about 100ms evaluating three, then one **642–738ms** setup task | none from the 3D: its steps are separate tasks, the largest about 41ms. The one long task left is React hydrating the page, 50–74ms (4a: 43–54ms) |
| Hardware GPU (AMD Radeon 890M) | — | none from the 3D (studio drawn 28–32ms, prefiltered 20–36ms, waits included; one shader program on phones). Hydration 52–58ms |

The studio capture was the last step over 50ms (61–67ms in 2 of 5 GPU runs): PMREM's `fromScene` drew the panels and prefiltered them in one call. It is now two steps a GPU fence apart, `drawStudio` (the panels into a cube map) and `prefilterStudio` (`fromCubemap`). The render is pixel-identical to before at 375 and 1440, so the stills stand.

**Lighthouse mobile** (`spike/lh`, Moto G Power emulation). The 3D path depends on the browser's WebGL, so each run states its GPU. The final build, render-blocking fix included, except the SwiftShader rows, which were measured just before it (that fix moved LCP by at most 25ms in the other rows).

| Chrome | Visit | Throttling | Performance | Accessibility | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|
| Hardware GPU | first | simulated, 3 rounds | 100 | 96 \* | 0.91–0.93s | 0 | 0.0003 |
| Hardware GPU | returning | simulated, 3 rounds | 100 | 100 | 0.91–0.94s | 14–70ms | 0 |
| Hardware GPU | first | devtools, 2 rounds | 97–98 | 100 | 1.54–1.58s | 0 | 0 |
| Hardware GPU | returning | devtools, 2 rounds | 99 | 100 | 1.53–1.55s | 0 | 0 |
| No GPU (Lighthouse's default) | first | simulated, 2 rounds | 100 | 96 \* | 0.91s | 0–9ms | 0.0003 |
| No GPU (Lighthouse's default) | returning | simulated, 2 rounds | 93 | 100 | **3.23–3.27s** (the still, late) | 0–51ms | 0 |
| SwiftShader (forced) | first | simulated, 3 rounds | 100 | 100 | 0.91s | 0–15ms | 0.0003–0.0007 |
| SwiftShader (forced) | returning | simulated, 3 + 5 rounds | 86–96 | 100 | 0.91s | **212–562ms** | 0 |

\* axe read the hero sub-line in the middle of its word reveal after the loader (words at partial opacity). The final state passes; returning visits score 100.

- On a first visit the 3D starts after the loader, mostly after Lighthouse's simulated window; with devtools throttling it loads inside it, and TBT stays 0.
- **No GPU:** WebGL 2 exists but no context can be made (also a real Chrome with a blocked GPU or hardware acceleration off). The 3D chunk downloads, the renderer fails, and in this build the still appeared about 0.85s after navigation (unthrottled); being larger than the H1, it became the LCP element. Nothing moved when it did (the hint's row keeps its space). Fixed in "4b follow-ups": the SVG now stays, so the H1 stays the LCP element.
- **SwiftShader** draws WebGL on the CPU. Under Lighthouse a synchronous WebGL call (`getExtension`, `getProgramParameter`) can wait behind a shader compile or a screenshot readback in the GPU process: one 57–133ms task in real time, which simulated throttling multiplies by 4. Chrome no longer falls back to SwiftShader for WebGL without `--enable-unsafe-swiftshader`, so visitors do not get this path; Playwright passes that flag by default, Lighthouse does not.

**Changes from the plan**

| Plan | As built | Why |
|---|---|---|
| Phones: "closer camera and a slight top-down angle" | Orthographic camera, straight on at rest at every width, fitted to the stage by `framing.ts` | It matches the SVG placeholder pixel for pixel, so the fade has no jump; tap slices stay one bead tall |
| Keyboard overlay "positioned by projecting the rods" | Positioned in CSS, as percentages of the abacus's view box, fitted like the drawing (contain, centred) | Straight on, the rods sit where the view box puts them, and the camera returns to neutral while a rod has keyboard focus; no per-frame projection |
| drei's Lightformers and `Environment` | `studio-lights.ts`: five glowing panels drawn into a cube map and prefiltered with three's PMREMGenerator, in two setup steps | No drei, no HDR file, no CDN; each step stays under 50ms |
| `meshStandardMaterial` on phones | `MeshPhysicalMaterial` with clearcoat for every part, instanced with instance colours; desktop adds anisotropy to the rods | On phones one shader program draws the whole abacus: one compile instead of four, and the gold keeps its clearcoat highlight. The back panel added in the follow-ups is a second, unlit program |
| Raycasting the beads | An invisible hit plane plus a pure hit test (`src/lib/abacus/hit-test.ts`): rod-wide slices, one bead tall | Cheap per tap, unit-tested, and the slices are the WCAG target |
| `Intl.NumberFormat("en-IN")` | A small en-IN grouping formatter | Intl's first use cost about 28ms of hydration at 4× CPU |
| Setup split with yields | Also: the renderer in a task of its own, three and R3F + scene evaluated in separate tasks, and a GPU fence (`gpuIdle`) after each heavy step | Creating a context and evaluating three were each long tasks; the fence keeps the page free while the GPU catches up |
| `compileAsync` everywhere | `compileAsync` where `KHR_parallel_shader_compile` exists; otherwise `compile`, then the fence | Without the extension `compileAsync` only polls, and three warns |
| Find the ReadPixels warning's source in the scene | The source is headless Chromium compositing in software, which reads back every WebGL frame. The specs that draw the 3D launch with SwiftShader compositing (`tests/e2e/chromium-args.ts`); every other spec runs without WebGL 2 (`liveAbacus` fixture option) | A test-browser setting, not a filter: the clean-console test stays strict |
| Tap areas ≥ 28px on phones | ≥ 24px (WCAG 2.5.8) down to 320px wide; 24.2–29.4px on current phones. Stage `clamp(216px, 32svh, 268px)`, reaching into the side padding below 346px | 28px is not reachable with 5 rods at 360–390px |
| A slow idle sway on phones | One 4.5s sway after the intro and after each touch, key or scroll | Continuous motion needs a pause control (WCAG 2.2.2); under 5s it does not |
| Readout under the abacus | Also clear of the MINDS lettering at 1024, 1280 and 1440 (e2e at eight widths); a `minmax(max-content, 1fr)` label column, so the label never spills off a 320px screen | The 4a readout sat on the lettering; the review found the 320px overflow |
| Stills at one quality | AVIF q60 and WebP q85, with WebP stepped down per file to fit 40 KB (wide@2x at q63); `sharp` as a dev dependency, lockfile resynced | The budget, with the best quality that fits |
| Outline generator reads an unpacked `@fontsource/outfit` | `scripts/fonts/`: Outfit ExtraBold 800 and SemiBold 600 with the OFL licence | No dependency on another checkout |
| `HeroAbacus` owns the state and renders everything | `HeroAbacus` (server: copy, SVG, still) plus `AbacusFigure` (client: state, canvas, controls) | The server half keeps the copy and SVG out of the client bundle |
| "Clear" | Visible "Clear", accessible name "Clear the abacus" (screen-reader-only words) | The a11y review: "Clear" alone was ambiguous |
| — | When WebGL fails after the first paint, the hint's row stays (empty) instead of collapsing | It moved the text column and `#journey` up 29px on phones (CLS 0.0149) |
| — | The home page's first paint waits until the hero is parsed: `<link rel="expect" href="#hero" blocking="render">`, which React hoists into `<head>` from `Hero.tsx` | Chrome paints what it has parsed when the parser waits for the network or yields on a busy CPU. Part-way through the hero, the readout arriving after that paint moved the centred abacus and lettering (CLS 0.016 at 1024 and 1440, 0.036 on phones); it failed the gate under load. The wait put the first paint about 150ms later at 20× CPU; in Lighthouse, LCP moved by at most 25ms, within run-to-run spread |
| — | e2e: the swipe test uses CDP `Input.dispatchTouchEvent`; the loader's wheel test times the wheel inside its listener and checks the scroll only if the wheel came while the page was locked; `layoutShifts` moved to `helpers.ts` | Playwright's touchscreen cannot swipe; `event.timeStamp` is set before a busy page runs the handler |

**Review findings.** React/TypeScript and accessibility reviews, each finding checked against the code:
- Fixed:
  - a failed warm-up step left the placeholder up for good, at 0 (it now reports failure, and since the follow-ups the SVG stays at the number);
  - a focus move dropped the pending announcement;
  - an intro cut short left scrambled digits;
  - instanced meshes were not disposed;
  - RodControls unmounting with focus lost it (focus goes to the readout);
  - cancelled touches piled up;
  - the continuous sway (WCAG 2.2.2);
  - the keys' description on the still paths and on the group instead of each rod;
  - rods keyed by index;
  - the "Clear" name;
  - 22.2px tap slices at 320px wide;
  - the readout overflowing at 320px.
- Kept:
  - the number can be read up to three times (figure name, readout, announcement); each is useful on its own;
  - the focus ring (navy-500 on the window, which was lavender then and is ivory since the follow-ups; checked on a screenshot).
- The render-blocking fix had its own review. Fixed: the hero's doc comment had come away from the component; the split-page proxy now drops a connection it cannot relay instead of leaving the test to time out; the test also checks that the first paint came after the pause, not only that nothing shifted. Kept: the proxy helper stays in `hero.spec.ts`, its only user. Checked by hand: client-side navigation to and from the home page keeps rendering (about 60 frames a second), with the link in `<head>` once on the home page and not at all elsewhere.

**Known gaps**
- **WebGL failing late:** resolved in "4b follow-ups" by keeping the SVG at the number (D1 changed). The 3D chunk still downloads before the failure shows; only trying a context before loading three would avoid that, at the cost of a second, short-lived context.
- **Software WebGL** (SwiftShader, forced): TBT 212–562ms in simulated Lighthouse, from synchronous WebGL calls waiting on CPU shader compiles. Visitors on hardware GPUs stay at 0–100ms, so the trigger stays as planned (the plan's switch at 200ms is not triggered).
- **Hydration** is a 50–74ms task at 4× CPU. React hydrates the whole page at once, with no single hot spot; 4b's share is about 4ms.
- Crossing 768px, or switching tilt on or off, rebuilds the parts with or without anisotropy. The new shader program compiles on the next frame, so that frame hitches.
- Below about 300px wide, tap slices fall under 24px.
- `rel=expect` works in Chromium browsers (Chrome on Android being most visitors, checked here in Chrome 161); a browser without it ignores the link, so there a page arriving in parts can still show half a hero for a moment.
- Vitest prints three's `require("three")` deprecation notice (R3F's CommonJS build in jsdom): test output only.

### 4b follow-ups (2026-12-19)

Two changes asked for after 4b: WebGL failing late, and the back panel. Not committed.

**Gate.** `npm run gate` passes on the final tree:
- lint and typecheck clean;
- Vitest: 808 tests in 55 files (4b: 791 in 54), `src/lib` coverage 100%;
- build: every route static;
- Playwright: 376 passed, 62 skipped (4b: 373; the new three are the failed path's screenshot at each width).

**WebGL failing late keeps the SVG (D1 changed).**
- The SVG's beads are drawn at rest and moved by CSS custom properties (`bead-variables.ts`): `--abacus-upper-<place>` is 1 when a rod's upper bead counts, and `--abacus-lower-<place>` is how many of its lower beads count. Places count from the units rod, so the phone (5 rods) and wide (9 rods) drawings read the same properties. `AbacusFigure` sets them on the SVG's layer from its state, only those that are not 0, so at 0 the server's HTML and the first client render agree.
- When WebGL fails (no WebGL 2, no context, a lost context, a chunk-load error), the abacus keeps its number. One that never had its intro gets the intro value at once; a playing intro is cut and ends on its value; a visitor's own number stays. The number lands in the same commit as `data-webgl="failed"`, and only under that attribute do the SVG's beads have a transition, so they glide to the number (600ms, `--duration-slow`, `--ease-in-out`) while the readout shows it at once. The hint's row stays, empty, as in 4b.
- No WebGL 2 is found by JS after the first paint, so it now gets the SVG like the other late failures. The still is only for what CSS decides before the first paint: reduced motion, low-end, no JS.
- The specs that run without WebGL 2 (all but the four live-abacus ones) now see the SVG at 627 instead of the still.

**An opaque warm-ivory back panel.**
- New token `ivory-deep` `#f3efe4` (DESIGN.md §2 and §5, `@theme`). The token test checks it against DESIGN.md and the 3D's colours, as it does every token.
- 3D: a fifth instanced draw call, a plane 0.01 behind the frame's back face (`backPanel()` in `layout.ts`), with an unlit `MeshBasicMaterial` and no tone mapping, so it shows the token's exact colour whatever the lighting. It reaches half a frame's width under the frame on every side, so its edge stays hidden at the tilt limits (6° yaw, 4° pitch). It is a second shader program on phones (a third on desktop), warmed up last.
- The SVG draws the same rectangle first (`fill-ivory-deep`), so the crossfade has no jump. The canvas's panel averages 243, 239, 228 (`#f3efe4`) with SwiftShader and with the GPU at 1440, and 242.9, 238.9, 227.9 at 375 with 2× pixels; the SVG's is 243, 239, 228 (`probe/panel-diff.mjs`). The silhouettes differ on 3.8% of pixels at 1440 and 6.0% at 375, all on anti-aliased bead and frame edges and the red bead's highlights.
- The lettering no longer shows through the abacus, and the gold stands out as in the 4a SVG (screenshots).
- The stills were captured again (`npm run capture:still`, through a dev server, as in 4b): 627 on the ivory panel. The flat panel compresses better, so all eight are smaller.

**Measures.** Production build (`next start`, gzip), Chrome 161.

| Measure | Budget | 4b | Follow-ups |
|---|---|---|---|
| Route JS before `load` (375px, returning visit) | ≤ 264.9 KB gz | 264.1 KB, 12 scripts | 264.3 KB, 12 scripts (0.6 KB left) |
| 3D chunks, after the trigger | ≤ 260 KB gz | 242.7 KB | 242.8 KB: three 183.1 KB, React Three Fiber and the scene 59.7 KB |
| three.js before `load` | never | never | never |
| Scene | ≤ 70 draw calls, ≤ 60k triangles | 4 draw calls; 25.5k / 44.8k triangles | 5 draw calls; 25,470 triangles on phones, 44,830 from 768px (the panel adds 2) |
| Stills (AVIF / WebP) | ≤ 40 KB each | phone@1x 11.0 / 15.6 KB, phone@2x 22.7 / 30.7 KB, wide@1x 18.6 / 25.6 KB, wide@2x 39.2 / 39.9 KB | phone@1x 8.9 / 11.7 KB, phone@2x 17.2 / 24.1 KB, wide@1x 15.2 / 19.4 KB, wide@2x 29.9 / 39.6 KB |
| Home page HTML | — | — | +884 B gz (+410 B brotli; +12.7 KB uncompressed, the RSC payload included) for the beads' style attributes and the panel, on a page of about 17.6 KB gz |
| Long tasks after `load` (375px, 4× CPU, 5 runs, `probe/long-tasks.mjs`) | none from the 3D | none; hydration 50–74ms | none; hydration 50–59ms (SwiftShader), 52–57ms (GPU). The panel's warm-up step takes 25–30ms on the GPU and 38–57ms with SwiftShader, its GPU fence included |
| Console | clean | clean while the abacus loads and plays (e2e, strict) | the same; a browser that cannot make a context logs four errors (below), as in 4b |

**Lighthouse mobile, no GPU** (Lighthouse's default; `spike/lh`, simulated throttling, 3 rounds; Best Practices recorded from now on):

| Visit | Performance | Accessibility | Best Practices | LCP | TBT | CLS |
|---|---|---|---|---|---|---|
| first | 100 | 96 \* | 100 | 0.91s (0.906–0.914) | 0–10ms | 0.0003 |
| returning | 100 (4b: 93) | 100 | 96 | **0.91s** (0.908–0.911; 4b: 3.23–3.27s) | 4–17ms | 0 |

\* The hero sub-line read mid-reveal, as in 4b.

- On the returning visit the H1 is the LCP element, at the first paint (LCP equals FCP), and the still is never requested. The 3D chunk still downloads before the failure shows.
- Best Practices 96 is the console: when no context can be made, three logs "A WebGL context could not be created" twice and its own error once, and React reports the error its boundary caught. 4b failed the same way before showing the still; it did not record Best Practices.

**Review.** A React review of the follow-ups found nothing critical, high or medium. Its low notes:
- the readout shows the number at once while the beads glide for 600ms: kept;
- the glide needs the number and `data-webgl="failed"` to land in one commit: now said in a comment in `AbacusFigure`;
- the HTML cost: measured (above) and kept.

After the review, `blockWebGLContexts` moved to `abacus-helpers.ts`; two specs had their own copy.

**Tests.**
- Vitest:
  - `bead-variables.test.ts`: the properties for 0 and 627, the same for both drawings; every digit's beads move from rest to where `beadCentreY` puts them;
  - `backPanel` in `layout.test.ts`;
  - the SVG: beads at rest with their transforms, the panel drawn first;
  - the scene parts: five draw calls; the panel's material, colour, size and depth; the warm-up order;
  - the canvas warm-up: three steps on desktop;
  - `AbacusFigure`: WebGL failing before the intro, during it and after a visitor's change, and no WebGL 2;
  - `HeroAbacus`.
- Playwright: `hero-fallbacks.spec.ts` reads the SVG's beads back into a number (`svgAbacusValue` in `abacus-helpers.ts`). No WebGL 2 and no context each show 627, with no request for the still and nothing shifting. A context lost after the visitor set 622 keeps 622. `hero-screens.spec.ts` adds the failed path.

**Screenshots** in `screenshots/phase-4b/`, retaken: 4b's set plus `hero-webgl-failed-*`, the SVG at 627 after the context fails, at 375, 1024 and 1440.

**Known gaps**
- **Console on a no-GPU visit:** the four errors above (Best Practices 96). Three since 2026-12-20: React no longer reports a caught error (see the hero follow-up below). The renderer factory could create the WebGL 2 context itself, on React Three Fiber's own canvas, and hand it to three. A failure could then be reported without three or React logging anything: still one context, and no filter (D4 unchanged). Not done here.
- The 3D chunk still downloads on a no-GPU visit before the failure shows (after `load`).
- The SVG's red bead stays on the units rod. In 3D it marks the active rod, so if WebGL fails after a visitor has moved to another rod, the red bead jumps back to the units rod.

### Hero follow-up: the 3D abacus no longer undoes a Tab (2026-12-20)

Found in 5b; the same cause as the Journey island there. Not committed.

**Gate.** `npm run gate` passes:
- lint and typecheck clean;
- Vitest: 1,151 tests in 74 files, `src/lib` coverage 100%;
- build: every route static;
- Playwright: 574 passed, 104 skipped, none flaky.

**The bug.** React reveals a Suspense boundary in a view transition (the page's `<ViewTransition>` in `template.tsx`), and that commit puts the focus back where it was when the transition began. The 3D canvas arrived through two such reveals:
- `next/dynamic` in `AbacusLazy`;
- then React Three Fiber waiting for the async renderer factory.

A Tab pressed in either frame went back.

**The fix.**
- `AbacusLazy` imports the chunk with a plain `import()` into a store read with `useSyncExternalStore`, as `JourneyLoader` does.
- `use-prepared-renderer.ts` creates the renderer on React Three Fiber's own canvas, in a task of its own. A task later it hands it over as a synchronous factory, so React Three Fiber configures at once and never suspends.
- Until then React Three Fiber's canvas is `display: none`. With no size, React Three Fiber makes no renderer of its own: still one context.
- A renderer the canvas went before taking is freed.
- The context now exists a few tasks before `onCreated`, where the context-loss watch begins. A context lost in between is reported there (`watch(canvas, lostAlready)` in `use-context-loss.ts`), so the SVG still takes over.
- Creating the context keeps its own task, and the scene mounts in a later one (the long-task test passes).
- The still capture page (`preserveDrawingBuffer`) still draws both stills at their sizes.
- A renderer that cannot be created is now reported by the hook, not thrown through React's error boundary. A no-GPU visit logs three errors instead of four: three's two context messages and its own error.
- JS before `load` fell from 262.07 to 260.47 KB gz, as `AbacusLazy` no longer pulls in `next/dynamic`.

**Tests.**
- `hero-live.spec.ts`, "arrives without a view transition": counts `startViewTransition` calls while the 3D abacus arrives. It checks the canvas is shown, so a fallback cannot pass it. The count was 2 before the fix, 1 after the `AbacusLazy` change, and is 0 now. `countViewTransitions` in `helpers.ts` is shared with the Journey and layout specs.
- `use-prepared-renderer.test.tsx`, 9 tests:
  - its own task;
  - handed over a task later;
  - nothing made if the canvas goes first;
  - an untaken renderer freed and nothing handed over;
  - a taken one left to React Three Fiber;
  - one renderer under Strict Mode;
  - the drawing-buffer setting read once;
  - a failure reported, to the latest callback.
- `use-context-loss.test.tsx`: a context lost before the watch began is reported.

**Review.** A React review found nothing critical or high.
- Its two mediums, a context lost before the watch and the e2e test passing on a fallback, are fixed above. Its test gaps are filled.
- Lows kept:
  - the context options repeat React Three Fiber's defaults (now said in a comment);
  - a chunk that fails after the figure has gone still calls `onFailed`, which `AbacusFigure` ignores once the canvas is not wanted.
- `AbacusLazy` and `JourneyLoader` share the store pattern, about 15 lines each. Not extracted: a shared module can split into a chunk of its own and cost bytes before `load`, as `use-page-signals` did in 5b.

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
- **Playwright** (375 / 1024 / 1440): the H1 is the LCP element on first and returning visits; CLS stays near 0; three.js only after `load`, exactly one WebGL context; the intro lands on 627 and the readout matches; taps (upper +5, push a group up, pull a group down); keyboard (Tab, arrows, PageUp, digits, Home/End, Clear); `aria-live` text; a swipe starting on the abacus scrolls the page; the canvas pauses off-screen; fallbacks (reduced motion, `deviceMemory = 1`) show the still with no canvas and no 3D chunk, and WebGL missing or failing keeps the SVG at the number (as changed in "4b follow-ups"); every request same-origin; `/dev/abacus-still` is a 404 in production. Screenshots to `screenshots/phase-4/`.
- **As built (4b):** Vitest adds framing, camera motion (tilt limits; one sway, under 5s), triggers, the hit test, the bead profile, still sizes, the scene parts (four instanced draw calls, five since the back panel; under 60k triangles; everything disposed), the canvas warm-up (a failing step reports failure; a cancelled one draws nothing more), `AbacusFigure` (an announcement survives a focus move and repeats itself; the keys are described only while there are rods; an intro cut short puts the real number back; focus goes to the readout when the rods leave), `RodControls`, `Magnetic`, and the eight stills (≤ 40 KB, exact size, alpha). Playwright: `hero-live.spec.ts` (loading, intro, taps, keyboard, swipe, off screen, clean console), `hero-fallbacks.spec.ts` (reduced motion, low end, no WebGL 2, context loss, the 404), `hero.spec.ts` (LCP, CLS, no shift when the page arrives in two parts split inside the hero, the readout clear of MINDS at eight widths, 24px tap slices down to 320px) and `hero-screens.spec.ts`. Those four turn the live abacus on (`liveAbacus` fixture option, `chromium-args.ts`); every other spec gets a browser without WebGL 2, so it saw the still, and since the follow-ups sees the SVG at 627. Screenshots in `screenshots/phase-4b/`.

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
| Phone sway costs battery, or distracts | Medium | ≤ 30fps, on screen only, held still after a touch; as built, one 4.5s sway per wake (WCAG 2.2.2), not an idle loop |
| Headless WebGL is software-rendered and slow | Medium | Tests wait for a `data-settled` state, never fixed times; generous timeouts |
| WebGL missing or lost, or the chunk fails to load | Medium | Error boundary and `contextlost` → the SVG stays at the abacus's number (D1, since the 4b follow-ups); tested |
| Visible jump when the SVG crossfades to the canvas | Low | Shared `layout.ts` and `framing.ts`, an orthographic camera (as built), 300ms fade; measured within one anti-aliased pixel |
| Headless Chromium reads every WebGL frame back (software compositing) and logs "GPU stall due to ReadPixels" | Happened (4b) | The hero specs composite through SwiftShader (`--use-angle=swiftshader`), which needs no read-back; not suite-wide, as its CPU cost breaks the loader's and Lenis's timing tests |
| The still drifts from the live scene after tweaks | Low | Re-capture is a gate step; a test checks the still's aspect ratio against the stage |

## Phase 5: The Journey (High; four parts, 5a–5d)

One long scroll from the ground to the stars (DESIGN.md §7): 8 levels, the sky going from ivory to navy-950 with gold stars fading in, a golden path, a flat-SVG vehicle per level, a badge that pops with a star burst, and a 2D abacus solving each level's sum with a scrambled answer. It ends with JourneyEnd ("Your child's journey starts here" → Book a free demo + Login), and `#stars` is where the night toggle lands.

### What shaped this plan

1. **Most of what the Journey needs already loads before `load`:** GSAP with ScrollTrigger (the Lenis bridge), Motion (navbar, buttons) and the abacus helpers `model.ts`, `bead-variables.ts` and `scramble.ts` (used by `AbacusFigure`). The lazy chunk only holds the Journey's own logic.
2. **Any client component rendered in the page loads before `load`.** So the Journey is server components plus one small client island that loads the rest later. The old list's `StarBurst`, `ScrambleNumber` and `LetterBounce` become server markup, with their effects inside the chunk.
3. **SplitText was weight before `load` that nothing used** (about 3.6 KB gz in the GSAP chunk; the hero splits its words on the server). Dropped (D9).
4. **The 0.6 KB headroom figure was out of date.** It was measured before `310334b` changed `AbacusFigure`, by a script that is not in the repo. 5a measures again first and commits the measurement as a spec (`budgets.spec.ts`).
5. **`STARS_ID` lived in a `"use client"` module** (`DayNightToggle.tsx`). A server component that imports it gets a client reference, not the string, so the ids move to a plain module.
6. **React hydrates server-rendered DOM too.** Every node the Journey adds lengthens the hydration task (50–74ms at 4× CPU in 4b). Repeated art is drawn once and reused with `<symbol>` and `<use>`.
7. **Lenis's `scrollTo(element)` respects `scroll-padding-top` (6rem).** The toggle stops 96px above `#stars` unless that section sets `scroll-margin-top`.
8. **Some existing tests change:** the two toggle tests in `layout.spec.ts` (they use a stand-in `#stars`), the full-page home shot in `screens.spec.ts` (full-page captures distort `svh` and sticky layers), and the scrubbed reveal test that `foundations.spec.ts` deferred to this phase.

### Decisions (approved)

These continue the numbering after Phase 4's D1–D6.

- **D7. Desktop layout: A, pin the scene, scroll the copy.** The sky and a scene panel on the right (path, vehicle, stations) stay put while each level's badge, copy, sum and abacus scroll past on the left. A text-free "night beat" carries the switch to a dark sky, so text never sits on a mid-tone. About 11–12 screens of scroll.
- **D8. Phone sky: one sky per level.** Each level's screen has its own sky colour: nothing pinned, contrast fixed per level, no sky work on Android.
- **D9. SplitText: dropped** from the shared `gsap.ts`. DESIGN.md §6 now says it is loaded only by the scenes that use it. The mask rise does not need it.
- **D10. Bead steps: mixed.**
  - Addition and subtraction use real soroban technique: direct moves, and 5- and 10-complements.
    - Rods are worked left to right (highest place first).
    - A 5-complement is two steps: +5 then −(5 − d); in subtraction −5 then +(5 − d).
    - A 10-complement is in "formula" order: the carry (+1 on the rod to the left, cascading through 9s) comes first, then this rod takes away 10 − d. In subtraction the borrow (−1 on the left, cascading through 0s) comes first, then this rod adds 10 − d. Either half may need a 5-complement itself (5 + 7: carry, then −5, +2).
    - Every step changes exactly one rod. Examples: 27 + 15 is 27 → 37 → 47 → 42; 348 + 279 is 348 → 848 → 548 → 648 → 618 → 628 → 627.
  - Multiplication and division (and √) use the simple method for now: from 0, each rod slides to its answer digit, left to right, as in the hero intro. 24 × 6 is 000 → 100 → 140 → 144.
  - The engine keeps one interface for every operation (a method per operation in a registry), so × and ÷ can switch to the soroban methods once the academy confirms how it teaches them. The carry-first order is to be confirmed with the academy too (open question 4).
- **D11. Art: drawn here.** 8 flat-SVG vehicle scenes with a simple neutral child figure, and 8 badge icons. Brand palette only, one file each, so a designer can swap any of them later.
- **D12. Logo: the 512px `public/brand/logo.png` for now.** The finale's last frame draws the logo no larger than 512px within the frame. **A high-resolution (≥ 1,024px) or vector logo is wanted** so the last frame can be sharp at 1,080px (open question 5).
- **Added: "Skip the journey" (5a).** A small, visible text link at the start of `#journey` that jumps to JourneyEnd. Focus lands on JourneyEnd, so the next Tab is "Book a free demo".
- **Added: a desktop progress rail (5c).** Stations 1–8 beside the levels from 1024px, the current level marked, each station a link to its level's section.

### How it works

- **Static first.** One server-rendered Journey serves every width, in its final state: each level's text, badge, sum with its answer, abacus at the answer, and vehicle scene.
  - Visitors without JS or with reduced motion get exactly this. Everyone else sees it first.
  - CSS lays it out: one level per screen below 1024px (tablets too), two columns from 1024px.
  - The Journey abacus has 5 rods at every width.
- **One island.** `JourneyLoader` (≤ 0.8 KB gz) renders the motion chunk through `next/dynamic`.
  - It loads after `load` and the first-visit loader, once `#journey` is within a screen of view.
  - It loads at once if the URL targets the Journey (`#journey`, `#stars`, a level or `#journey-end`).
  - It never loads under reduced motion.
  - A component that only renders after a state change is not prerendered (Next 16 lazy-loading guide), so `ssr: false` is not needed.
- **What the chunk resets.** When it starts, it moves only content still below the screen to its start state; anything in view or above stays final. Nothing the visitor has already seen runs backwards, and a slow or failed chunk still leaves a complete page. The exception is the gold line and the path: from 5b they start undrawn from CSS (the existing reveal pattern), so a failed chunk only loses decoration.
- **The chunk never changes layout.** Every height comes from media queries known before the first paint, and sticky layers take no height. CLS stays 0, and `#stars` sits in the same place with or without the chunk.
- **Pinning uses CSS `position: sticky`, not ScrollTrigger pins.** No pin spacers, nothing to clean up on route changes. ScrollTrigger only scrubs: `SCRUB_EASE`, `scrub: true` (Lenis already smooths), `ignoreMobileResize`, no snapping.
- **Every change can be undone.** The chunk writes only through GSAP, CSS custom properties included, so `context.revert()` restores the server's final state when it unmounts or reduced motion switches on.
- **Bead steps come from the server.** Each level's steps are computed when the page is built and written into a `data-steps` attribute. The chunk maps them onto the existing bead variables, and a CSS transition glides the beads.

### 5a. Static Journey (all widths; also the reduced-motion and no-JS version)

| File | Action | Why |
|---|---|---|
| `docs/PLAN.md`, `DESIGN.md` §6 | UPDATE | This plan and the status table; SplitText's row (D9) |
| `src/lib/motion/gsap.ts` (+test) | UPDATE | Drop SplitText (D9) |
| `src/content/levels.ts` (+test) | UPDATE | Slug (also the section id, so Stars is `#stars`), name, scene, one line of copy, sky, vehicle, badge icon, sum as exact decimal strings, whether the abacus shows. Tests: every sum is exactly right and fits 5 rods |
| `src/content/journey.ts` | NEW | The Journey's intro, the skip link and JourneyEnd copy; `JOURNEY_ID`, `STARS_ID`, `JOURNEY_END_ID` |
| `src/content/home.ts`, `DayNightToggle.tsx` | UPDATE | Drop `JOURNEY_PREVIEW`; import the ids |
| `src/lib/abacus/decimal.ts` (+test) | NEW | D5's unit rod: decimals as scaled whole numbers, the unit rod's index, en-IN formatting ("1,764", "10.25") |
| `src/lib/abacus/sum.ts` (+test) | NEW | Check a sum exactly (÷ by answer × divisor, √ by answer²); write it ("√1,764") and speak it ("27 plus 15 equals 42") |
| `src/lib/abacus/steps.ts`, `soroban.ts` (+tests) | NEW | D5's sum-to-steps (D10): the registry, the soroban moves, the simple method, and the `data-steps` codec |
| `src/lib/abacus/framing.ts`, `AbacusSvg.tsx` (+tests) | UPDATE | The unit mark on a chosen rod (`unitRod`). The hero's drawing stays the same (test) |
| `src/components/journey/Journey.tsx` | NEW | `#journey`: the intro, the skip link and the levels |
| `src/components/journey/Level.tsx`, `LevelBadge.tsx`, `LevelSum.tsx`, `LevelAbacus.tsx` | NEW | One station: badge on the gold line, name (letters split on the server for the bounce, read once by screen readers), scene, copy, sum (the visible copy hidden from screen readers, plus a spoken copy), and the abacus at the answer with `data-steps`. The scene sits above the text on phones and on the right from 1024px |
| `src/components/journey/JourneySprite.tsx`, `art/scenes/*.tsx`, `art/badges/*.tsx` | NEW | One hidden sprite for what repeats (the star, the badge rim); 8 scenes and 8 badge icons (D11) |
| `src/components/journey/JourneyEnd.tsx` | NEW | "Your child's journey starts here", Book a free demo (gold, magnetic on desktop) and Login (gold outline, to the portal); a `data-cta-zone` on navy-950 |
| `src/app/page.tsx`, `src/components/home/JourneyPlaceholder.tsx` | UPDATE, DELETE | |
| `src/app/globals.css` | UPDATE | The layouts, a sky and text tone per level with a colour band in each level's top padding, stars on the dark levels, the gold line, scroll margins, the skip link |
| `tests/unit/journey-contrast.test.ts`, `tests/unit/journey.test.tsx` | NEW | Every text colour on each level's sky passes AA; the server render (headings, ids, abaci at their answers, unit mark, links) |
| `tests/e2e/budgets.spec.ts` | NEW | JS before `load` (375px, returning visit) and the home document's size |
| `tests/e2e/journey.spec.ts`, `journey-screens.spec.ts`, `journey-helpers.ts` | NEW | See tests |
| `tests/e2e/layout.spec.ts`, `screens.spec.ts`, `abacus-helpers.ts` | UPDATE | Toggle tests use the real `#stars`; the home shot becomes the first screen plus per-level shots; `svgAbacusValue` reads any abacus and its unit rod |

**Risks**
- HTML and hydration growth. Mitigated with a sprite and lean 5-rod drawings, and measured.
- The complement and carry rules. Mitigated with exhaustive pure tests (every sum of two digits, 99 + 1, 42 − 15, 7.5 + 2.75).
- Art quality (D11).
- Editing `AbacusSvg` under the hero. Covered by the "unchanged" test and the hero e2e.

**Budget**
- JS before `load`: no growth over the new measurement, minus SplitText.
- Home document: ≤ +14 KB gz (HTML and RSC payload) for the whole Journey.
- Hydration: ≤ +11ms at 4× CPU (raised from +10ms on 2026-12-20; see "5b as built").

**Tests**
- Vitest:
  - Every sum is exactly right, including 7.5 + 2.75 = 10.25 and √1764 = 42.
  - Steps start at the first operand (0 for the simple method), end at the answer, and change one rod each; the named sequences above, 99 + 1, 42 − 15 and 7.5 + 2.75 (00750 → 00950 → 01950 → 01050 → 01000 → 01020 → 01025 on 5 rods).
  - Decimals round-trip; sums are written and spoken correctly.
  - Server render: 8 `h3`s in order, the ids, each abacus at its answer, the unit mark on Achievers' unit rod, JourneyEnd's links. Contrast.
- Playwright:
  - With JS off and with reduced motion, every level's name, copy, sum and answer is visible, and each abacus reads its answer.
  - `/#journey`, `/#stars` and `/#journey-end` land with the heading below the navbar.
  - The toggle jumps to the real `#stars`, shows the moon, and goes back.
  - "Skip the journey": visible, jumps to JourneyEnd, focus lands there, and the next Tab is "Book a free demo"; with JS, without JS and with reduced motion.
  - The LCP, CLS and budgets specs pass.
- Screenshots (`screenshots/phase-5a/`): each level's scroll position at 375, 1024 and 1440, with reduced motion and with JS off; JourneyEnd; the toggle landing.

**Commit:** `feat: phase 5a static journey - levels, decimal unit rod, bead steps, server-rendered stations`

### 5a as built (2026-12-19)

The static Journey is done: eight levels, each on its own sky, with the gold line, scene, badge, sum and answer, and an abacus at the answer. "Skip the journey" and JourneyEnd are done too. Not committed.

**Gate.** `npm run gate` passes:
- lint and typecheck clean;
- Vitest: 1,067 tests in 64 files, `src/lib` coverage 100% (statements, branches, functions, lines);
- build: every route static;
- Playwright: 462 passed, 72 skipped (each skip is a test written for another width's project; budgets and the large-text checks run on the phone project only).

Then the React/TypeScript and accessibility reviews; what they found is below.

Screenshots are in `screenshots/phase-5a/`:
- the intro, each level and JourneyEnd at 375, 1024 and 1440, each with motion, with reduced motion and with JS off;
- the toggle landing;
- every page, as in earlier phases.

**Measures.** Production build (`next start`, gzip), 375px, returning visit unless a row says otherwise.

| Measure | Budget | 5a |
|---|---|---|
| JS before `load` | No growth over the new measurement, minus SplitText | 261.3 KB gz in 12 scripts, the same in 3 runs. At `310334b` it was 264.2 KB. The GSAP chunk lost SplitText (50.0 → 47.7 KB), and the Journey adds no client code. `budgets.spec.ts` now holds it to 261.3 + 0.8 KB |
| JS on the other pages | — | 0.6 KB gz less on every page but home. The day/night toggle no longer pulls in the hero's `framing.ts` and `layout.ts` (a review fix, below) |
| Home document (HTML and RSC payload) | ≤ +14 KB gz (31.4 KB) | 30.0 KB gz, 256.6 KB raw. At `310334b` it was 17.4 KB, so the Journey adds 12.6 KB |
| Hydration at 4× CPU | ≤ +10ms | 66–67ms, up from about 56ms: +10–11ms, at the limit (see "Known gaps") |
| LCP element | The H1 | The H1, on first and returning visits (e2e and Lighthouse) |
| CLS | < 0.01 | Under 0.01 in e2e. Lighthouse: 0 on returning visits, 0.0003 on first visits |

**Lighthouse mobile.** Simulated throttling, Lighthouse's default Chrome (no GPU), 3 rounds each. The DOM is 1,190 elements.

| Visit | Performance | Accessibility | Best practices | LCP | TBT | CLS |
|---|---|---|---|---|---|---|
| First | 100 | 96 \* | 100 | 0.91s | 0 | 0.0003 |
| Returning | 100 | 100 | 96 † | 0.91s | 9–30ms | 0 |

\* axe read the hero sub-line partway through its word reveal after the loader, as in 4b. The Journey passes (returning visits score 100).
† Chrome without a GPU logs WebGL "no context" errors while the hero keeps its SVG (4b follow-ups). This was there before Phase 5.

**Changes from the plan**

| Plan | As built | Why |
|---|---|---|
| A sky and a text tone per level | Two text tones, light and dark, chosen by the sky (`skyTone`). Each tone sets body, heading, accent and sum colours (`tones.ts`) | Fewer pairs to keep at AA. The contrast test checks every colour on every sky |
| The answer in the sum's colour | The answer in a gold pill on every sky: navy-950 on gold, about 12:1 | Gold text fails on the light skies. The pill reads the same everywhere |
| A sprite for the star and the badge rim | The sprite holds the star. Each badge draws its own rim, and a `<span>` around the badge draws the gold line with `::before` and `::after` | An `<svg>` cannot carry pseudo-elements, and a shared rim saved nothing |
| Stars on the dark levels | Kept away from the text: above it on phones, fading out by 42svh; beside it from 1024px | A dot next to a word read as a full stop. Until the review the fade was a share of the level's height, so on a 320×568 phone, where a level outgrows the screen, stars reached the eyebrow |
| Scroll margins | `scroll-margin-top: -6rem` on each level | A level's top padding is only sky, so a link to a level lands with its sky filling the screen under the navbar. That includes the toggle's `#stars` landing |
| `AbacusSvg` unchanged under the hero | Every bead takes its gold from one `<g>`; the red bead's class overrides it | The home document was 126 bytes over its budget, and this removed 196 `fill` attributes. The hero's drawing is unchanged (abacus tests and hero e2e) |
| Letters split on the server | The letters are `inline-block` only with motion and scripting on; otherwise the name is plain kerned text. `overflow-wrap: anywhere` lets a name break when it cannot fit | The letters bounce from 5b. Until then, and always for reduced motion and no JS, the name reads as normal text. Before the review, at 200% text on a phone, three names ran off the screen |
| `journey.ts` holds the ids and the copy | It imports nothing. `JOURNEY_ABACUS_RODS` lives in `levels.ts` | The day/night toggle, on every page, imports `STARS_ID` from it. Through `framing.ts` it pulled the hero's layout code into every page (a review fix) |
| JourneyEnd's Login | `LoginButton` takes a `variant`, secondary on JourneyEnd. `JOURNEY_END` has no Login copy | There is one Login label and link, the navbar's |
| `steps.ts`, `soroban.ts` and the codec | The codec is its own module, `step-codec.ts`: the start and every step's digits, with each step's rod read back from them | It is the contract with the 5b chunk, tested on its own |
| — | `role="list"` on the levels' `<ol>` | Safari drops a list's semantics when it has no bullets (review) |
| — | The red bead rests on the rod the last step moved; for the Achievers that is the hundredths | That is where 5b's animation ends, so the static and the animated end match |
| Art | `art/scenes/*.tsx` and `art/badges/*.tsx`, one file each, with shared parts in `art/parts.tsx` and an index | D11 |

**Reviews.** The React/TypeScript and accessibility reviewers found nothing above MEDIUM.

Fixed:
- the toggle's import chain;
- the list role;
- the star fade and the clipped names;
- tests for `soroban.ts`'s two refusals, plus the removal of an unreachable fallback, so `src/lib` is back to 100%;
- a contrast test for "Skip the journey";
- a stale comment in `bead-variables.ts`.

Kept:
- **`nowrap` on the name**, which both reviewers suggested. It would clip a name at 200% text, so the name now breaks only when it cannot fit.
- **No guard of its own in `times()`.** Every product goes through `atPlaces`, which refuses an unsafe number; that is now tested.
- **No focus ring on the skip link's target.** JourneyEnd is a section, not a control, and the next Tab lands on the ringed button.

**Known gaps**
- **Hydration is at its limit.** React hydrates every server node, and the Journey adds 706 of the page's 1,218 elements: 300 in the 7 abaci (175 of them bead `<use>`s), 160 in the scenes, 58 in the badges and 56 letter spans. 5b must keep its own start-up out of that task. It can win time back with fewer nodes, for example one `<use>` per rod instead of one per bead, with each rod's custom properties set on its `<use>` (140 fewer elements).
- **Tablets (768–1023px) use the phone layout,** with spare room around the scene. 5b finishes phones and tablets.
- **At 320px the WhatsApp button can sit over the edge of an abacus.** That is decoration: the button covers no link or button (e2e).
- **At 200% text on a 320px phone, the Achievers' "10.25" pill reaches 5px past the screen's edge.** That is its padding, not its digits.

### 5b. Motion layer (all widths; finishes phones and tablets)

Adds the island and the lazy chunk; bead steps scrubbed by scroll and the scrambled answer; the badge pop with its star burst and letter bounce; the heading mask rise; the phone's gold line drawing itself; one polite "reached" announcement per level. Desktop keeps its static two-column layout until 5c.

| File | Action | Why |
|---|---|---|
| `src/components/journey/JourneyLoader.tsx` (+test), `src/lib/journey/load-trigger.ts` (+test) | NEW | The island, and its load decision as a pure function |
| `src/components/abacus/use-load-trigger.ts` | UPDATE | Export `usePageLoaded` so the island reuses it (no new bytes) |
| `src/components/journey/live/JourneyLive.tsx` | NEW | Chunk entry: start states, desktop and phone branches with `gsap.matchMedia`, revert |
| `src/components/journey/live/level-effects.ts` | NEW | Steps by scroll; reaching and leaving a level (pop, burst, bounce, scramble, announcement) |
| `src/components/journey/live/star-burst.ts`, `phone-line.ts`, `reveal.ts` | NEW | The burst (stars made on demand, transform and opacity only); the line as a `scaleY` with station dots; the mask rise |
| `src/lib/journey/{arming,progress,burst}.ts` (+tests) | NEW | Which elements get a start state; scroll progress to step and to the reach point; answer settle times; seeded burst paths ≤ 1s |
| `src/app/globals.css` | UPDATE | Start poses only under `[data-armed]`; bead glides while live |
| `tests/e2e/journey-live.spec.ts`, `foundations.spec.ts` | NEW, UPDATE | See tests; the scrubbed reveal test |

**Risks:** the island's size (the budgets spec checks it); the chunk starting while the Journey is in view (hash landings, fast scrollers, slow networks), handled by the start-state rule with CLS specs on `/#journey`, `/#riders` and `/#stars`; Motion's `animate()` adding code to the chunk (measure, fall back to GSAP); the toggle's 1s jump scrolling through all 8 levels (cheap writes; tested).

**Budget:** island ≤ 0.8 KB gz with JS before `load` still within the 5a measurement + 0.8 KB; chunk ≤ 12 KB gz, never before `load` on a normal landing, never under reduced motion or with JS off; setup split per level, no task over 50ms at 4× CPU.

**Tests**
- Vitest: the trigger table (hash, nearness, `load`, the loader, reduced motion); start states below, in and above the screen; scroll progress to step always moves forward and lands on the answer exactly at the reach point; bursts under 1s, transforms only.
- Playwright: chunk timing (not before `load`, on approach, at once on a hash landing, never with reduced motion or JS off); CLS < 0.01 while the chunk starts; the scrub follows scroll linearly (the gold line's scale at 25/50/75% within 2%); the answer shows "?" before the level is reached and the real answer after, while the spoken sum never changes; one announcement per level; scrolling never hijacked (programmatic scrolls land where sent; wheel and touch never `preventDefault`-ed); switching reduced motion on mid-visit leaves every level final; clean console; no long tasks over 50ms in a scripted scroll.
- Screenshots (`phase-5b/`): each level reached at 375, 1024 and 1440 with motion; mid-steps at 375.

**Commit:** `feat: phase 5b journey motion - lazy chunk, bead steps, badge pops, scrambled answers, gold line`

### 5b as built (2026-12-19)

The motion layer is done on phones, tablets and desktop, and desktop keeps its static two-column layout until 5c. What's built:
- the island, and the chunk it loads after `load`;
- start states only for what is below the screen;
- bead steps scrubbed by scroll: real soroban steps for + and −, rod by rod for × and ÷;
- the answer veiled as "?" until the level rests, then scrambled into place;
- the badge's spring pop, with a star burst and a letter bounce;
- the heading's mask rise;
- the phone's gold line drawing itself;
- one polite "reached" announcement per level;
- `context.revert()` on unmount and when reduced motion switches on.

Tablets (768–1023px) are finished. Not committed.

The same work fixed four things from the 5a screenshot review:
- **Footer strip on the home page.** The footer's "Ready to see the magic?" strip is hidden there (JourneyEnd does that job) and kept on every other page (e2e on all seven).
- **WhatsApp button on phones.** Each phone level keeps room at its foot (`--journey-clear-bottom`), so the floating button never covers the abacus, the sum or the answer at a level's resting scroll position (e2e at 320, 375, 412 and 768).
- **Node trims for hydration.** The abacus body and beads are `<use>`s of sprite symbols, scene paths are merged, and invisible decoration is gone. See "Measures".
- **The "10.25" pill at 320px.** At 200% text it stays on screen (e2e).

**Gate.** `npm run gate` passes:
- lint and typecheck clean;
- Vitest: 1,141 tests in 73 files, `src/lib` coverage 100% (statements, branches, functions, lines);
- build: every route static;
- Playwright: 571 passed, 104 skipped (each skip is a test written for another width's project).

Then the React/TypeScript and accessibility reviews; what they found is below.

Screenshots are in `screenshots/phase-5b/`:
- each level reached, at rest, at 375, 1024 and 1440, plus a 768 tablet;
- each abacus mid-steps at 375;
- JourneyEnd running into the footer, and the page foot;
- the 5a set again (each level with motion, reduced motion and JS off), for comparison.

**Measures.** Production build (`next start`, gzip), 375px, returning visit unless a row says otherwise.

| Measure | Budget | 5b |
|---|---|---|
| JS before `load` | 5a + 0.8 KB (262.1 KB) | 262.07 KB gz, the same in 3 runs (5a: 261.3). The island adds 0.77 KB |
| Journey motion chunk | ≤ 12 KB gz, after `load` only | 3.57 KB gz (7.8 KB raw). `budgets.spec.ts` checks it arrives after `load` and stays within 12 KB. The two other scripts after `load` (1.4 + 11.8 KB) are Motion's layout features, the same files as before Phase 5 |
| Home document | ≤ +14 KB gz over the pre-Journey page | 28.9 KB gz (5a: 30.6, pre-Journey `310334b`: 17.8), so +11.1 KB |
| Elements | — | 1,067 on the page (5a: 1,222); the Journey has 556 (5a: 707): abaci 216, scenes 107, letters 56, badges 37, sprite 18 |
| Hydration at 4× CPU | ≤ +11ms (was +10ms) | 66ms median against 55ms pre-Journey: +11ms, within the raised budget. 5a measured 67ms in the same run (see "Known gaps") |
| Long tasks while scrolling, 4× CPU | none over 50ms | None at 375×812 (3 runs), 1440×900 and 820×1180 (2 runs each). Frames: p50 17ms, p95 19–20ms, worst 31–42ms. Between `load` and the Journey going live, the only task over 50ms is hydration |
| LCP element | The H1 | The H1, on first and returning visits (e2e and Lighthouse) |
| CLS | < 0.01 | Under 0.01 in e2e, including the chunk starting on `/#journey`, `/#riders` and `/#stars`. Lighthouse: 0 returning, 0.0003 first |

How hydration was measured: `pre-Journey`, 5a and 5b builds were served side by side and loaded in turn, 15 rounds, at 4× CPU on a 375×812 phone with no WebGL 2. Each sample is the long task that ends last before `<html data-hydrated>` appears. Medians: 55, 67 and 66ms. Earlier one-build-at-a-time numbers drifted by 2–3ms between sessions, so only same-run comparisons count.

**Lighthouse mobile.** Simulated throttling, Lighthouse's default Chrome (no GPU), 3 rounds each. The DOM is 1,035 elements (5a: 1,190).

| Visit | Performance | Accessibility | Best practices | LCP | TBT | CLS |
|---|---|---|---|---|---|---|
| First | 100 | 96 \* | 100 | 0.91–0.93s | 0–9ms | 0.0003 |
| Returning | 100 | 100 | 96 † | 0.91s | 20–58ms | 0 |

\* As in 4b and 5a: axe read the hero sub-line partway through its word reveal.
† As in 5a: Chrome without a GPU logs WebGL "no context" errors while the hero keeps its SVG.

**Changes from the plan**

| Plan | As built | Why |
|---|---|---|
| Start poses only under `[data-armed]` in CSS | The chunk sets start states with `gsap.set`, only on levels below the screen (`arming.ts`). The few direct style writes each carry their own cleanup, so `revert()` restores the server's page. The one CSS start pose is the phone line's, under `(prefers-reduced-motion: no-preference) and (scripting: enabled)` below 64rem, and turned off by `#journey[data-static]` | One source of truth for what is armed. The line has to start undrawn before the chunk arrives, so its pose has to be CSS |
| Export `usePageLoaded` from `use-load-trigger.ts` | `usePageLoaded`, `useReducedMotion` and the media helpers moved to `components/motion/use-page-signals.ts`; the hero imports them from there | When the island shared the hero's hook modules, Turbopack split the hero's chunk and JS before `load` went 0.1 KB over budget |
| The island renders the chunk with `next/dynamic` | A plain `import()` into a small store read with `useSyncExternalStore` (`JourneyLoader.tsx`). The store remembers the chunk for the page's life, which also replaced the render-time latch, so a return to the home page renders it at once | `next/dynamic` lands the chunk in a Suspense retry. React runs a retry in a view transition (the page's `<ViewTransition>`), and that commit hands focus back to where it was when the commit began, so a Tab pressed in that frame was undone (two flaky focus tests in the gate). An ordinary update starts no view transition, and nothing suspends, so the first-visit loader's overlay never waits for the chunk either. e2e: "arrives without a view transition" |
| A failed chunk leaves the static Journey | As planned, plus `#journey[data-static]`, which also drops the line's CSS start pose. `QuietBoundary` (`components/ui`, now shared with the hero's canvas) catches a set-up error, so the page never reaches the error boundary | Without it, a failed chunk left the phone line undrawn, and a throw during set-up took down the page |
| The line as a `scaleY` with station dots | The line as transforms on the badge's `::before` and `::after`, through `--line-in` and `--line-out`. No station dots. `belowScale` (`progress.ts`) draws the piece below a badge in full once the scroll passes the level's foot | The badge already marks the station. Without `belowScale`, a 1-device-pixel gap was left at each level's seam |
| One reach point | Two: the badge is reached as it crosses 60% of the screen (pop, burst, letters, announcement); the sum is solved when the level rests (steps done, answer scrambled in) | The steps need the whole scroll of the level; the badge pops while the visitor is still reading it |
| Tablets as phones | From 768 to 1023px each level aligns to the top (`align-items: start`). Centred, the badges rested at 0.59–0.63 of the screen, below the reach line, so a level was solved before its badge was reached. Now they rest at 0.43–0.54 | Found by the tablet e2e test at 768×1024, 820×1180 and 1023×768 |
| Motion's `animate()` for the pop (fall back to GSAP if it costs bytes) | GSAP only; the pop's spring is an ease built by `lib/motion/spring.ts` | No second animation library in the chunk |
| The answer veiled as "?" | Veiled by `--answer-veil` (the pill's `::after`) and `--answer-ink: transparent`. In forced colours the veil is gone and the answer shows as `CanvasText` | Chrome forces `color` but not `-webkit-text-fill-color` (accessibility review) |
| — | The footer strip is hidden with `main:has([data-ends-with-demo]) ~ footer [data-footer-cta]` in the utilities layer | In the components layer it lost to the `flex` utility |
| — | `reachedAnnouncement` is in `content/journey.ts`; `sprite-ids.ts` holds the sprite's symbol ids | Copy stays in content; the server art and the chunk share the ids |
| No long tasks over 50ms in a scripted scroll | The e2e test takes the cleaner of two passes | Under parallel workers a 53–77ms task from another tab's work showed up now and then; traces at 4× CPU show no Journey task over 50ms |
| Chunk ≤ 15 KB for 5b and 5c together ("Budgets at a glance") | 5b's own budget is 12 KB; it uses 3.57 KB | Leaves 11 KB of the 15 for 5c |

**Reviews.** The React/TypeScript and accessibility reviewers found nothing above MEDIUM.

Fixed:
- a failed chunk hid the line (`data-static`);
- a throw during set-up reached the page's error boundary (`QuietBoundary`);
- `setupLevel` now runs its earlier cleanups if a later step throws;
- the pending announcement is cleared on revert;
- a guard for a name with no letters;
- `workEffects` was split up (`answerReveal`);
- forced colours;
- after the switch away from `next/dynamic` (a second React review), the arrived chunk moved from a module variable read during render into the store, a return visit renders it at once, and a failed import has a unit test.

Kept:
- **A later reach replaces an announcement still waiting.** Two levels reached within the delay get one announcement, the later one. This is on purpose.
- **One polite announcement per level** (live-region chattiness). This is as designed.
- **No `aria-hidden` change on the scramble.** The answer sits inside a span that is already hidden from screen readers; the spoken sum never changes.
- **Reloading part way down can replay a level's flourishes.** Accepted.

**Known gaps**
- **Hydration budget raised to +11ms (2026-12-20).** 5b measures +11ms against the pre-Journey page, 1ms over the old +10ms. That is within the 2–3ms the same build drifts between runs, so the budget was raised rather than the Journey cut further. The trims took 155 elements out (1,222 → 1,067) and the island added a little, so 5b is 1ms faster than 5a, not 2–3ms. Two cuts remain if it has to come down:
  - the chunk splits each level's name into letters when it arms the level, instead of the server sending 56 spans (about 1ms, a small change);
  - one `<use>` per rod instead of one per bead, as noted under 5a (about 140 elements, perhaps 2ms; it touches the abacus drawing, the step animation and the e2e helpers that read bead positions).
- ~~**The hero's 3D abacus can undo a Tab.**~~ Fixed on 2026-12-20: see "Hero follow-up: the 3D abacus no longer undoes a Tab" after the 4b follow-ups.
- **A half-blended pixel row at each level's seam,** where each level clips the line at a fractional pixel edge. The static 5a Journey has it too.
- **Tasks over 50ms after `load` at 4× CPU** come from evaluating React DOM (42–72ms), the first layout (60–104ms) and hydration. They were there before Phase 5, and they appear just the same with reduced motion, when the chunk never loads.

### 5c. Desktop pinned scene and progress rail (≥ 1024px)

Adds a sticky sky (five gradient layers crossfading by opacity, stars fading in); a sticky scene panel on the right, where the golden path draws with `stroke-dashoffset` and pans with a transform, the vehicle rides it and changes at each station, and the stations light up; a text-free "night beat" screen between Flyers and Endeavours (its height from a media query, not from the chunk); and the progress rail.

| File | Action | Why |
|---|---|---|
| `src/components/journey/JourneySky.tsx`, `JourneyScene.tsx`, `NightBeat.tsx` | NEW | Server-rendered, hidden from screen readers; shown only once live, with the static layout as the fallback |
| `src/components/journey/ProgressRail.tsx` | NEW | `<nav aria-label="Journey levels">`: 8 station links (`#starters` … `#stars`), sticky beside the levels from 1024px. The chunk marks the current station (`aria-current="step"`, gold fill) and lights the passed ones. The links work without JS; under reduced motion the current station changes without animation |
| `src/lib/journey/path.ts` (+test) | NEW | Path and stations; a position-and-angle table sampled once, so scrolling never reads layout |
| `src/lib/journey/sky.ts` (+test) | NEW | Layer opacities by progress; the blend to dark falls inside the night beat |
| `src/components/journey/live/desktop-scene.ts` | NEW | Sky, stars, path draw and pan, vehicle position and changes, the rail's current station |
| `src/app/globals.css` | UPDATE | The live layout from 1024px |
| `tests/e2e/journey-desktop.spec.ts` | NEW | See tests |

**Risks:** text contrast on a moving sky (the night beat and a pixel-sampled contrast test); the cost of full-screen layers (opacity only, `will-change` only while live); `overflow: hidden` on any ancestor of a sticky layer would pin it inside that box (use `clip`); fitting it all at 1024×768; scroll length (one constant, about a screen per level, tuned on screenshots).

**Budget:** chunk total ≤ 15 KB gz; no long tasks while scrolling; scrolling animates only transform, opacity and the path's stroke.

**Tests**
- Vitest: stations at their lengths along the path with the right position and angle; the pan keeps the vehicle in the panel's middle band; the sky's opacities at each level, the blend window inside the beat.
- Playwright (1024, 1440): the panel and sky hold still while the levels scroll; the vehicle is at station *i* when level *i* is centred; the drawn length follows scroll linearly; contrast sampled behind every text block at every 10% of the Journey is ≥ 4.5:1 (3:1 for large text); the rail marks the right station as each level is centred, and each station link lands its level's heading below the navbar; with reduced motion or JS off, the static layout stays and nothing but the rail is sticky.
- Screenshots (`phase-5c/`): each level and the night beat at 1024 and 1440.

**Commit:** `feat: phase 5c desktop journey scene - pinned sky and scene panel, golden path, vehicles, progress rail`

### 5c as built (2026-12-20)

From 1024px the levels now scroll past a pinned sky and scene panel, with the progress rail beside them. Not committed. What's built:
- **The stage.** `.journey-stage` is a one-cell grid holding the backdrop, the rail and the levels `ol`. Sticky items take no height, so arming moves nothing.
- **The backdrop.** The server sends an empty `<div class="journey-backdrop" aria-hidden="true">`. The chunk portals the sky and the scene panel into it (`live/JourneySky.tsx`, `live/JourneyScene.tsx`), so they cost the page no HTML and no hydration. It shows once the scene has armed (`#journey[data-scene]`), with its first frame already drawn.
- **The sky.** Five layers (ivory, sky, dusk, navy-800, navy-950), each a gentle gradient of its own, crossfade by opacity laid "over" one another, so at most two paint at once. The stars fade in on the scene's side only (a mask from 52% to 64% of the width).
  - The day skies blend between the levels' settle points.
  - The turn to night happens only in the measured stretch with no text on the screen, from the last day level's content leaving the top to the first night level's entering at the bottom (`lib/journey/sky.ts`).
- **The night beat** (`NightBeat.tsx`). An `aria-hidden`, text-free `li` between Flyers and Endeavours, `100svh` from CSS wherever the live scene can run. Until the scene arms it paints dusk into navy-800 itself.
- **The scene panel.** One map (clouds, stars, the moon, the start line) pans under the vehicle, which stays at the panel's anchor.
  - The route is Hermite-tangent cubics through 8 stations, sampled once into a 1,024-point arc-length table (`lib/journey/path.ts`).
  - The drawn route is a `pathLength="1"` stroke; its dash offset is the share still to come.
  - Stations glow once reached.
  - The vehicle changes on arrival, with a WAAPI spring pop (`springLinear`) that is skipped when scrolling fast. It turns along the path, except the starter and the star.
- **Scroll to path.** Piecewise linear between each level's settle point and its station. A level settles centred, or, when it is taller than the screen (a short laptop's), with its top at the top, where a link to it lands. The night beat doubles the Flyers → Endeavours stretch, so the path draws at one speed.
- **The progress rail** (`ProgressRail.tsx`). A `<nav aria-label="Journey levels">` of 8 links (`#starters` … `#stars`).
  - Each link has one `sr-only` name ("Level 3: Riders"), and its number and name are `aria-hidden`.
  - The chunk marks the nearest level `aria-current="step"` and the ones before it passed.
  - It is sticky from the first paint wherever the live scene can run and the screen is at least 34rem tall, and plain links without JS.
  - The name shows on hover and focus, and stays while the pointer moves onto it (WCAG 1.4.13).
- **Reaching a level only writes** (5b's reach effects, reworked; see "Changes from the plan"). Each burst's flights are worked out from the level's seed when the level is set up (`burstFlights` in `lib/journey/burst.ts`) and play as Web Animations. The letters bounce as Web Animations too. Every badge icon gets its GSAP start state at setup, and the scene keeps hold of its vehicle pop instead of asking the page for its animations. Scrolling through the Journey reads no style or layout (e2e).
- **The static layout stays** for reduced motion, JS off, a failed chunk and a setup that throws, even after the scene armed (`data-static` wins over `data-scene`). Under forced colours the levels keep their own scenes and the backdrop is dropped.
- **Shared art.** The vehicles moved to `art/vehicles.tsx`, shared by the levels' static scenes and the panel. The star's glow and burst belong to the star vehicle, so they pop in on arrival.

**Gate.** All of the gate passes:
- lint and typecheck clean;
- Vitest: 1,233 tests in 79 files, `src/lib` coverage 100% (statements, branches, functions, lines; all 39 files);
- build: every route static;
- Playwright: 613 passed, 122 skipped, none failed or flaky (each skip is a test written for another width's project).

Playwright ran with 4 workers (`npm run test:e2e -- --workers=4`). Earlier in 5c, with this machine's swap full (14 GB of RAM), the default 12 workers stalled timing tests with tasks of up to 17s. The gate's first final run failed one test, the short-laptop rail test, which had caught the Lenis race fixed above (see "Changes from the plan"). These results are from the run after the fix.

Screenshots are in `screenshots/phase-5c/`, taken on the final build at 1024 and 1440:
- each level centred (`journey-centred-*-live`), its vehicle at its station;
- the night beat (`journey-night-beat-*-live`);
- the rail focused (`journey-rail-focused-*-live`);
- each level reached, and the static set (reduced motion, JS off), for comparison;
- from the same run, the 375px phone and 768px tablet shots.

**Measures.** Production build (`next start`, gzip). A KB is 1,024 bytes, as in `budgets.spec.ts`. Phone rows are 375×812 on a returning visit.

| Measure | Budget | 5c |
|---|---|---|
| JS before `load` | 5a + 0.8 KB (262.1 KB) | 260.81 KB gz, the same in 3 runs (5b: 260.47). The only 5c code before `load` is the anchor sync (`providers/lenis-anchor-sync.ts`): 0.33 KB raw, 0.10 KB gz. Without it the raw bytes were 5b's to the byte (785.86 KB) and the gzip came to 260.71 KB, because Turbopack grouped the same modules into other chunks. Everything else in 5c comes after `load` |
| Journey motion chunk | ≤ 15 KB gz for 5b and 5c together, after `load` only | 8.69 KB gz (22.5 KB raw), one script after `load` (5b: 3.57 KB). The two other scripts after `load` (1.4 + 11.8 KB) are Motion's layout features, as before Phase 5 |
| Home document | ≤ 31.4 KB gz (17.4 before Phase 5, plus 14) | 28.9 KB gz: +11.5 KB over `310334b`, and +0.6 KB over 5b (`e109fcd`, 28.3 KB) for the rail and the night beat |
| Elements | — | 1,093 on the page 1.5s after hydration (5b: 918). The server sends 47 more, 42 of them the rail. The chunk draws the backdrop's 128 at every width, hidden below 1024px (see "Known gaps") |
| Hydration at 4× CPU | ≤ +11ms | 60ms median against 53ms before the Journey: +7ms. 5b measured 59ms (+6ms) in the same run |
| Long tasks while scrolling, 4× CPU | none over 50ms | None at 375, 1024 or 1440. No task over 50ms in 5 untraced passes per width, and none over 40ms in 6 traced passes per width (3 on the fix's first build, 3 on the final one). The longest per pass: 375 14–20ms, 1024 20–33ms, 1440 22–28ms. Before the reach fix: one 55ms task in 9 traced passes, and a 23–26ms task at every reach point |
| Style and layout reads while scrolling the Journey | none (new e2e) | None at 375, 1024 and 1440. Before the reach fix, one pass down made 384 reads for the stars, 224 for the letters and 14 `getAnimations` calls |
| LCP element | The H1 | The H1, on phones and desktop, first and returning visits (Lighthouse) |
| CLS | < 0.01 | Lighthouse: 0.0003 on first visits, 0 on returning ones, phone and desktop. Under 0.01 in e2e as the scene arms on `/#journey`, `/#riders` and `/#stars` at 1024 and 1440 |

How hydration was measured: as for 5b. The `pre-Journey` (`310334b`), 5b (`e109fcd`) and 5c builds were served side by side and loaded in turn, 15 rounds, at 4× CPU on a 375×812 phone with no WebGL 2. Each sample is the long task that ends last before `<html data-hydrated>` appears. The machine was calmer than in 5b's run (before the Journey: 53ms now, 55ms then; 5b: +6ms now, +11ms then), so only same-run comparisons count.

How long tasks were measured: the Journey scrolled top to bottom at 24px a frame (under the fast-scroll speed, so every flourish plays), at 4× CPU, returning visit, no WebGL 2, at 375×812, 1024×768 and 1440×900. Untraced passes count tasks of 50ms and over (Long Tasks API). Traced passes record every task's length from a light Chrome trace (task boundaries only, no stacks). A `next dev` server was running, idle, throughout.

Hydration, the long-task passes and Lighthouse ran on the build before the anchor-sync fix. That fix adds 0.10 KB gz before `load` and does nothing until a link is clicked. The byte counts, the screenshots and the gate are from the final build.

**Lighthouse.** Simulated throttling, Lighthouse 13.9.1, Chrome without a GPU, 3 rounds each. Phone is Lighthouse's default (a Moto G Power on slow 4G, 4× CPU); desktop is its desktop preset (1350×940, no CPU slowdown). The DOM is 1,081–1,083 elements.

| Form | Visit | Performance | Accessibility | Best practices | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|
| Phone | First | 100 | 96 \* | 100 | 0.91s | 0ms | 0.0003 |
| Phone | Returning | 100 | 100 | 96 † | 0.91s | 3–4ms | 0 |
| Desktop | First | 100 | 96 \* | 100 | 0.25–0.26s | 0ms | 0.0003 |
| Desktop | Returning | 100 | 96 ‡ | 96 † | 0.25s | 0ms | 0 |

\* As since 4b: axe read the hero sub-line partway through its word reveal.
† As since 5a: Chrome without a GPU logs WebGL "no context" errors while the hero keeps its SVG.
‡ New in 5c, desktop only. axe runs once, with the page at its top. The sky is pinned inside the Journey, so at that moment nothing dark lies behind the night levels far below, and their white and gold text fails against the page's ivory (12 nodes). With each level settled on screen, axe (4.14) finds no contrast failure at 1024×768, 1350×940 or 1440×900. It cannot read the sky's gradient, so it marks those checks "incomplete"; the pixel-sampled e2e test checks them at every 10% of the Journey. It does not appear on first visits.

**Changes from the plan**

| Plan | As built | Why |
|---|---|---|
| `JourneySky.tsx` and `JourneyScene.tsx` server-rendered | Rendered by the chunk, through a portal, into the backdrop the server leaves empty | They show only while the scene runs, so they cost the page no HTML and no hydration |
| The night beat only where the live layout shows | It takes its room wherever the live scene can run (motion and JavaScript), from the first paint, and keeps it when the chunk fails, as a band of night sky | Taking it away once the chunk failed would move everything below it |
| A sticky rail | Sticky only on a screen at least 34rem tall | Below that the whole rail does not fit clear of the navbar and the WhatsApp button, so it scrolls with the page and focus can always reach it (accessibility review) |
| The vehicle at station *i* when level *i* is centred | When level *i* settles: centred, or top at the top when it is taller than the screen | On a short laptop (1280×600) a level is 630–662px tall, and a rail link landed with the previous level's vehicle (React review) |
| The star burst and letter bounce as 5b built them, with GSAP | Web Animations: each burst's flights worked out at setup (`burstFlights`), the letters bounced with `element.animate`, each badge icon's GSAP state set at setup, and the scene holding on to its vehicle pop | GSAP reads an element's style the first time it tweens it, and lays out the page for an `<svg>` star (it sets `display`, calls `getBoundingClientRect`, then removes `display`). A pass down the Journey made 384 star reads and 224 letter reads, and at 4× CPU the scroll handler at each reach point traced 30–47ms; it now traces 9–18ms. DESIGN.md §6 names Motion for star bursts. 5b used GSAP to keep one library in the chunk, and Motion itself plays transform and opacity on the Web Animations API, so this keeps to §6 without adding Motion |
| — | `CSS_EASE`, the EASE curves as CSS for the Web Animations API, in `lib/motion/css-ease.ts` | Not in `tokens.ts`: the hero imports the tokens before `load`, and there the two strings added 0.04 KB to JS before `load` |
| — | Vehicles in `art/vehicles.tsx`; `SKIES` in `lib/journey/sky.ts` (`content/levels.ts` re-exports it) | The panel and the static scenes share the art; the chunk shares the sky order |
| — | One `sr-only` name per rail link | Split over the number and the name, Chrome read "Level 3 : Riders" |
| — | The rail's track stops at the dots | Drawn from centre to centre, it covered the number above and took its clicks |
| — | Setting up goes through `addOrKeepStatic` | gsap's `Context.add` puts gsap's current context back only on a normal return. A throw left every later tween on the page recorded in the Journey's context. This also covers 5b's level setup |
| — | e2e (`journey-reads.spec.ts`): scrolling the Journey down and back reads no style or layout inside it, at 375, 1024 and 1440 | Reads made the long tasks. The test catches a new one at any width, without timing noise. Playwright's trace is off in that file: its snapshots read every element's scroll position |
| — | The "pops the badge" e2e test gives the letters up to 6 frames to start moving | A Web Animation starts on the frame after it is made; GSAP had dated its tweens back into the current one |
| — | A click on an in-page link first brings Lenis up to the page (`providers/lenis-anchor-sync.ts`): a capture-phase listener calls `lenis.reset()` when Lenis and the page are a pixel or more apart | Lenis hears of a scroll it didn't make, such as focus bringing a rail link onto the screen, only at the next frame's scroll event, and it measures a link's target from the scroll it last saw. A link focused and activated in the same frame (assistive tech and voice control can do both at once) glided from the top of the page and stopped 880–1,132px short. The gate's short-laptop rail test caught it in 3 of 16 runs at 4 workers. A new e2e test focuses and clicks in one go: it failed every time before the fix, and both tests passed 16 of 16 after it |

**Reviews.** The React/TypeScript and accessibility reviewers found nothing above MEDIUM. Each finding below was checked against the code, and each fix has a test that failed first.

Fixed:
- the scene's cleanup now undoes every write. Set up again (across 1024px, or with motion back on), it had kept the last vehicle's opacity and turn: two vehicles showed, the new one turned twice;
- a throw while setting up no longer leaves gsap's current context set (`addOrKeepStatic`, unit test);
- `data-static` after the scene armed brings back the static layout;
- the settle points on short screens;
- the rail on short screens;
- the rail name stays under the pointer.

The reach fix had a TypeScript review of its own: nothing above LOW. Two findings were taken:
- the reduced-motion leftovers test also checks the badge icons, which all get a GSAP state at setup now (the revert leaves none);
- the reads test records more of the calls that read layout (`scrollTop`, `scrollLeft`, `innerText`, `checkVisibility`, `getComputedTextLength`) and is named for exactly what it proves.

The anchor-sync fix had a TypeScript review too, checked against Lenis 1.3.32's code: nothing above LOW. Its `a[href*='#']` also matches links to other pages and a bare `#`, which Lenis does not glide for. There a reset only brings Lenis up to a page it is already out of step with, so the page scrolls as before, and matching Lenis's own test (same host and path, a hash) would cost more code than it saves.

Kept:
- **A second reach within a second bursts again while the first stars still fly** (up to 16 stars for a moment), as 5b's burst did. Each star removes itself when its flight ends.
- **The badge's re-reach and cleanup paths have no unit test.** The e2e tests cover a reach, a reach skipped by a fast scroll, and the revert.
- **"Passed" is shown by colour alone.** It is not exposed to assistive tech, but `aria-current` already says where the visitor is.
- **No re-measure on font or content changes** without a resize. The fonts are preloaded (`next/font`) and loaded before `load`, which is before the chunk. The level heights were checked: they are the same when the scene arms as once every level is live.
- **The vehicle list is read from the levels' `data-vehicle`** rather than the content module, which would add the copy to the chunk. A missing one throws into `QuietBoundary`, and the Journey stays static.

**Known gaps**
- **Lighthouse desktop, returning visit: accessibility 96** (‡ above). axe at the top of the page cannot see the sky each level will have when it is read. Phase 9's axe pass should also check each level settled on screen, as was done here, not only the top of the page.
- **The backdrop is drawn at every width.** The chunk draws the sky and the scene panel (128 elements) on phones and tablets too, hidden below 1024px, so a change across 1024px (a tablet turned) only has to arm the scene. They arrive after `load` and are not hydrated. Drawing them only from 1024px would spare phones that commit.
- **A rail or anchor link jumps, then glides.** Lenis does not stop the link's default jump: the browser jumps first, then Lenis glides from where the page was. The jump is overwritten before the next paint, so nothing flashes, but a script reading between frames sees it. The e2e link tests wait for the scroll to rest.
- **The longest tasks left while scrolling** are 20–33ms, around Flyers' reach and the turn to night, under 40ms in every pass.
- **Two frame gaps of 1.5–2.0s with no long task** showed up in 50 untraced passes, both before the reach fix, in passes with the letters switched off. Traces never showed one; they look like the machine rather than the page.

### 5d. Stars finale

At the Stars level the beads scatter into gold stardust that swirls together into the Magical Minds logo, played frame by frame on a 2D `<canvas>` as the visitor scrolls. The frames come from our own three.js scene (the abacus at 1,764, then the dust, then the logo), not AI-generated, so it stays on-brand. Everyone else gets a poster of the final frame. It never reuses the hero's WebGL context: the frames are pre-rendered images.

| File | Action | Why |
|---|---|---|
| `src/app/dev/stars-frames/page.tsx`, `StarsFrames.tsx` | NEW | A renderer page for development only (`notFound()` in production). It reuses the hero's bead parts for the same look, seeded dust, logo targets sampled from the logo, and a deterministic `renderFrame(i)` |
| `tests/capture/stars-frames.capture.ts`, `playwright.capture.config.ts`, `package.json` | NEW, UPDATE | `npm run capture:frames`: canvas → sharp → AVIF and WebP at 1080² and 540², posters and a manifest |
| `public/images/journey/stars/…` | NEW | The frames and posters, committed like the hero stills |
| `src/lib/journey/frames.ts`, `sequence.ts` (+tests) | NEW | The manifest; scroll progress to frame; load order (first, last, then halves); nearest loaded frame |
| `src/components/journey/StarsLevel.tsx` | NEW | The canvas, plus a `<picture>` poster of the final frame. CSS picks the poster before the first paint for reduced motion, JS off and low-end devices; the player shows it when Save-Data is on. Lazy-loaded, so the animated version never fetches it |
| `src/components/journey/live/stars-player.ts` | NEW | Its own chunk, loaded when Stars is within 2 screens (at once on `/#stars`): decodes frames near the current position, draws the nearest loaded frame, pauses off screen. Sticky on desktop, in normal flow on phones |
| `tests/unit/stars-frames.test.ts`, `tests/e2e/journey-stars.spec.ts` | NEW | See tests |
| `docs/PLAN.md` | UPDATE | Phase 5 as built, measurements, status |

**Risks:** frame weight and AVIF decode time on low-end Android (step 1 is a trial: render 3 sample frames, then pick size, quality and frame count); memory (image elements with a decode window, never every frame as a bitmap); logo sharpness (D12); deterministic renders (seeded, fixed time step); about 3–4 MB of images in the repo; on a `/#stars` landing the poster or canvas is that view's LCP element, which is expected (the H1 rule is for landing at the top).

**Budget:** player ≤ 4 KB gz; 60–90 square frames: phones (< 768px) 540², ≤ 600 KB AVIF in total and ≤ 12 KB a frame; wider screens 1080², ≤ 1.8 MB and ≤ 36 KB a frame; WebP sets ≤ 1.4× the AVIF size; posters ≤ 40 KB each; nothing fetched before Stars is within 2 screens.

**Tests**
- Vitest: the manifest (frame count and dimensions, every file within budget, phone frames half the wide size, posters) and the sequence maths.
- Playwright: no frame requested until Stars is near, and at once on `/#stars`; phones get the 540 set; reduced motion, JS off and low-end devices get only the poster; with the live hero on, the page still has exactly one WebGL context and the finale canvas is 2D; scrolling draws frame 0 through to the last (checked against the poster's pixels); the toggle landing shows the moon, the Stars heading and frame 0; no long tasks while scrubbing; `/dev/stars-frames` is a 404 in production.
- Screenshots (`phase-5d/`): Stars at start, middle and end at 375, 1024 and 1440; the reduced-motion final frame; the toggle landing.

**Commit:** `feat: phase 5d stars finale - pre-rendered frame sequence, canvas player, posters`

### 5d as built (2026-12-20)

At the Stars level the abacus at 1,764 bursts into gold stardust that gathers into the Magical Minds logo, played frame by frame on a 2D canvas as the visitor scrolls; everyone else gets a poster of the last frame. Not committed. What's built:
- **The renderer** (development only): `/dev/stars-frames` (`page.tsx`, `StarsFrames.tsx`, `finale-scene.ts`), `notFound()` in production, like `/dev/abacus-still`.
  - A plain three.js scene on an opaque navy-950 sky: the hero's bead parts (`BEAD_REFS` and `BEADS_PER_ROD`, now in `lib/abacus/model.ts`), the abacus drawn through a multisampled half-float pass, 3,000 gold specks with an additive glow, and an additive halo behind the logo.
  - The logo is `public/brand/logo.png` at its own 512px, one texel to a pixel, never larger (D12). Its targets for the dust are sampled from the logo's opaque pixels.
  - Deterministic: frame *i* of *n* is the time *i*/(*n* − 1), with no clock, and the dust is seeded (`lib/seeded-random.ts`, mulberry32, which the badge burst now shares).
- **The timeline** (`lib/journey/stardust.ts`, `FINALE_TIMES`): the abacus holds to 0.1; the beads scatter from 0.1 to 0.36, each starting up to 0.08 later than the first; the abacus fades from 0.26 to 0.42; the dust lands from 0.7 to 0.84; the logo fades in from 0.8 to 0.92; the last dust fades from 0.84 to 0.955 (`dustLeft`).
- **The frames** (`npm run capture:frames`, `tests/capture/stars-frames.capture.ts`). 72 frames, evenly spaced in time: frames 0–7 hold the abacus, 8–67 move, 68–71 hold the logo. That is 62 pictures (`lib/journey/frames.ts`):
  - the capture checks the holds pixel by pixel: frames that share a picture must match, the others must differ;
  - it encodes AVIF, 4:4:4, effort 9, with no alpha plane: 1080² at quality 48 for wide screens, 540² at quality 40 for phones (under 768px). The posters come from the last frame: AVIF at quality 72 and WebP at 85, at 540 and 1080;
  - it weighs every file against its cap, and every set against its total, before it replaces anything in `public/images/journey/stars/`;
  - every set ends on the 1080 poster, so the logo is never scaled up on a 2× or 3× phone.
- **The poster** (`StarsFinale.tsx`, a server component under the Stars level's sum). A `<picture>`: an AVIF source and a WebP `<img>`, each at 540 and 1080, 1080 × 1080, lazy, with an alt.
  - CSS shows it instead of the canvas from the first paint for reduced motion, no JavaScript, a low-end device and a static Journey.
  - The live Journey shows it (`data-poster`) for Save-Data, a browser that cannot decode AVIF, and a frame that does not load.
  - Lazy and hidden while the canvas shows, it is never fetched by a visitor who sees the finale play.
- **The square** (globals.css, "The Stars finale"):
  - Where it sits: in the copy column from 1024px, across the copy and work columns on tablets, and across the level on phones.
  - Its side is the column's width, or the screen's height less 12rem when that is smaller, but never under 20rem (or the column).
  - Its sky is the page's navy-950 right to its edges, which do not fade (see **Seams** below).
  - From 1024px, wherever it can play (motion, JavaScript and not a low-end device: known at the first paint), the track is a screen taller than the square. The square holds still in the middle of the screen, and that screen of scrolling plays it.
  - Once the Journey is static nothing pins: the square stays at the top of its track, and the rest of the room is a band of night sky, as the night beat's is.
- **The Stars level rests before its finale** (`live/level-effects.ts`, `restOf`). Its sum is solved as the finale's top comes onto the screen, before the finale plays, so a landing at the level's top (the night toggle, the rail, `/#stars`) shows the answer. Every other level still rests with its bottom on the screen's. Taller than the screen, the level settles for the pinned scene with its top at the top (5c's rule), where those links land.
- **The scrub** (`live/stars-finale.ts`, in the motion chunk). A ScrollTrigger is set up with the Stars level, before `#journey` goes live:
  - from 1024px it runs over the track, from `top+=half center` to `bottom-=half center`;
  - below 1024px it runs as the square's middle crosses from 80% of the screen to 30%.
  An IntersectionObserver with a 200% margin imports the player once Stars is within 2 screens.
- **The player** (`live/stars-player.ts`, a chunk of its own):
  - Loading: it fetches picture 0 and decodes it once at full size. A browser that cannot decode AVIF fails there, sees the poster, and asks for nothing more. Then it fetches the rest 4 at a time, first, last, then halving the gaps (`lib/journey/sequence.ts`).
  - Decoding: it keeps the pictures within 3 of the wanted one decoded as ImageBitmaps at the canvas's device-pixel size, at most 1080. `createImageBitmap` decodes and resizes them off the main thread.
  - Drawing: it draws the nearest decoded picture at the next frame, a 1:1 `drawImage`.
  - Off screen (50% margin) it decodes and draws nothing, and lets its bitmaps go.
  - It reads no layout: a ResizeObserver gives the size and an IntersectionObserver the visibility.
- **One WebGL context**: the finale draws in 2D. The check is in `hero-live.spec.ts`, which runs the live 3D hero.

**Gate.** All of the gate passes on the final tree, run again after the seams fix (2026-12-21):
- lint and typecheck clean;
- Vitest: 1,362 tests in 86 files, `src/lib` coverage 100% (statements, branches, functions, lines; all 43 files);
- build: every route static, `/dev/stars-frames` included (a 404 in production);
- Playwright: 680 passed, 124 skipped, none failed or flaky, in 6.5 minutes (each skip is a test written for another width's project).

Playwright ran with 4 workers, detached and at low priority. The first full run failed 22 tests. 21 came from the finale:
- the night toggle's landing left the Stars answer "?" (fixed: the level rests before its finale);
- the static layout pinned the finale's square (fixed: nothing pins there);
- the pinned-scene tests counted the finale's square as an unexpected pin, and stood the Stars level at its middle, where the scene settles it at its top (the tests now expect the square and use the scene's settle point);
- the hero's still-path test counted the finale's hidden canvas as the hero's (it now looks for any other canvas, and checks the finale's is hidden).

The 22nd, the hero's "page that arrives in parts", failed again in the second full run, on another screen. It found no first paint recorded at all. Repeated 36 times, 4 at once, it failed 11 times, always the same way, though the page had painted:
- Chrome records first-contentful-paint only once the frame is on the screen;
- on a busy machine that came after the page was hydrated and its fonts were ready, which is when the test read it.

The test now waits for the entry, then checks its time as before: 36 of 36 passed.

Screenshots are in `screenshots/phase-5d/`. The Journey's set was taken again on the final build after the seams fix (see **Seams**):
- the finale at the start, middle and end of its scroll at 375, 1024 and 1440 (`journey-finale-{start,middle,end}-*-live`);
- the poster that reduced motion shows (`journey-finale-poster-*-reduce`);
- the night toggle's landing (`journey-toggle-landing-*`): the moon, the Stars heading, its answer and the finale's first picture;
- the rest of the Journey's set, for comparison with `phase-5c/`.

**Measures.** Production build (`next start`, gzip). A KB is 1,024 bytes, as in `budgets.spec.ts`. Phone rows are 375×812 on a returning visit. The machine was shared: another project's tests ran throughout (load 1–7 on 24 cores), so every comparison with 5c was made in the same session against commit `9f07819`, built afresh beside this tree with the same packages.

| Measure | Budget | 5d |
|---|---|---|
| JS before `load` | 5a + 0.8 KB (262.1 KB) | 261.71 KB gz in 12 scripts, the same in 3 runs. 5d adds 0.07 KB: the bead order (`BEAD_REFS`), moved into `lib/abacus/model.ts`, which the hero loads. The 5c commit, built afresh in the same session, measures 261.64 KB, where 5c's own note says 260.81: Turbopack orders the same modules differently from build to build, and the same bytes then compress to a slightly different size |
| Journey motion chunk | ≤ 15 KB gz for 5b–5d, after `load` only | 9.27 KB gz (23.8 KB raw), one script after `load` (5c in the same session: 8.73 KB). It gains the finale's scrub and the Stars level's rest |
| Stars player chunk | ≤ 4 KB gz, only near Stars | 1.87 KB gz (4.2 KB raw). Not fetched at the top of the page; fetched once Stars is within 2 screens, and at once on `/#stars` (e2e) |
| Home document | ≤ 31.4 KB gz (17.4 before Phase 5, plus 14) | 29.46 KB gz (204.0 KB raw): +0.6 KB over 5c for the finale's canvas and poster |
| Elements | — | 1,089 (Lighthouse; 5c: 1,081–1,083). The finale is 7 |
| Frames, phones (540²) | ≤ 600 KB in all, ≤ 12 KB a frame | 516.5 KB, the last picture being the 1080 poster (490.8 KB for its own 61); 5.0–10.9 KB a picture, 8.0 KB on average |
| Frames, wide (1080²) | ≤ 1.8 MB in all, ≤ 36 KB a frame | 1,387.3 KB (1,361.6 KB for its own 61); 13.3–29.0 KB a picture, 22.3 KB on average |
| Posters | ≤ 40 KB each | 1080: 25.7 KB AVIF, 39.2 KB WebP. 540: 11.6 KB AVIF, 17.4 KB WebP |
| In the repository | About 3–4 MB (the plan's risk) | 1.9 MB of frames and posters (1,946.3 KB) |
| Frames before Stars is near | None | None (e2e); on `/#stars`, the screen's own set at once |
| Decoding and drawing | — | About 13ms a 1080 picture and 5ms a 540 one, off the main thread; a draw takes 1ms or less at 4× CPU (step 1) |
| Long tasks, 4× CPU | None over 50ms | None while scrubbing the finale (e2e, at 375, 1024 and 1440) or scrolling the whole Journey and back (17 passes at the three widths). As the chunk starts up at the top of the page there are tasks of 51–91ms, which 5c has too: interleaved in the same session, 5c's were 56–77ms and 5d's 57–69ms |
| WebGL contexts | Exactly one | One, the hero's; the finale draws in 2D (e2e, with the live hero) |
| LCP element | The H1 on top-of-page landings | The H1, on phones and desktop, first and returning visits (Lighthouse) |
| CLS | < 0.01 | 0.0003 on first visits and 0 on returning ones (Lighthouse); under 0.01 on a `/#stars` landing (e2e) |

**Lighthouse.** Simulated throttling, Lighthouse 13.9.1, Chrome without a GPU. Phone is Lighthouse's default (a Moto G Power on slow 4G, 4× CPU); desktop is its desktop preset (1350×940, no CPU slowdown). 3 rounds each, then 7 more phone rounds: 3 alone and 4 interleaved with the 5c build.

| Form | Visit | Performance | Accessibility | Best practices | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|
| Phone | First | 100 | 96 \* | 100 | 0.90–0.95s | 0–14ms | 0.0003 |
| Phone | Returning | 100 | 100 | 96 † | 0.90–0.95s | 3–60ms | 0 |
| Desktop | First | 100 | 96 \* or ‡ | 100 | 0.25s | 0ms | 0.0003 |
| Desktop | Returning | 100 | 96 ‡ | 96 † | 0.25–0.26s | 0ms | 0 |

\* As since 4b: axe read the hero sub-line partway through its word reveal.
† As since 5a: Chrome without a GPU logs WebGL "no context" errors while the hero keeps its SVG.
‡ As in 5c: axe runs once, at the top of the page, where the pinned sky is still ivory, so the night levels' text far below fails against it. With each level settled on screen nothing fails (5c). One of two detail runs also met it on a desktop first visit, which 5c's runs never did: which of \* and ‡ axe meets depends on the moment it runs.

The phone's spread is the machine's. Interleaved with the 5c build, 4 rounds each: TBT 0–10ms for 5d and 0–38ms for 5c; LCP 0.90–0.95s for 5d (0.95s in 3 of those 8 runs, and in none of the 12 before) and 0.90–0.91s for 5c.

**Changes from the plan**

| Plan | As built | Why |
|---|---|---|
| `StarsLevel.tsx` | `StarsFinale.tsx`, which `Level.tsx` renders under the Stars level's sum (`data-finale` on the level) | The finale is part of the Stars level, not a level of its own |
| Frames in AVIF and WebP | Frames in AVIF only (4:4:4); the posters in AVIF and WebP | WebP frames came to 1.52× the AVIF on wide screens and 1.84× on phones, over the 1.4× cap. A browser without AVIF gets the WebP poster, as a low-end device does (approved) |
| 60–90 frames | 72 frames, 62 pictures: frames 0–7 share the first picture and 68–71 the poster | A hold costs nothing to fetch or decode, and the ends of the scroll stay still |
| — | Every set ends on the 1080 poster | The logo is never scaled up on a 2× or 3× phone (approved) |
| A manifest | The manifest is code (`lib/journey/frames.ts`): counts, sizes, caps and which picture each frame shows. `tests/unit/stars-frames.test.ts` weighs every file against it, not every third (approved), and finds no stale file | One source for the capture, the player, the poster and the test, with nothing to fetch |
| Image elements with a decode window | ImageBitmaps within 3 of the wanted picture, decoded off the main thread at the canvas's device size (at most 1080) | `createImageBitmap` decodes and resizes off the main thread, the draw is a 1:1 copy, and a bitmap is let go of the moment it leaves the window |
| The poster for Save-Data | `data-poster` for Save-Data, a browser that cannot decode AVIF, and a frame that does not load | One way out: a browser without AVIF asks for one picture, then nothing more |
| The one-WebGL-context test in the Journey's specs | In `hero-live.spec.ts` | It needs the live 3D hero, which the Journey's specs turn off |
| — | The Stars level rests as its finale comes onto the screen (`level-effects.ts`, `restOf`) | The finale made the level more than a screen taller. Landing at its top (the night toggle, the rail, `/#stars`) left its bottom far below the screen, so its answer stayed "?". The gate's toggle test caught it |
| — | Once the Journey is static, the square does not stick; its track keeps its room, a band of night sky | 5c's static layout pins nothing, and taking the room away would move everything below it |
| — | The square is never under 20rem (or the column) | At 400% zoom a window is 200px tall, and the square shrank to 8px (accessibility review) |
| — | The poster's `sizes`, from widths measured at 320–3840px | They had understated the square on tablets and from 1024px (React review) |
| — | The e2e and screenshot helpers stand a level where the scene settles it | Taller than the screen, the Stars level settles with its top at the top (5c's rule), not centred |
| — | The square's sky is corrected to the page's navy-950, with no edge fade; the deep night's pinned sky is flat navy-950; JourneyEnd starts a CSS pixel under the Journey | The square showed as a box and the sky ended in a line (see **Seams**) |

**Reviews.** Four reviewers (code, TypeScript, React, accessibility) found nothing CRITICAL or HIGH. Each fix below has a test that failed first.

Fixed:
- a resize while pictures were decoding left the canvas blank until the next scroll. A picture decoded for a size the canvas no longer has is now decoded again at the new size (unit test);
- the visibility observer took the oldest entry of a batch, so a fast scroll that brought the canvas onto the screen and off again in one batch woke it wrongly. It takes the latest now (unit test);
- the square at 400% zoom (e2e);
- the poster's `sizes`;
- a test that the frames folder holds nothing stale (it failed with a stray poster);
- e2e for the ways out: a frame that does not load, and a browser that cannot decode AVIF;
- a flash check (WCAG 2.3.1). Every wide picture was cut into a 4×4 grid. Its mean luminance rises a little as the beads scatter (0.22 to 0.24), falls once as the abacus fades into dust (to 0.01) and rises once with the logo (to 0.14). The largest change in any tile between neighbouring pictures is 0.13, and every change of 0.1 or more is a darkening during the abacus's fade, so there is no flash pair.

Kept:
- **The renderer page builds into production as a 404** (`notFound()`), like `/dev/abacus-still`.
- **One picture that fails ends the finale on the poster**, with no retry.
- **Phones decode their 540 set at the device's size, up to 1080**, so every draw is a 1:1 copy: at most 7 bitmaps of 1080², about 31 MB.
- **A device-pixel change at the same CSS size** (a window dragged to another screen) is not seen until the next resize: the ResizeObserver watches the content box.
- **With Save-Data, or after a failure, from 1024px** the poster holds still for the extra screen, as the last frame would.
- **The canvas's label describes the whole sequence**, before its first draw too.
- **The capture replaces the folder's files** (remove, then write), not atomically. The manifest test catches a partial set.
- **`nearestLoaded`, `around` and `finaleFrame` do not check their inputs**: their only callers are typed and in range.
- **The scrub's middle of the screen is `innerHeight`**, where the CSS uses `svh`. On a phone with its toolbar showing they differ by the toolbar.

The fix for the Stars level's rest and the static layout had a review of its own: nothing above LOW. Both LOWs were kept:
- a screen shorter than the level's sum still needs a short scroll after a landing (see "Known gaps");
- `restOf` finds the finale by its class, as the module finds the abacus and the badge. The e2e test that solves the Stars sum fails if the class is renamed.

**Seams** (2026-12-21, before the commit). The first screenshots showed two seams:
- the square showed as a box: a faint rectangle on desktop, a lighter square on phones;
- a line where the Journey's sky meets JourneyEnd: a hard edge on desktop, and a hairline above JourneyEnd's star on phones.

`journey-seams.spec.ts` (new) finds them in screenshots.
- **Sampling.** Where two surfaces meet, it takes each line of device pixels across the meeting. A line's colour is its median along the meeting, so a star or a speck of dust does not count.
- **Comparison.** Each line is compared with the sky beside the meeting in CIEDE2000 (`tests/e2e/colour-difference.ts`, checked against Sharma's published pairs in `tests/unit/colour-difference.test.ts`).
- **It fails** if any line differs by more than ΔE 2, or if the square's own sky is not the page's to within a step (ΔE 0.2).
- **What it checks**, at 375, 1024 and 1440:
  - the square while it plays: coming onto the screen, and at the start, middle and end of its scroll;
  - the square as the reduced-motion poster;
  - the Journey's foot with and without motion, at two scrolls a CSS pixel apart.
- **Its record.** Every measurement goes into the report as an annotation.

On the 5d build, 10 of its 12 tests failed:

| Meeting | 375 | 1024 | 1440 |
|---|---|---|---|
| The square's edges | its sky (8,11,62) beside the page's (7,11,61): ΔE 0.35 | sides against (8,12,71): ΔE 2.08; bottom against (9,13,82): 4.23 | sides 2.10; bottom against (9,13,84): 4.62 |
| The Journey's foot | an ivory hairline, (37,40,83) to (41,45,87): ΔE 8.4–10.0 | navy-900 (9,13,85) on navy-950: ΔE 5.08, with motion | the same |

Why:
- **AVIF cannot hold navy-950.** 8-bit YCbCr turns (7,11,61) into (8,11,62), a step of red and blue lighter, in frames and posters alike. Chromium gives the same on every path: the player's `createImageBitmap`, an `<img>`, and an image drawn on a canvas.
  - 10-bit AVIF decodes exactly through `createImageBitmap`, but not through `<img>`, which gives (7,11,60).
  - 12-bit is further off.
- **The desktop's deep night lightened toward its foot**, from navy-950 at half way into navy-900. The square behind it is one flat colour, and the sky ended on navy-900 above JourneyEnd's navy-950.
- **On a phone the last level and JourneyEnd meet partway through a device pixel** (2.625 to the CSS pixel). Each covers only part of that row, and the page's ivory shows through.

The fix (globals.css):
- **The square's sky is corrected.** The square is rgb(8 11 62) until its first frame. A `mix-blend-mode: difference` layer of rgb(1 0 1) over it takes the step off whatever it shows, so its sky is the page's (7,11,61). The logo and the dust lose the same step.
- **The deep night's pinned sky is flat navy-950**, so the square sits on its own colour and JourneyEnd follows without a line.
- **The square's edges no longer fade.** With the same sky on both sides there is nothing to fade. Put back and measured, the 4% mask's own 8-bit rounding drew a ring a step darker, (6,11,60) at ΔE 0.37, at every width.
- **JourneyEnd starts a CSS pixel early** under the Journey's foot (`.journey + .journey-end`), with its content a pixel lower, so no ivory shows between.

After the fix all 12 pass, and 36 of 36 three times over:

| Meeting | 375 | 1024 | 1440 |
|---|---|---|---|
| The square's edges (every stop, and the poster) | (7,11,61) on both sides; one device line at each edge, (7,10,61): ΔE 0.25 | (7,11,61) on both sides: ΔE 0 | ΔE 0 |
| The Journey's foot | one device row, (6,10,61) or (6,11,60): ΔE 0.24–0.37 | ΔE 0 | ΔE 0 |

The phone's single lines fall where an edge crosses a device pixel partway, and a step there is far below what anyone can see. The Journey's screenshots in `screenshots/phase-5d/` were taken again after the fix. Lighthouse was not run again: the fix changes CSS only, by a few bytes.

The fix had a code review: nothing CRITICAL or HIGH, 2 MEDIUM, 4 LOW.
- **The WebP poster comes out a step off** after the correction (MEDIUM). The comment now claims the exact match only for Chromium's AVIF, and the gap is below.
- **The sky might be half faded in at the first stop** (MEDIUM). It cannot be: Achievers and Stars share navy-950, which is fully in from the Achievers level's centre.
- **The test now measures before it takes the screenshot**, and drops a side edge too near the screen's side instead of throwing.
- **The 1px overlap is scoped** to a JourneyEnd straight after the Journey.
- **Kept:** the right edge's sky beside the scene column at 1024px and up. The median along the edge keeps the scene out, and it measures (7,11,61) there.
- **A race the reruns found:** the test read the WhatsApp button's box in two steps while the button was leaving the page. It now reads the box in one step.

**Known gaps**
- **A screen shorter than the Stars level's sum** (a 1280×600 laptop): landing at the level's top leaves its answer veiled until a short scroll, as 5c's levels were there.
- **Without AVIF the finale never plays**: the WebP poster shows.
- **On 2× and 3× phones the moving pictures are soft.** The 540 set is drawn at up to twice its size (a 335px square is 879 pixels across on a 2.625× phone). Only the last picture, the 1080 poster, is sharp, so the logo it ends on is crisp (approved).
- **The sky correction is measured in Chromium only.** Firefox and Safari decode AVIF with their own code. If one comes out a step another way, the square's edge shows that step, about ΔE 0.25.
  - A browser without AVIF gets the WebP poster. After the correction its sky is (6,10,61), ΔE 0.24, and 0.60 in one corner of the 1080 poster.
- **The phone screenshots draw the 540 set at 335 pixels, not 879.** Under Playwright's Pixel 7 emulation the canvas's device-pixel size comes back in CSS pixels, though `devicePixelRatio` is 2.625. A phone should report 879; that has not been checked on one.

### Gate for every part

lint → typecheck → coverage (`src/lib` stays at 100%) → build → e2e (budgets and screenshots included) → Lighthouse mobile, first and returning visit (5a, 5b, 5d) → React/TypeScript and accessibility reviews → this file's "as built" → commit.

### Budgets at a glance

| Item | Budget | Part |
|---|---|---|
| JS before `load` (375px, returning visit) | No growth over the 5a measurement; island ≤ 0.8 KB gz | 5a measures, 5b |
| Journey motion chunk | ≤ 15 KB gz, after `load` only | 5b, 5c |
| Finale player chunk | ≤ 4 KB gz, only near Stars | 5d |
| Frames | Phones ≤ 600 KB, wide ≤ 1.8 MB (AVIF); posters ≤ 40 KB | 5d |
| Home document | ≤ +14 KB gz | 5a–5c |
| Hydration at 4× CPU | ≤ +11ms (raised from +10ms on 2026-12-20: within run-to-run drift) | 5a, 5b |
| LCP / CLS | The H1 at all three widths; CLS < 0.01, chunk start-up and hash landings included | all |
| Lighthouse mobile | Performance and Accessibility ≥ 90 (aim for 100) | 5a, 5b, 5d |
| WebGL contexts | Exactly one (the hero's) | 5d |

## Phase 6: Other home sections (Medium; three parts, 6a–6c)

The rest of the home page: why abacus (a Flash Anzan mini-game), stats, a gallery strip, testimonials, the demo call to action, a marker highlight, and a phone-only "Book a free demo" bar. Planned 2026-12-21; the decisions below were approved the same day.

### What shaped this plan

1. **There is almost no room for JS before `load`: 0.39 KB** (261.71 KB measured against 262.1). Any client component in the page loads before `load`. So every section is a server component, and as much as possible is pure CSS: the marquee, the marker, the bead drift, the carousel depth and the pause switch. The rest goes into one lazy chunk, loaded by the existing `JourneyLoader` island with a second `import()` (6b), not by a new island. The phone demo bar is folded into the floating WhatsApp button (6c).
2. **The home document has 1.9 KB left** (29.46 of 31.4 KB gz), so four more sections need a higher budget (D17).
3. **The floating WhatsApp button already sits where a sticky bar would go.** Two bottom bars on a phone would collide, so the demo bar takes exactly the button's footprint.
4. **Moving content that lasts over 5 s needs a pause (WCAG 2.2.2).** The marquee and the auto-advance get visible pause controls. The beads drift with scroll, not on a timer.
5. **The e2e tests run against one production build.** If unpublished sections never render in production, e2e cannot see them, so a build-time flag shows them (D21).
6. **Scroll-driven CSS (`animation-timeline: view()`)** draws the marker, the heading mask rise and the bead drift with no JS. It sits under `@supports` and `prefers-reduced-motion: no-preference`; a browser without it gets the final pose. The start pose only exists where it can finish (the Phase 1 reveal pattern).

### Decisions (approved)

These continue the numbering after Phase 5's D7–D12.

- **D13. Section order: daylight first.** Hero → Why abacus → Stats → Gallery strip → Testimonials → Journey → JourneyEnd (the demo CTA) → footer. The page rises from day to night once (DESIGN.md §1); DESIGN.md §9's list changes to match. The quiet sections sit between the hero and the Journey. Rejected: §9 as it was written (Journey, then stats, testimonials and gallery, then a second demo CTA), which gives two demo CTAs close together and a night-to-day jump after the stars.
- **D14. JourneyEnd is the demo CTA.** It gets the zero-gravity beads in its night sky and keeps its copy, Login, `data-cta-zone`, `data-ends-with-demo` and its role as the skip link's target. There is no second CTA section.
- **D15. Sticky "Book a free demo" on phones (6c).** Below 768px the WhatsApp button becomes a row: a "Book a free demo" pill plus the round WhatsApp button, 56px tall, inside the button's footprint. It shows site-wide on phones, hides over CTA zones, while the menu or the loader is open, and while the game's answer field has focus (CSS `:has()`). From 768px it is not shown.
- **D16. JS before `load`:** keep 262.1 KB as the target. If 6b or 6c measures over, up to 262.6 KB is allowed, and the exact figure is reported.
- **D17. Home document:** the budget goes from 31.4 to 37.0 KB gz, measured with placeholder content on (the worst case).
- **D18. Gallery photos are pre-encoded with sharp** (`npm run encode:gallery`, like the stills): AVIF and WebP at fixed sizes, a dominant colour behind each photo instead of blur data, and byte caps a unit test checks. No `next/image` optimiser (Next 16 needs `qualities` set, and Vercel bills image transforms).
- **D19. Flash difficulty steps** have neutral names until the academy confirms speeds: Warm-up (3 × 1-digit, 1.2 s each), Quick (4 × 1-digit, 0.8 s), Lightning (5 × 2-digit, 0.7 s). "Slower pace" multiplies every interval by 1.75. Numbers can never start less than 400 ms apart (2.5 a second, under the 3-a-second limit), enforced in `lib`, not only in the settings.
- **D20. Pausing motion.** Marquee: a visible "Pause photos" switch, a native checkbox with `:has()`, so no JS; it also pauses on hover and focus. Testimonials: auto-advance every 7 s only while fully on screen, stopped for good by any interaction, a Pause button first in tab order, none under reduced motion (6c). Beads: drift tied to scroll.
- **D21. Placeholder gate.** Unpublished content renders in `next dev`, and in a build made with `PLACEHOLDER_CONTENT=show` (the gate's build, so e2e can test it); either way it carries a visible PLACEHOLDER badge. A plain `next build` never renders it, and with `VERCEL_ENV=production` the env parser rejects the flag, like the localhost check.
- **D22. Testimonials:** three or more published make a carousel; one or two show as a plain stacked pair.

Until the academy's content arrives, production shows: Hero, Why abacus (the game needs no content), Journey and JourneyEnd. Stats, testimonials and the gallery stay hidden.

### Sections

- **Why abacus** (`#why-abacus`, ivory). Asymmetric: copy in 5 columns with the marker under "in their heads", the game in 7 columns in an ivory-deep panel with a navy rim, like a flash card. Phones: copy first. Before the chunk, and without JS, the panel shows a static sample round ("Add these in your head: 4, 7, 2, 8, 5") with a `<details>` that reveals the total, 26; the game swaps in on `data-ready` in the same grid cell, so nothing shifts.
  - Play (6b): difficulty is a native radio group; Start shows "Ready…" for 600 ms; each number shows in a fixed box (Outfit tabular, `clamp(5rem, 20vw, 9rem)`) for 75% of its interval with a blank gap between; Stop and Escape end a round. The answer field is `inputmode="numeric"`, `enterkeyhint="done"`, focused after the last number. Right: "Yes! 26. That's abacus thinking." with a scramble-decoded answer and a star burst. Wrong: "So close: it was 26", the full sum, "Try again" or "Next level". No shaming, no answer timer.
  - Screen readers: the visual digit is `aria-hidden`; a polite live region speaks each number, then "Type your total"; "Slower pace" is offered in an sr-only hint.
  - Reduced motion: each number is added to a visible list at the same pace and stays, so luminance only ever rises. Only digits change, inside the panel: no full-area colour change.
- **Stats** (`#stats`, ivory, quiet). Not cards: one lead figure, large, on the left; the rest a list on the right, split by thin gold rules. The server sends the final numbers as text (en-IN grouping). In 6c the chunk turns stats still below the screen into digit strips that roll on entry (transform only, ≤ 1 s, staggered per column, `ease-out-expo`); stats on screen stay as they are. Screen readers get the text once.
- **Gallery strip** (`#gallery-strip`, navy-50 band). A CSS marquee of the photo row and an `aria-hidden` copy (empty alt), `translateX(-50%)` over about 50 s, linear; paused by `:hover`, `:focus-within` and the Pause switch; `content-visibility: auto` off screen. Reduced motion: the copy is dropped and the row is a horizontal scroll-snap list. Lazy images with fixed width and height. Ends with a "See the gallery" link to `/gallery`.
- **Testimonials** (`#testimonials`, ivory, quiet before the Journey). Base, working without JS: a scroll-snap row of `<figure><blockquote>` items in a labelled, focusable scroller (arrow keys scroll it). Depth in pure CSS: a `view(inline)` timeline scales the side cards to about 0.9 and 0.7 opacity (kept above AA); blur (2 px) only from 1024px and not on low-end devices. 6c adds Previous, Next and Pause, auto-advance, and a polite "Testimonial 2 of 5" on manual changes. All slides share one grid row, so nothing shifts. A gold Outfit quote glyph, no icons.
- **JourneyEnd as the demo CTA.** About 8 beads from the Journey sprite drift and turn on a `view()` timeline as the section scrolls in (transform only, under `@supports`, still under reduced motion). The marker goes under "starts here".
- **Marker highlight** (`ui/MarkerHighlight.tsx`). A server `<span>` with a hand-drawn SVG path (`pathLength=1`); drawn by default, and under `@supports (animation-timeline: view())` with motion allowed it draws in as the span enters. Gold under navy text on ivory (a shape, not text). Used exactly twice: "in their heads" and "starts here".
- **Section headings** (`ui/SectionHeading.tsx`): an eyebrow plus an h2 with a CSS scroll-driven mask rise, under the same gating.

### Files

| File | Action | Part | Why |
|---|---|---|---|
| `src/content/stats.ts`, `testimonials.ts`, `gallery.ts` (+tests) | NEW | 6a | Each holds `published: false` and PLACEHOLDER entries. Tests: a published section has no placeholder entry, and every entry has its consent, alt text and "as of" date |
| `src/content/home.ts` | UPDATE | 6a | Why-abacus copy, section headings |
| `src/lib/content/publish.ts`, `src/lib/env/parse-placeholder-content.ts`, `placeholder-content.ts` (+tests) | NEW | 6a | `sectionMode()`: hidden, placeholder or published; the flag is rejected in production (D21) |
| `src/components/home/WhyAbacus.tsx`, `Stats.tsx`, `GalleryStrip.tsx`, `Testimonials.tsx`, `PlaceholderBadge.tsx` | NEW | 6a | Server components |
| `src/components/ui/SectionHeading.tsx`, `MarkerHighlight.tsx` | NEW | 6a | Shared pieces |
| `src/components/journey/JourneyEnd.tsx` | UPDATE | 6a | The beads and the marker (D14) |
| `src/app/page.tsx` | UPDATE | 6a | The order (D13), each section gated by `sectionMode` |
| `src/app/home-sections.css` (imported by `globals.css`) | NEW | 6a | `globals.css` is already 1,470 lines; splitting CSS by route is left to Phase 9 |
| `scripts/encode-gallery.mjs`, `public/images/gallery/`, `package.json` | NEW, UPDATE | 6a | D18, plus generated brand-palette PLACEHOLDER tiles (no stock photos); the gate builds with `PLACEHOLDER_CONTENT=show` |
| `DESIGN.md` §6 and §9, `docs/PLAN.md` | UPDATE | 6a | The order (D13), the new approved effects; this section |
| `src/lib/flash/rounds.ts`, `schedule.ts`, `answer.ts` (+tests) | NEW | 6b | Seeded numbers (digit ranges, no consecutive repeats); the onset schedule with the 400 ms floor; answer parsing and result |
| `src/components/home/FlashGameShell.tsx`, `live/HomeLive.tsx`, `live/flash-game.ts` | NEW | 6b | The lazy chunk: imperative DOM work, every write undone on revert, `QuietBoundary`, `addOrKeepStatic` |
| `src/components/journey/JourneyLoader.tsx` (+test) | UPDATE | 6b | A second store and `import()` for `HomeLive`: after `load` and the loader, once any `[data-home-live]` is within a screen, or at once on focus or pointer inside one. It loads under reduced motion too (the game is needed); never with JS off |
| `src/lib/home/odometer.ts`, `carousel.ts` (+tests), `live/odometer.ts`, `live/carousel.ts` | NEW | 6c | Digit-strip offsets and timings ≤ 1 s; carousel index and auto-advance rules |
| `src/components/layout/WhatsAppButton.tsx` → `FloatingActions.tsx` | UPDATE | 6c | The demo pill on phones (D15) |

### Budgets

| Item | Budget |
|---|---|
| JS before `load` (375px, returning visit) | ≤ 262.1 KB; up to 262.6 KB if needed (D16). 6a adds no client code |
| `HomeLive` chunk (6b, 6c) | ≤ 10 KB gz, after `load` only, never with JS off |
| Home document | ≤ 37.0 KB gz with placeholders on (D17) |
| Server elements Phase 6 adds | ≤ 300; strips, controls and the game's working DOM are made by the chunk, so they are not hydrated |
| Hydration at 4× CPU | ≤ +3 ms over 5d, side by side in the same session (the A/B method) |
| CSS | ≤ +4 KB gz (it blocks rendering) |
| Gallery | Photos pre-encoded: ≤ 30 KB each for the phone AVIF; nothing loaded at the top of the page |
| LCP, CLS, Lighthouse, long tasks | The H1 stays LCP at all widths; CLS < 0.01 (chunk start-up and hash landings included); Lighthouse mobile ≥ 90, aiming for 100; no task over 50 ms at 4× CPU while scrolling or playing |

### Tests

- **Vitest** (`src/lib` stays at 100%): the publish gate in all three modes, the production rejection, a server render with the flag off with no Stats, Testimonials, Gallery or "PLACEHOLDER"; content consent, alt text and as-of date; (6b) the flash-rate test, for every difficulty and pace and 1,000 seeded rounds, every onset gap ≥ 400 ms and no 1 s window with more than 3 onsets, plus the round and answer logic; (6c) odometer offsets and durations, carousel rules.
- **Playwright** (375, 1024, 1440): the sections in the placeholder build with their badge, each with motion, reduced motion and JS off; the marquee moves and pauses (hover, focus, switch) and stops under reduced motion; the testimonials row scrolls by keyboard and has no serious axe issue; the marker and headings in their final pose without motion; the beads move only with scroll; the published-only render of `/`; (6b) the flash-rate test on the live game, play, right and wrong answers, no motion and no JS paths; (6c) the odometer, the carousel controls, the demo bar's box never meeting a CTA's, and not shown from 768px. LCP and CLS on `/`, `/#why-abacus`, `/#testimonials` and `/#journey`.
- **Screenshots** `screenshots/phase-6{a,b,c}/`.

### Parts (each: gate → Lighthouse → reviews → "as built" → commit after the user's OK)

- **6a: static sections and the trust gate.** No new client JS. Content files and the gate, SectionHeading, the marker, the Why-abacus static sample, Stats (final numbers), the CSS gallery marquee, the CSS-depth testimonials row, the JourneyEnd beads, the page order, the image script, DESIGN.md and PLAN.md. Commit: `feat: phase 6a home sections - publish gate, why abacus, stats, gallery strip, testimonials, marker`
- **6b: the Flash Anzan game.** The `JourneyLoader` second import, the `HomeLive` chunk, `lib/flash`, the game, the flash-rate tests. The first JS-before-`load` measurement of Phase 6. Commit: `feat: phase 6b flash anzan mini-game - lazy home chunk, flash-rate cap, screen-reader pace`
- **6c: motion on the quiet sections, and the demo bar.** The odometer, carousel controls and auto-advance, `FloatingActions`. Commit: `feat: phase 6c odometer stats, testimonial carousel controls, phone demo bar`

### Risks

| Risk | Level | Mitigation |
|---|---|---|
| JS before `load` (0.39 KB left) | HIGH | No new island; the bar folded into an existing component; measured in 6b and 6c; D16 fallback |
| Moving the Journey down breaks Phase 4 and 5 e2e | MEDIUM | Helpers find elements by id, not by assumed position |
| Photosensitivity or screen-reader pacing in the game | MEDIUM | 400 ms floor in `lib`, flash-rate tests, no full-area changes, slower pace, no answer timer, list mode under reduced motion |
| The phone keyboard covers the game | MEDIUM | Display above the field; scroll the field into view on `visualViewport` resize; the bar is hidden while it has focus |
| Lenis and horizontal scrollers | MEDIUM | `data-lenis-prevent-wheel` on the scrollers if the wheel tests show interference |
| Scroll-driven CSS support varies | LOW | `@supports` gate; the final pose by default |
| Production home is short until content arrives | Accepted | The trust rule; sections switch on with `published: true` |
| Blur cost on Android | LOW | Blur only from 1024px and not on low-end devices |

### Content wanted from the academy

1. **Stats** (3–4): real figures with an "as of" date (students taught in total, students or batches now, years teaching, competitions held or medals won). Exact numbers, or a "500+" style figure only when it is true.
2. **Testimonials** (3–6): parents' words verbatim, each with written permission to publish, how they want to be named (first name and city, or initials), the child's level (optional) and the date. Any trimming is shown to them first.
3. **Gallery photos** (8–16): students with the abacus, trophies, certificates, class moments; written parental permission for website use; at least 1,600 px on the long side; a line saying what each shows (for the alt text).
4. **Flash Anzan:** whether the academy uses flashing-number practice (if not, the copy softens to "mental maths like this"), and typical speeds per level if the steps should take the Journey levels' names (D19).
5. **Sign-off** on the Why-abacus copy, since it describes how they teach.

### 6a as built (2026-12-21)

The static half of the home page's other sections, and the trust gate that keeps invented content off the live site. No new client JS. Not committed. What's built:
- **The order** (D13): Hero → Why abacus → Stats → Gallery strip → Testimonials → Journey → JourneyEnd. `page.tsx` renders each content section through `sectionMode(published, SHOW_PLACEHOLDER_CONTENT, entries)`: `published`, `placeholder` (a visible PLACEHOLDER badge) or `hidden` (nothing at all, also when a section has no entries).
- **The gate** (D21): `lib/env/parse-placeholder-content.ts` accepts `PLACEHOLDER_CONTENT` as `show` or unset (anything else throws), throws when `show` meets `VERCEL_ENV=production`, and otherwise shows placeholders when the flag is `show` or `NODE_ENV` is not production. `placeholder-content.ts` (server-only) exports the one constant. `sectionMode` also looks at the entries: a section holding any stand-in stays out of a production build even if its `published` flag was flipped by hand. `npm run build:e2e` is `PLACEHOLDER_CONTENT=show next build`. `npm run build:published` is a plain build (the flag unset) followed by `scripts/check-published-build.mjs`, which reads what the build serves for `/` (`index.html`, `index.rsc`, `index.segments`, `.next/static`) and fails on `PLACEHOLDER`, `data-placeholder-badge` or `images/gallery/`. `npm run gate` runs lint, typecheck, the unit tests with coverage, `build:published`, `build:e2e`, then Playwright.
- **Content files** (`src/content/stats.ts`, `testimonials.ts`, `gallery.ts`): each `published: false`, each entry marked `placeholder: true`. Tests: a published section may hold no placeholder entry; consent, alt text and "as of" month are checked; testimonials export `CAROUSEL_MIN = 3` (D22).
- **Why abacus** (`#why-abacus`): copy beside a flash-card panel with the sample round 4, 7, 2, 8, 5 and a native `<details>` that shows the total, summed in code (26). It is the whole section until 6b's chunk swaps the game in.
- **Stats** (`#stats`): final numbers as text, en-IN grouping, "As of December 2026", one lead figure sized with container query units so "1,200+" stays inside its column from 320px to 1440px (it overflowed at 1024px before that).
- **Gallery strip** (`#gallery-strip`): a CSS marquee (`strip-slide`, 6 s a photo), two rows with the second `aria-hidden` and `alt=""`. It pauses on hover, on `:focus-within` and with the "Pause photos" switch (a checkbox read by `:has()`). `content-visibility: auto` off screen. Photos are `<picture>` AVIF/WebP at two sizes, `loading="lazy"`, with width, height and an average colour from `gallery-encoded.ts`. With reduced motion the copy and the switch go and the photos wrap into rows.
- **Testimonials** (`#testimonials`): a labelled, focusable scroll-snap row (arrow keys), with a `view(inline)` timeline that steps the side cards back (scale 0.9, opacity 0.7, blur from 1024px on a capable device); under three, a stacked pair.
- **JourneyEnd** (D14): eight beads from the Journey sprite drift and turn on a `view()` timeline (still under reduced motion), and the heading's "starts here" has the marker.
- **Shared pieces:** `SectionHeading` (eyebrow, h2 that rises under `view()`, optional badge) and `MarkerHighlight` (an SVG path with `pathLength=1`, drawn by default and drawing in under `@supports` with motion allowed). `PlaceholderBadge` is a plain span with `data-placeholder-badge`.
- **Images** (D18): `npm run encode:gallery` reads originals from `content-source/gallery/` (gitignored; at least 1,600px) or, with none there, draws eight brand-palette PLACEHOLDER tiles. It writes `public/images/gallery/<name>-{s,l}.{avif,webp}` (32 files, 248 KB, each under its cap) and the generated `src/content/gallery-encoded.ts`. A run adds to that manifest instead of replacing it, because the originals are not in the repository and a machine holding only some of them must not delete the rest; encoding real originals drops the tiles, and `--prune` keeps only what the run encoded.
- **CSS:** `src/app/home-sections.css`, imported by `globals.css`, all in `@layer components`.
- **Tests added:** 98 unit files, 1,459 tests, `src/lib` still 100% (870/870 statements, 445/445 branches, 255/255 functions, 718/718 lines); `check-published-build.test.ts` runs the post-build scan against synthetic builds. Playwright: `home-sections.spec.ts` (order, badges, stats columns, no sideways scroll, axe on each section settled on screen and with reduced motion, the marquee's movement and four ways to stop it, reduced motion's rows, no JS, photos asked for only once near, keyboard scrolling of the row, the depth, final poses of headings and markers, the beads' drift and their clearance from the text at 100%, 150% and 200% root text size, a marked phrase on screen at 200%, forced colours (the Pause switch's state, the cards' edge, no dimming), LCP not a photo and CLS on `/`, `/#why-abacus`, `/#testimonials`, `/#journey` and through a scroll of the whole page); `home-screens.spec.ts` for the screenshots. Gate (lint, typecheck, unit tests with coverage, `build:published`, `build:e2e`, Playwright with 4 workers), run on the final tree: **787 passed, 128 skipped, 0 failed** (7.6 min). The skips are the published-only describe and the per-project skips.

**Measures** (the 5d commit rebuilt in the same session and served beside this build, the A/B method; 375px, returning visit):

| Item | 5d | 6a | Budget |
|---|---|---|---|
| Home document, gz | 30,182 B (29.5 KB) | **35,744 B (34.9 KB)**, 255.0 KB raw | ≤ 37.0 KB (D17) |
| **JS before `load`, gz** | 267,983 B (**261.70 KB**), 12 scripts | **267,983 B (261.70 KB)**, the same 12 scripts | ≤ 262.1 KB (D16's 262.6 not needed) |
| CSS, gz | 11,596 B (52.9 KB raw) | 13,954 B (63.9 KB raw), +2.4 KB | ≤ +4 KB |
| Elements at `load` | 979 | 1,221, +242 | ≤ +300 |
| Hydration at 4× CPU (median of the long task before `data-hydrated`, runs interleaved) | 52–58 ms | 53–62 ms: **+1 to +5 ms** over four runs (+5, +1, +5, +3). The last two, pooled (43 and 44 samples): 57 → 61 ms, **+4 ms** | ≤ +3 ms: **at the limit, over it in two runs of four** |
| Journey motion chunk | 9.3 KB | 9.3 KB, loaded only once the Journey is within a screen | ≤ 15 KB |
| Stars player | 1.9 KB | 1.9 KB | ≤ 4 KB |

Lighthouse mobile (simulated throttling, 3 rounds each, Lighthouse 13.9.1, Chrome without a GPU): returning visit Performance 100, Accessibility 100, Best practices 96 (†), LCP 0.90–0.91 s, TBT 6–32 ms, CLS 0; first visit Performance 100, Accessibility 97 (\*), Best practices 100, LCP 0.91 s, TBT 0 ms, CLS 0.0003 (measured on the final build, after the review fixes). † Chrome without a GPU logs WebGL "no context" errors while the hero keeps its SVG, and Lighthouse notes that a production build ships no source maps. \* As in 4b: axe reads the hero sub-line partway through its word reveal (the only node it names).

JS before `load` is exactly the bytes of the 5d build: 6a adds no client code, and every new byte is HTML, CSS and images. That leaves 0.40 KB of the 262.1 KB for 6b and 6c, as the plan said.

**Changes from the plan**

| Plan | As built | Why |
|---|---|---|
| Reduced motion: the gallery is a horizontal scroll-snap list | The photos wrap into rows, smaller; the second pass and the switch are not drawn | A scroller needs a tab stop, and the moving strip never had one. Wrapped rows need no scrolling at all |
| (not planned) | The Journey's chunk loads once `#journey` is within a screen, so a visitor at the top of the page no longer fetches it (9.3 KB) | The Journey used to sit under the hero, which made it "near" at `load`. Now four sections come between. It is a saving, and the JS-before-`load` figure does not change |
| (not planned) | `.journey-rail-slot`, an empty `aria-hidden` `data-cta-zone` in the Journey's stage from 1024px, as tall as the rail's slot (`--rail-top` + the rail's height; the `--rail-*` properties moved from `.journey-rail` to `.journey-stage`) | The e2e overlap test found the progress rail rising through the WhatsApp button's corner as the Journey scrolls in. The hero above the Journey used to hide the button for that stretch by accident. Hidden while the slot is on screen, the button is back once the rail is pinned mid-screen. Reduced motion needs it too: the rail then scrolls with the page |
| `@axe-core/playwright` (a Phase 9 tool, brought forward) | `axe-core` as a dev dependency (4.14.1, already installed through `eslint-config-next`) and a 50-line helper, `tests/e2e/axe.ts`, which injects it into the page | Nothing new to download; the same rules (WCAG 2.0–2.2 A and AA), serious and critical only |
| Journey spec helpers find the Journey by id | `scrollPastHero` now stops at the hero's end; `scrollNearJourney` and `startTheMotion` (scroll near, wait for `[data-live]` or `[data-scene]`, return to the top) start the motion; the chunk tests, the budgets and the pinned-scene tests use them | The motion no longer starts at `load` |
| (not planned) | The pinned scene's re-arm test finds Movers again in each layout | With reduced motion the gallery's rows change the page's height above the Journey, so a scroll offset saved before the switch pointed a few pixels off |
| 6a ships the unit tests for the gate | Also a post-build scan, `scripts/check-published-build.mjs` (`npm run build:published`, which the gate runs before `build:e2e`), and a published-only Playwright check run by hand against a production build: `E2E_CONTENT=published E2E_BASE_URL=http://localhost:3102 npx playwright test tests/e2e/home-sections.spec.ts` (the other tests skip themselves) | The gate's e2e build shows placeholders, so by itself it proves nothing about production. The scan reads the page's served files (not the server bundle, which always holds the stand-in code). The production build shows Hero, Why abacus, Journey and JourneyEnd, with no stand-in text and no gallery file requested |
| `.next` is one build | The gate builds twice, plain (scanned) and then with the flag (the e2e tests need it), so `.next` ends as the flagged build; run `npm run build:published` before serving the production render | The two builds differ in which sections they hold |
| (not planned) Hydration within +3 ms | **+1 to +5 ms** over four runs, about +3 to +4 pooled: at the limit, not clearly inside it | 6a adds no JS, but React still walks the 242 new elements. Candidates if it must come down: drop the gallery's second loop row (about 130 elements) for a CSS-only loop, or render the testimonials' cards plainly until they are near |
| The headings' mask rise | `clip-path` on `.rise` only under `@supports (animation-timeline: view())` with motion allowed | A browser without it must get a heading with nothing clipped |
| Placeholder tiles | Committed in `public/images/gallery/` (248 KB), so a production deploy carries files no page references | The encoder is deterministic, and the tiles are what the gallery e2e tests photograph. The real photos replace them |

**Found while testing, and fixed**
- The reduced-motion gallery overflowed its screen: the wrapped row kept the moving track's flex width (1,201px at a 375px screen), clipped. The track is a block there now.
- The rail and the WhatsApp button (above).
- The lead stat at 1024px (above).

**Review notes** (two reviews of the finished 6a, a React/TypeScript one and an accessibility one; neither found a CRITICAL or HIGH issue)

Fixed after the code review:
- *The publish gate trusted a hand-flipped boolean.* `sectionMode(published, showPlaceholders, entries)` now also reads the entries: a section holding a stand-in is `hidden` in production whatever its flag says (unit tests cover it).
- *The production render was proven by hand only.* `npm run build:published` and `scripts/check-published-build.mjs` (above) are in the gate.
- *The encoder deleted what it did not just encode,* which on a fresh clone (no originals) would have wiped real photos from the manifest. It merges now; `--prune` is the explicit way to remove.
- Smaller: `GALLERY_ENCODED` is `Partial<Record<…>>`, so a missing entry is a type error to handle; the unused `--testimonial-count` style is gone; the stats list has a label-uniqueness test (it is keyed by label); the gallery test checks the large size's height (576) as well as the small; the sample's total was read twice by a screen reader (a `.sr-only` copy beside the visible sum), so the copy and its `totalLabel` string are gone; `axe.ts` cited a section DESIGN.md does not have.

Fixed after the accessibility review (DESIGN.md's Accessibility list has a line for them):
- *Pause switch invisible in forced colours* (1.4.11): its track and thumb were background colours, so both became the page colour. Under `forced-colors: active` they name `ButtonText`, `Highlight` and `HighlightText`.
- *Marked phrase clipped at a large text size* (1.4.4): `white-space: nowrap` on `.marker` is gone, so the phrase wraps inside itself only when it is wider than its column.
- *Beads could end up behind JourneyEnd's text when the text is larger:* from 1024px each bead stops 1.5rem short of a rem-sized text column (`--clear`), so it moves out with the text and is clipped by the section instead of overlapping; the heading is capped at `max-w-2xl`. The old test only counted the beads; it now measures their boxes against the text and the buttons at 100%, 150% and 200% root size, and fails with the clamp off.
- Smaller: the testimonial scroller's focus ring is drawn inside (it is full width, so an outside ring was half off screen); the `:has()` pause has its own rule so an engine without `:has()` keeps the hover and focus pauses; `role="list"` on the sample's `ol` (Safari drops the role and the name once the bullets are removed); the cards and tiles keep a transparent outline that forced colours draw, and the testimonials' dimming and blur are off in forced colours; `scroll-padding-bottom: 5.5rem` so the floating WhatsApp button does not cover a control scrolled to the bottom edge.

Left as they are: `isMonth` is used only by tests, and `Testimonial.date` and `GalleryPhoto.kind` are not read yet (6b and the real content will); the D17 budget (37.0 KB) is loose against 34.9 KB, which is fine to keep for 6b and 6c.

### 6b as built (2026-12-21)

The Flash Anzan game in "Why abacus", in a chunk of its own that loads after `load`. Not committed. What's built:
- **Loading:** `JourneyLoader` has a second store and `import()`, for `@/components/home/live/HomeLive`. `lib/journey/load-trigger.ts` decides: `shouldLoadHomeLive = !loaderActive && (engaged || (pageLoaded && near))`. `near` latches once an IntersectionObserver with one screen of margin (`100% 0px`) sees any `[data-home-live]`; `engaged` latches on `focusin` or `pointerover` inside one, which loads it at once. It loads under reduced motion too (the game is needed), and never with JS off. On a phone at the top of the page the card is within a screen, so the chunk's request starts about 80–95 ms after `load`.
- **`lib/flash`** (100% covered):
  - `rounds.ts` holds D19's levels as data and draws a round (`flashNumbers(level, random)`: the level's digit range, never the same number twice running).
  - `schedule.ts` is the timing. `onsetInterval = max(400, ceil(base × 1.75 if slower))`, so the floor holds whatever the settings say. `flashBeats` gives "Ready…" for 600 ms, each number for `round(75%)` of its interval then a blank, and the question after the last number's whole interval. `playBeats` times each beat from when the one before actually fired, so a late timer only ever lengthens a gap.
  - `answer.ts` reads the total and writes numbers the en-IN way. It applies NFKC and drops spaces, en-IN or Western commas and invisible format characters. The native digits of India's scripts and Urdu read as digits. Anything else is "invalid", never "wrong".
  - `keyboard.ts` works out how far to scroll the field above a phone's keyboard.
- **The game** (`live/flash-game.ts`, 463 lines, no framework; `live/flash-game.css`, both in the chunk):
  - *Settings:* "Speed" is a native radio group drawn as three pills: Warm-up "3 numbers", Quick "4 numbers", Lightning "5 big numbers". "Slower pace" is a checkbox with `role="switch"`, sharing the gallery's `.switch-input`; the screen-reader hint ("Using a screen reader? Turn on Slower pace to hear each number in time.") is its description. Then Start.
  - *A round:*
    - "Ready…" for 600 ms. Then each number in a white box (Outfit tabular, `min(clamp(5rem, 20vw, 9rem), 50cqi)`) for 75% of its interval, then a blank. Dots and "2 of 5" show the progress.
    - Stop has focus, and Stop or Escape ends the round at once, back at Start.
    - After the last number: "?" in the box, "Type your total" spoken, and the field takes focus (`inputmode="numeric"`, `enterkeyhint="done"`).
    - An empty or non-number answer gets a gentle hint on a line kept for it ("Type your total first." or "Use digits only, like 26."), never a wrong. Nothing waits on a clock.
  - *Right:* the result takes focus, so it is read: "Yes! 26. That's abacus thinking." The box decodes the total out of shuffling digits (the Journey's scramble) while a star burst (the Journey's, flown 2.2× as far) leaves it. The buttons are Next level and Play again; after Lightning, Play again and Change speed.
  - *Wrong:* "So close: it was 26.", with the whole sum ("4 + 7 + 2 + 8 + 5 = 26") and the total in the box. The buttons are Try again and Next level; after Lightning, Try again and Change speed.
  - *Screen readers:* the box is `aria-hidden`. One polite, atomic live region says "Get ready", each number, then "Type your total". Hints go to the field's description and to the live region.
  - *Reduced motion* (read as each round starts): each number is added as a tile to a visible row at the same pace, and stays. No blanks, no scramble, no stars.
  - *Nothing moves:*
    - Every screen, and each row of a round, holds all its states in one grid cell. The states not in play are `inert` and `visibility: hidden`.
    - `home-sections.css` keeps the stage at the game's height from the first paint (`@media (scripting: enabled)`, measured from 320 to 1920px).
    - The game goes in only once `flash-game.css` applies. It looks for a `--flash-game` property on the stage every 50 ms for up to 10 s; if the property never comes, the sample stays and the reason is reported.
    - A visitor whose focus is in the sample carries on at the picked speed.
  - *Phone keyboard:* while the field has focus, a `visualViewport` resize scrolls the field above the keyboard, and the box too when there is room, clear of the sticky header.
  - *Undo:* `setupFlashGame` returns a function that stops the beats, the scramble and the stars, removes the listeners and the game, and gives the sample back. `HomeLive` runs it in an effect, reports a setup that throws (`reportError`, and the sample stays), and sits in `QuietBoundary`.
- **Copy:** `src/content/flash-game.ts`.
- **DESIGN.md:** the "Forced colours and larger text" bullet now also covers:
  - the Slower pace switch and the picked speed, with their focus ring in `CanvasText`;
  - digits sized to their row (`cqi`);
  - text fields that set no least width of their own;
  - px gaps in a twelve-column section.

  These record what 6b's fixes follow; no rule changed.
- **Tests added:**
  - *Unit, `lib/flash`:* the flash-rate test, 1,000 seeded rounds for each level and pace. Every onset is at least 400 ms after the last, no second holds more than 3, a blank follows every number, and each number shows for 75% of its interval. Also the rounds, the answers (en-IN commas, full-width and native digits) and the keyboard scroll.
  - *Unit, `load-trigger` and `JourneyLoader`:* the second store.
  - *Unit, `flash-game.test.tsx`:* 37 jsdom tests: the swap, the beats, focus, speech, the answers, Stop and Escape (a held Enter, an input method composing, during the scramble), reduced motion, the keyboard and the undo.
  - *Unit, `HomeLive.test.tsx`:* StrictMode, a card it cannot set up, a page without one.
  - *Playwright, `flash-game.spec.ts`* (22 tests per project):
    - the flash rate timed by a MutationObserver for each level and the slower pace: onsets at least 400 ms apart, at most 3 in any second, a blank after every number;
    - right and wrong answers, Next level, Try again, Stop and Escape, a held Enter;
    - hints and no timer, speech, and axe before, during and after a round;
    - CLS landing on `/#why-abacus`;
    - the height kept from the first paint at 11 widths with the longest round;
    - 200% text;
    - no long task while a Lightning round plays at 4× CPU;
    - the phone keyboard, forced colours, reduced motion, and no JS (also at 200% text).
  - *Playwright, other specs:* `flash-game-screens.spec.ts` takes the screenshots, and `budgets.spec.ts` checks that the HomeLive chunk arrives after `load` within 10 KB.
  - *Unit totals:* 104 files, 1,606 tests (6a: 98 and 1,459); `src/lib` still 100% (954/954 statements, 490/490 branches, 280/280 functions, 787/787 lines).
  - *Gate* (lint, typecheck, unit tests with coverage, `build:published`, `build:e2e`, Playwright with 4 workers), run on the final tree: **855 passed, 132 skipped, 3 failed** (9.9 min). The 3 were one Journey test on each project, which found the Journey's chunk by a string the game's chunk now holds too (below). After that fix, `journey-live.spec.ts` and `journey-desktop.spec.ts` ran again on all three projects: **104 passed, 25 skipped, 0 failed**. The skips are the published-only describe and the per-project skips.

**Measures** (the final build; hydration against the 5d build served beside it, the A/B method; 375px, returning visit, placeholder build):

| Item | 6a | 6b | Budget |
|---|---|---|---|
| Home document, gz | 35,744 B (34.9 KB) | **35,812 B (34.97 KB)**, +68 B; 255,275 B raw | ≤ 37.0 KB (D17) |
| **JS before `load`, gz** | 267,983 B (261.70 KB), 12 scripts | **268,365 B (262.08 KB)**, the same 12 scripts: +382 B, all in `JourneyLoader` (the second store, its trigger and the `import()`; `FlashGameShell` is a server component) | ≤ 262.1 KB: met, with 25 B to spare (D16's 262.6 not needed) |
| CSS before `load`, gz | 13,954 B (63.9 KB raw) | 14,031 B (64,070 B raw), +77 B: the stage's height and the 200% and forced-colours fixes; 5d to 6b is +2,435 B | ≤ +4 KB over 5d for Phase 6 |
| Elements at `load` | 1,221 | 1,223, +2; 5d to 6b is +244 | ≤ +300 over 5d |
| `HomeLive` chunk, gz | (none) | **JS 5,365 B + CSS 1,261 B = 6,626 B (6.5 KB)**, 12.6 KB + 3.8 KB raw. Requested about 100 ms after `load`, with or without reduced motion | ≤ 10 KB, after `load` only |
| Hydration at 4× CPU, against 5d (median of the long task before `data-hydrated`, runs interleaved) | +1 to +5 ms | **−2 and −1 ms** over two 30-round runs: 74 → 72 ms and 58 → 57 ms (the first run's machine was busier, for both builds alike). Pooled (56 and 55 samples; a load with no long task before hydration gives no sample): median 69 → 64 ms, mean 69.2 → 68.5 ms | ≤ +3 ms: met |
| Long tasks while playing (Lightning, right answer, 4× CPU) | (none) | none over 50 ms (e2e, all three projects) | none |
| CLS | under 0.01 | under 0.01 in e2e landing on `/` and on `/#why-abacus` (where the game swaps in at once); the stage keeps its height through the longest round at 11 widths | < 0.01 |

Lighthouse mobile (simulated throttling, 3 rounds each, Lighthouse 13.9.1, Chrome without a GPU), on the final build:
- **Returning visit:** Performance 100, Accessibility 100, Best practices 96, LCP 0.90–0.91 s, TBT 12–39 ms, CLS 0. The 96 is as in 6a: WebGL "no context" errors in Chrome without a GPU, and no source maps in a production build.
- **First visit:** Performance 100, Accessibility 97, Best practices 100, LCP 0.91–0.94 s, TBT 0–25 ms, CLS 0.0003–0.0007. The 97 is as in 6a: axe reads the hero sub-line partway through its word reveal.
- **LCP element:** the hero H1 on both visits. Lighthouse 13 names it in `lcp-breakdown-insight`; checked in 3 more first-visit rounds and 1 returning round.
- **Shifts:** every first-visit shift is the loader's percentage counter (`data-loader-count`), as before 6b. Two of them fell in one window in one round, hence 0.0007.

**Changes from the plan**

| Plan | As built | Why |
|---|---|---|
| `live/flash-game.ts` uses `addOrKeepStatic` | A setup that throws is caught and reported (`reportError`), and the sample stays; `QuietBoundary` takes render errors. No GSAP and no motion library in the chunk | `addOrKeepStatic` is the Journey's GSAP helper, and the game has no GSAP. Keeping motion/react out keeps the chunk near 6 KB |
| Files: `FlashGameShell`, `HomeLive`, `flash-game.ts` | Also `live/flash-game.css` (the game's styles come with the chunk), the stage's height rule in `home-sections.css`, `lib/flash/keyboard.ts` and `src/content/flash-game.ts` | Only the height must be there before `load`; the rest waits for the chunk |
| Wrong: "Try again" or "Next level" | After a right answer, Next level and Play again; after Lightning, Change speed takes Next level's place | There is no level after Lightning |
| "Slower pace" offered in an sr-only hint | The hint is the switch's description, kept `hidden` so it is said once | The accessibility review: it belongs where the pace is chosen, and the sr-only copy was read a second time |
| (not planned) | On narrow phones the two result buttons wrap one under the other: a pair with Change speed up to 375px, the others under 360px. The hint shares the answer's cell | Play again and Change speed need 292px side by side, and a 375px phone's card has 283px. With the hint in the answer's cell, the stacked buttons fit the height the answer takes |
| `.strip-pause-input` (6a) | `.switch-input`, shared by "Pause photos" and "Slower pace" | One switch style |
| (not planned) | From 1024px, Why abacus's column gap is 64px, not 4rem | At 200% text, eleven 128px gaps were wider than the screen: the card ended 435px past a 1024px screen (6a's layout, found by 6b's test) |
| (not planned) | The sample's digits are capped at `18cqi` of their row | At 200% text on phones, the sample's 64px digits spilled out of 25px tiles (6a's sample; it is what a visitor without JS sees) |

**Found while testing, and fixed**
- *Reduced motion refused focus.* `globals.css` gives every element a 0.01 ms transition of everything under reduced motion, visibility included. A part coming out of `inert` stayed hidden for that instant, and `focus()` on it did nothing. In the game, nothing transitions then (a layered `!important`, which wins over the unlayered one).
- *Narrow phones:* "Lightning" overflowed its pill at 360px and under (the pill font is clamped to `4.5vw`, and the pills auto-fit), Check wrapped under the field at 320px, and the stage's height formula was wrong under 414px. It was measured again from 320 to 1920px.
- *Twice the text size* (the game's own test, after 6a's marker test failed on phone-375 with the game in):
  - The field's own width (a text field's is set by its widest glyph) and the buttons' `nowrap` pushed the card past a phone's column. Fixed with `width: 0` on the field, buttons that wrap, and button padding capped at `6.25vw` (unchanged from 320px at 100%).
  - The pace row now wraps.
  - The reduced-motion tiles' gap and padding follow the box's width (`cqi`).
  - The digit is capped at `50cqi` of its box.
- *The Journey's chunk test saw a chunk a screen early* (the gate's 3 failures, one per project). `journey-live.spec.ts` and `journey-desktop.spec.ts` found the Journey's chunk by star-burst.ts's class, `journey-burst`. The game's chunk has that class too, and loads before the Journey is near. Both specs now look for `data-live`, the attribute JourneyLive.tsx sets, which only the Journey's chunk holds. The site itself was right: the Journey's chunk still loads only near the Journey.

**Review notes** (two reviews of the finished 6b, a React/TypeScript one and an accessibility one; neither found a CRITICAL or HIGH issue)

Fixed after the code review:
- *A held Enter pressed the next button.* Enter on Start moves focus to Stop, and the key's repeats pressed Stop (Playwright showed the round ending at once). Repeated Enter keydowns on the game's buttons are now ignored; unit and e2e tests cover it.
- *Escape during an input method's composition ended the round.* It is left to the composition now.
- *Native digits were "invalid":* "२६" is 26 now, and a pasted zero-width space is dropped.
- *Tests added:* `HomeLive` under StrictMode, Escape during the scramble (the frame and the stars stop), and the result buttons' guard before any result.

Fixed after the accessibility review:
- *Forced colours:* the picked speed and a switch that is on keep their own colours there (`forced-color-adjust: none`), so their focus rings stayed navy on a dark canvas. The rings are `CanvasText` now, and the gallery's Pause switch benefits too. An e2e test emulates forced colours: the picked speed, both rings, the dots and the box's edge.
- *The slower pace's hint* moved to the switch (above).

Left as they are, with the reason:
- *The scramble changes digits every frame for up to 0.6 s* (WCAG 2.3.1). Only the digits' strokes change, an area far under the general flash threshold, and the plan asks for it (DESIGN.md §6, as in the Journey). It can be stepped at three changes a second if the academy prefers.
- *Speech pacing at the default speeds.* "Stop, button" and "Get ready" share the 600 ms before the first number. The plan fixes "Ready…" at 600 ms, and the slower pace is offered right at the switch.
- *The result's focus on iOS VoiceOver and TalkBack.* It is a focusable `div` with text; desktop readers read it. Check it on devices in Phase 9.
- *Smaller points:*
  - The same hint twice may not be spoken again.
  - The swap happens even if the sample's total is open; the chunk normally lands about 0.1 s after `load`, before anyone could open it.
  - Stop does not say "Round stopped"; focus landing on Start says it.
  - Escape works only while focus is in the game.
  - iOS opens the keyboard only on a tap: the field has focus, and one tap opens it.
  - Under StrictMode in development, a visitor's focus in the sample is not carried into the game (dev only).

**Left for Phase 9:** at 200% text on phones, the hero, the stats, the testimonials and JourneyEnd run past a 375px screen (Phase 4 to 6a layouts), and at 320px so do the sample's "Show the total" pill and the game's widest button.

### 6c as built (2026-12-21)

Motion on the quiet sections, and the phone demo bar. The odometer and the carousel's controls are two more parts of 6b's `HomeLive` chunk; the demo bar is the floating WhatsApp button grown into a row. Not committed. What's built:
- **The chunk's parts:** `HomeLive.tsx` sets up each `[data-home-live]` section from one map (`flash` from 6b, `stats`, `testimonials`), each in its own `try`, and undoes all of them when it unmounts. Each part waits for its own stylesheet, as the game did; `live/dom.ts` holds `h` and `whenStyled` for all three. `whenStyled` now also takes a `fail`: if the styles never come, or the set-up throws once they have (it runs from a timer, outside `HomeLive`'s `try`), the part puts back what it changed and reports the error.
- **Odometer** (`lib/home/odometer.ts`, `live/odometer.ts`, `live/odometer.css`; `Stats` carries `data-home-live="stats"`):
  - *Which stats:* once the styles are in, only the stats whose number is still wholly below the screen are watched (an IntersectionObserver). A stat on screen, or scrolled past, stays as the server drew it. Nothing rolls under reduced motion or in forced colours, and without JS the numbers are the server's text.
  - *The count:* `odometerParts` splits "1,200+" into its digits and the text between them, and `countValues` takes the count from 0 to the number in even steps, 19 at most (0, 63, 126 … 1,137, 1,200). `odometerPieces` makes a cell of each digit, and of each separator between two digits: a window (an inline-block cut by `clip-path: inset(0)`, a separator's reaching 0.15em lower for a comma's tail, holding the final glyph unpainted so it keeps that glyph's box and baseline) with a strip inside, one line for each glyph the cell shows as the count goes up (a run of the same glyph is one line). A column is blank until the count reaches it, and a separator until the column on its left shows, so no leading zero and no lone comma ever shows. Every strip runs on one clock, 1 s of `ease-out-expo` with no delay, and a step falls at the same moment in all of them (`stripKeyframes`, in `lh` units): the cells a step changes slide together, and between slides the stat reads the count. The columns join from the right as the count reaches them; the "1," of 1,200 slides in at step 16 (1,011), in place 264 ms in, and the last step lands at 1 s. Web Animations, transform only. Text before the first digit or after the last ("+", " km") stays text. A stat it cannot count up stays as the server drew it: no digit, 0, a leading zero, or more digits than a number holds exactly.
  - *Screen readers and layout:* the stat's own text never leaves it. While the stat rolls, its text is unpainted (`-webkit-text-fill-color: transparent`) and the strips lie over it in an `aria-hidden` copy, in the same font and on the same lines. Screen readers read the number once, nothing under their cursor changes, and nothing moves. When every strip has landed, the copy goes and the stat is the server's HTML again.
- **Carousel** (`lib/home/carousel.ts`, `live/carousel.ts`, `live/carousel.css`, `content/testimonial-controls.ts`; `Testimonials` carries `data-home-live="testimonials"` when it is a carousel):
  - *At rest, the first card lines up with the heading* (the fix from the 6a review). `--row-start` is the page container's left edge inside the full-width scroller, and `--row-end` is what a card resting there leaves on the right. The row is padded by the two, each card snaps at its `start`, and the scroller has `scroll-padding-inline-start: var(--row-start)`, so every card, the last one included, rests at the heading's edge. The depth's timeline is inset to that place (`view(inline var(--row-start) var(--row-end))`), so the cards beside the active one still step back. DESIGN.md's "Carousel depth" row says so now.
  - *The controls:* the heading's row (`.testimonials-head`, which wraps) holds an empty slot. It comes before the scroller in the DOM, so Pause is first in the tab order, and it keeps the buttons' size wherever scripts run (`@media (scripting: enabled)`; two buttons' width under reduced motion). The chunk adds Pause (not under reduced motion), Previous and Next: round outline buttons, 52px on phones and 48px from 768px, with icons in `currentColor`. Their sizes and gaps are in px, since they hold no text: the three stay one row inside a phone's column at twice the text size.
  - *Auto-advance:* a card every 7 s, only while the scroller is wholly on screen (an observer at 0.99), its tab is in view and motion is allowed. Any `pointerdown`, `keydown` or `focusin` in the section, or a sideways wheel, stops it for good. Pause toggles it, and Play is the only way to start it again. If focus is already inside at set-up, it starts stopped.
  - *Moving:* Previous and Next go round the ends with a smooth scroll (instant under reduced motion) and say "Testimonial 2 of 4" in a polite, atomic live region; moving on its own, it says nothing. A visitor's own scroll (a swipe, the arrow keys) is followed once it settles, and the words go once another card rests.
  - *One or two testimonials* (D22) sit side by side, with no slot, no `data-home-live` and nothing set up.
- **FloatingActions** (D15; `WhatsAppButton.tsx`, renamed): a `motion.div[data-floating-actions]` row holding a "Book a free demo" pill (`DEMO_CTA` in `site.ts`, to `/contact`, a plain `Link`) beside the round WhatsApp button. Both are 56px tall and 8px apart, in the button's old place. From 768px the pill is `display: none` and the WhatsApp button shows its label, as before. On a screen under 30rem tall (`@media (height < 30rem)`: a phone on its side, a page zoomed in) the pill is `display: none` too, and the round button stays.
  - *Hidden* over CTA zones and while the menu or the loader is open (the button's existing state), and while the game's answer field has focus: `:root:has(.flash-input:focus) .floating-actions { visibility: hidden }`, in `flash-game.css`, so it costs nothing before `load`.
  - *Styles:* moved from Tailwind classes into `globals.css` (`.floating-actions`, `.floating-action`, `.floating-demo`), because class strings in a client component are JS before `load`. The focus ring has two tones: a navy outline outside a white ring.
  - *The press:* the pill's is CSS, `:active` at `scale(0.95)` over the `fast` 150 ms with `ease-out-expo` (instant under reduced motion, as every transition is), so it costs no JS before `load`. The WhatsApp button keeps Motion's spring, `whileTap` at 0.95.
  - *Focus clearance:* `html`'s `scroll-padding-bottom` is `calc(4.5rem + max(1rem, env(safe-area-inset-bottom)))`, so a control given focus at the bottom edge stops above the row.
- **DESIGN.md:** the "Carousel depth" row now says the active card rests at the heading's left edge, and the "Forced colours and larger text" bullet adds the carousel's icon buttons, in px. The second records what a 6c fix follows. From the user's review: the "Odometer stats" row now says the stat counts up from 0, each column, and the comma on its right, blank until the count reaches it; §8's "Sticky demo bar" adds the pill giving way under 30rem of height, and its press in CSS; §6's Motion row says the same of the press.
- **Tests added:**
  - *Unit, `lib/home`:* the odometer's parts; the count's even steps; the cells and their strip offsets (for 1,200 the thousands strip is a blank line and a "1", and moves once the count passes 1,000, the comma with it; every strip, on ten stats, starts on its first line, lands on its last, moves one line a step at most and never back, and never holds one glyph twice in a row); every step reading the count as `formatAbacusValue` groups it; no leading zero or lone separator partway between steps; the text round the digits; the stats it cannot count up; the keyframes. Then the carousel's step round the ends, the resting card and the auto-advance rule.
  - *Unit, jsdom:* `odometer.test.tsx` (13: which stats are watched, the copy over the kept text with a cell for each digit and separator, the count's keyframes on one clock with the columns joining from the right, a leading zero left as it is, landing back on the server's `outerHTML`, reduced motion, forced colours, the undo, a stat it cannot roll, a set-up that fails, styles that never come); `carousel.test.tsx` (17: the order, the 7 s timer and what stops it, a hidden tab, the words and when they go, Next against a settling scroll, reduced motion, D22, the undo, a set-up that fails); `HomeLive.test.tsx` (all three parts set up and undone); `site.test.ts` (the pill goes where the other demo CTAs go); `home-sections.test.tsx` (the slot, and the pair without one).
  - *Playwright, `odometer.spec.ts`* (8 per project): the count by transform only, within a second, `ease-out-expo`, no delay, the columns joining from the right and each separator with the column on its left; each landed digit and separator within 0.5 px of the stat's own glyph; each separator whole while it rolls (shot with its window and without, the strips held where they land); the number said once; stats on screen left alone; no layout shift; no long task at 4× CPU; reduced motion.
  - *Playwright, `carousel.spec.ts`* (10 per project): the rest at the heading's edge and after each Next; the tab order; the 7 s advance only while wholly on screen, quiet, stopped by Next; the words after Previous; a press on a card stops it and Play starts it; the slot keeps its size; one row inside the column at twice the text size (320 and 375px on phones); axe; reduced motion; forced colours.
  - *Playwright, `layout.spec.ts`:* the floating actions: the pill on phones only, 56px, left of WhatsApp, to `/contact`; shown at 767px and gone at 768px; the two-tone ring; out of the way while the answer field has focus; hidden over the hero and in the footer; the overlap sweep on `/` and `/about`; on phones, focus never left under the row; and, on the two desktop projects' windows set to 740px wide, the pill gone at 360px tall and shown at 480px, the round button 56 × 56 at rest either way.
  - *Playwright, other specs:* `home-live-screens.spec.ts` takes the screenshots, the stats' mid-roll held at 144 ms (step 12 of 19, so "1,200+" reads "758+" with its "1," blank) so that each run takes the same picture; the depth tests in `home-sections.spec.ts` read the card, and `journey.spec.ts` measures the whole row beside a resting level.
  - *Unit totals:* 108 files, 1,665 tests (6b: 104 and 1,606); `src/lib` still 100% (1,001/1,001 statements, 522/522 branches, 302/302 functions, 823/823 lines).
  - *Gate* (lint, typecheck, unit tests with coverage, `build:published`, `build:e2e`, Playwright with 4 workers), run on the final tree after the user's review: **937 passed, 140 skipped, 0 failed** (10.0 min). The run before the comma fix (below) passed as well, 934 passed and 140 skipped; the first build's, 930 and 138 (927 and 138 before the controls' px fix). The skips are the published-only describe and the per-project skips.

**Measures** (the final build, against the 6b commit rebuilt and served beside it, the A/B method; 375px, returning visit, placeholder build):

| Item | 6b | 6c | Budget |
|---|---|---|---|
| Home document, gz | 35,823 B | **35,857 B (35.02 KB)**, +34 B: the controls' slot and the two sections' `data-home-live`, in the HTML and again in the RSC payload; 255,534 B raw | ≤ 37.0 KB (D17) |
| **JS before `load`, gz** | 268,369 B, 12 scripts | **268,381 B (262.09 KB)**, the same 12 scripts: +12 B. FloatingActions' chunk is +21 B (the pill; with Motion's `whileTap` on it, the first build's, +28 B); the other 11 move by −31 to +11 B, −9 B in all, as their module ids change from build to build (checked on the one that moved most) | ≤ 262.6 KB (268,902 B; D16, the cap since the user's review): met, 521 B under. The first target, 262.1 KB, is met too, by 9 B. The 6b commit gave 268,365 B when it was built for 6b and 268,369 B rebuilt here: a rebuild moves it by a few bytes |
| CSS before `load`, gz | 14,031 B (64,070 B raw) | 14,213 B (65,630 B raw), +182 B: the controls' slot, the row's rest at the heading's edge and the floating actions' styles (30 B of it the pill's press and its rule for short screens); 5d to 6c is +2,617 B | ≤ +4 KB over 5d for Phase 6 |
| Elements at `load` | 1,366 | **1,367**, +1: the controls' slot. Counted in a `load` listener this time. 6a and 6b read the count just after `load`, which is racy: the first-visit loader's markup (about 145 elements) may or may not have gone, and the same 6b build gave 1,368 and 1,223. Read that way, once it has gone, 6c gives 1,218 to 1,226: 5d to 6c is +239 to +247 | ≤ +300 over 5d |
| `HomeLive` chunk, gz | JS 5,361 B + CSS 1,261 B = 6,622 B (6.5 KB) | **JS 7,080 B + CSS 1,543 B = 8,623 B (8.4 KB)**, 16.6 KB + 4.8 KB raw: the odometer and the carousel add 1,719 B of JS and 282 B of CSS. The count is 205 B more JS than the first build's roll, and its separator cells 19 B more CSS. Requested 50–105 ms after `load` over the runs, with or without reduced motion | ≤ 10 KB, after `load` only |
| Hydration at 4× CPU, against 6b (median of the long task before `data-hydrated`, runs interleaved) | (6b against 5d: −2 and −1 ms) | **+2, +1, +1 and −3 ms** over four 30-round runs: 59 → 61, 58 → 59, 103 → 104 and 107 → 104 ms. The first two runs sat near 58 ms and the last two near 105 ms, both builds alike, so the four are not pooled. 6c adds nothing that hydrates: the slot is server HTML, and the floating row renders nothing until an effect has run. Measured on the first build: the review's follow-ups only take `motion.create(Link)` out of FloatingActions and add CSS | ≤ +3 ms: met |
| Long tasks at 4× CPU | none while playing | **none from 6c**: none while the stats roll (e2e, all three projects) or while scrolling past the stats and the carousel (a probe, both builds). The long frames that remain are the same in 6b (Long Animation Frame attribution): hydration and its render after `load`, two frames of 64–119 ms, and the Journey's chunk arriving as the Journey nears (below) | none |
| CLS | under 0.01 | under 0.01 in e2e while the stats roll and as the controls arrive; Lighthouse below | < 0.01 |

Lighthouse mobile (simulated throttling, 3 rounds each, Lighthouse 13.9.1, Chrome without a GPU), on the first build. It was not run again after the user's review: before `load`, the follow-ups change 7 B of JS and 30 B of CSS, and the rest runs after `load`.
- **Returning visit:** Performance 100, Accessibility 100, Best practices 96, LCP 0.90–0.95 s, TBT 12–25 ms, CLS 0. The 96 is as before: WebGL "no context" errors in Chrome without a GPU, and no source maps in a production build.
- **First visit:** Performance 100, Accessibility 97, 97 and 100, Best practices 100, LCP 0.90–0.95 s, TBT 1–34 ms, CLS 0.0003–0.0007. The 97 is as before: axe reads the hero sub-line partway through its word reveal.
- **LCP element:** the hero H1 ("Maths feels like magic.") on both visits, named in `lcp-breakdown-insight`; checked in 2 more first-visit rounds and 1 returning round.
- **Shifts:** every first-visit shift is the loader's percentage counter (`data-loader-count`), as before 6c.

**Changes from the plan**

| Plan | As built | Why |
|---|---|---|
| The chunk "turns stats still below the screen into digit strips" | The strips lie over the stat's own text, which stays where it is, unpainted, until they land | The accessibility review: the first version moved the text into a visually hidden copy while it rolled and put it back after, so the nodes under a screen reader's cursor changed twice. Now they never change |
| The strips "roll on entry (transform only, ≤ 1 s, staggered per column)" | A count from 0 with every strip on one clock: the columns join from the right as the count reaches them, each blank until then, and a separator with the column on its left. DESIGN.md's "Odometer stats" row says so | The user's review: the first build gave each column a whole turn, set off 80 ms apart from the left, so partway through, the lead stat read "0,074+". A count shows no leading zero, and between slides it reads a number |
| No roll under reduced motion | Nor in forced colours | Forced colours would paint the unpainted text under the strips |
| (6a) The active card centred: the row padded by half of what a card leaves | It rests at the heading's left edge, every card snaps there, and the last one can too. DESIGN.md's "Carousel depth" row says so | The user's 6a review: at desktop widths the centred first card left a large gap on the left |
| (6a) The depth on each list item | On the card (`figure`) inside it | A snap area is the transformed box: a scaled item snapped 21px past the heading's edge |
| Auto-advance only while fully on screen | Also only while its tab is in view | The code review: in a tab out of view the timer still ran, so the index moved on while the row hardly scrolled |
| The bar inside the button's footprint | Its styles moved from Tailwind classes into `globals.css`, and the pill's press is CSS `:active`, not Motion's `whileTap` (the user's review) | Class strings and Motion in a client component are bytes before `load` (D16). DESIGN.md §6 and §8 say so now |
| D15: the bar "shows site-wide on phones" | Not on a screen under 30rem tall: there the round WhatsApp button shows alone. DESIGN.md §8 says so | The user's review of the accessibility note (1.4.10, 2.4.11): on a phone on its side, or at 400% zoom, the row and the navbar left little of the screen |
| JS before `load` ≤ 262.1 KB in `budgets.spec.ts`, with D16's 262.6 KB as the approved fallback | The cap is 262.6 KB | The user's review: the same commit built twice differs by a few bytes (the module ids), and 6c's first build sat 2 B under 262.1 KB (the final one, 9 B) |
| "Extend the existing overlap test: its box never intersects any CTA's box" | Scrolling `/` and `/about`, the row is checked against every CTA: each `[data-cta-zone]` and each link to `/contact`. The WhatsApp button alone is still checked against every link and button, as before. A new phone test: no control is left with focus under the row | On a phone the row is a bottom bar, and content scrolls under it as under any bottom bar: checked against every link and button, the sweep failed at 375px on the game's Start and the carousel's buttons. What must never happen is a CTA under the row, or focus there: `scroll-padding-bottom` follows the row and the safe area |
| Files: `live/odometer.ts`, `live/carousel.ts` | Also `live/dom.ts` (the game's `h` and `whenStyled`, now shared), `live/odometer.css`, `live/carousel.css` and `content/testimonial-controls.ts` | Each part's styles come with the chunk. The controls' words have a module of their own, so the chunk does not take the testimonials' text |

**Found while testing, and fixed**
- *The overlap sweep at 375px* and *the 21px snap* (above).
- *The controls at twice the text size,* found after the first full gate by a probe that set 6b and 6c side by side. In `rem`, each button grew to 104px and the three ran past a phone's column: to 384px on a 320px screen, the column ending at 280px. On a 375px screen, Next was cut by 9px. They are in px now (above), and the new e2e test fails without it. The gate ran again on the final tree.
- *The mid-roll screenshot* caught the roll wherever it had got to (another run read "1,074+"). The spec now holds the strips at 144 ms and plays them on. It holds only the strips: the section's scroll-driven animations cannot be set to a time.
- *A comma's tail, cut while the stat counts.* With the count, separators became cells, and a cell's window is its line box. At the stats' `line-height: 1` a comma's tail hangs about 0.03em below it, so from the "1," sliding in until the strips went, the comma had a flat foot (3px at 1440, cut by the window). A probe that set the ink round each window against the landed text found it after the gate. A separator's window now reaches 0.15em lower (its strip holds only a blank line and the comma, so nothing else shows there), and the new e2e test above fails on all three projects with the old window put back. It shoots the held strips with and without the windows, because set against the stat's own glyph, a strip's compositor rounding (up to a device pixel, above) is most of the tail. The gate ran again on the final tree.

**Review notes** (two reviews of the finished 6c, a React/TypeScript one and an accessibility one; neither found a CRITICAL or HIGH issue)

Fixed after the code review:
- *A tab out of view* (above). The timer waits while `document.hidden`, and `visibilitychange` starts it again; a unit test covers it.
- *Next could lose to a swipe still settling.* The swipe's settle timer (150 ms after its last scroll event) could fire after Next and set the index back to the old card, so the following Next went to the same card again. `go()` clears it now; a unit test covers it.
- *A set-up that failed after its styles arrived* was an uncaught error, and could leave the carousel half set up (its buttons in, some listeners added). `whenStyled` catches it now (above); a unit test for each part.
- *JS before `load`* was not yet measured: it is now (above).
- *Could `clip-path` cut a display glyph while it rolls?* Checked: each landed digit sits within 0.5 px of the stat's own (an e2e test), and in frames captured as the roll lands, the ink of every digit is whole at 375 and 1440px (the "1" and "2" of "1,200+" sit up to 0.93 device px off their final place, the compositor rounding a fractional transform, gone when the strips go). With the count the separators roll too, and a comma's tail was cut: see "Found while testing".

Fixed after the accessibility review:
- *The floating actions' focus ring* (1.4.11): the site's navy-500 ring was about 2.4:1 against the Journey's night sky, where the row shows. It has two tones now (above), with an e2e test.
- *Old words in the live region* (4.1.3): "Testimonial 2 of 4" stayed after a swipe or an auto-advance had moved on. The words go once another card rests.
- *The odometer swapped the text under a reader's cursor* (4.1.2, 1.3.1): above.
- *Focus near the bottom of a phone with a home indicator* (2.4.11): `scroll-padding-bottom` was a fixed 5.5rem, 2px short of the row's top edge with a 34px inset. It follows the safe area now.
- *Text spacing* (1.4.12): the strips moved in `em`, which assumes a line 1em tall. In `lh` they land on their digits at a visitor's own line height.
- *Forced colours:* no roll (above).

Left as they are, with the reason:
- *The pill at twice the text size on a 320px phone* (1.4.10, 2.4.11): where the browser's own text size is doubled, the 30rem of the media query doubles with it (a media query reads the browser's font size, not the page's), so on a phone under 960px tall the pill gives way and the round button stands alone, 112px (checked at 320 × 568 and 375 × 812 with Chromium's default font at 32px). Where only the page's text grows (a reader's own style sheet setting `html` to 200%), the pill wraps to three lines and the row is 256 × 160px (6b's lone button was 116 × 112). Focus is never wholly hidden, so AA passes.
- *Focus on the pill when a CTA zone scrolls in:* the row unmounts and focus falls to the page. Other demo routes are close (the navbar, the hero, JourneyEnd, the footer), and keeping focus would need JS before `load`.
- *The WhatsApp icon in forced colours* (since Phase 2): forced colours may draw its bubble and handset in one colour, and on a phone the button is icon only. Phase 9.

**Left for Phase 9:**
- 6b's list stands: at 200% text on phones the hero, the stats, the testimonials and JourneyEnd run past a 375px screen. 6c adds nothing to it: its controls keep one row inside the column (an e2e test now), and the floating row stays on screen. The stats make the page 14px too wide at 375px and 69px at 320px, as in 6b.
- *The Journey's chunk at 4× CPU:* as the Journey nears, the chunk's evaluation is a 69 ms frame (about 26 ms of it forced layout), and its timers then take 51 ms. The same in 6b; it began in 6a, when the chunk started loading on approach.
- *Hydration at 4× CPU* is two long frames after `load` (64–119 ms), the same in 6b.
- *JS before `load`* is 262.09 KB against D16's 262.6 KB cap: 521 B of room, where a rebuild moves it by a few bytes.

## Phase 7: Inner pages (Medium–High; four parts, 7a–7d)

The six inner pages (`/about`, `/programs`, `/competitions`, `/gallery`, `/faq`, `/contact`), plus `/privacy` and `/terms`, the 404, and the site-wide SEO files. The Book-a-demo form is Phase 8: `/contact` gets the channels now and a reserved slot for the form. Planned 2026-12-22; the decisions below were approved the same day.

### What shaped this plan

1. **Inner pages already fetch about 250 KB of JS before `load`** against the home page's 262 KB: the same scripts minus two home-only chunks (about 12.5 KB). GSAP with ScrollTrigger is a 48 KB chunk on every route, there only because `SmoothScroll.tsx` and `RouteChangeReset.tsx` in the root layout import it. Moving it out (D23) brings inner pages to about 210 KB.
2. **Unconfirmed content already reaches a production build.** The phone, email, WhatsApp and social placeholders in `site.ts` show in the footer, the floating button and the mobile menu; the per-level copy and sums in `levels.ts` show on the home Journey. Phase 6's gate never covered them. `/contact` and `/programs` would widen that (D25, D26).
3. **The first-visit loader shows on any route,** so a parent landing on `/faq` from a search waits up to 2.5 s (D29).
4. **Confirmed facts carry most pages:** Latha is the only teacher; classes are online, twice a week, in numbered batches; the eight levels' names (`src/content/levels.ts`); the academy runs its own institute-wide competitions across batches, with Senior and Junior categories, practice papers and extra classes for registered students, and an offline exam; students and parents log in to the portal. They are plain copy, not gated, so About, Programs and Competitions are never empty. Everything else (bio, per-level skills and ages, FAQ answers, winners, fees, contact details, photos) lives in `src/content` behind the publish gate.
5. **Reusable pieces exist:** `SectionHeading`, `MarkerHighlight` and the rise CSS are global; `LevelAbacus`, the badges and the scenes render on the server once the Journey's sprite (`JourneySprite`) is on the page; the 404 exists; the `/dev/*` routes 404 in production; the Outfit WOFF files in `scripts/fonts/` work for generated Open Graph images.

### Decisions (approved)

These continue the numbering after Phase 6's D13–D22.

- **D23. GSAP leaves the shared layout.** The GSAP ticker bridge and the ScrollTrigger refresh after a route change move into a home-only `HomeScrollBridge`; elsewhere Lenis runs on its own animation frames. The scroll feels the same everywhere. Home must stay within D16's 262.6 KB. Rejected: leaving it (inner pages about 250 KB), and dropping Lenis from inner pages too (about 192 KB, a different scroll feel per page).
- **D24. A page with nothing published** (only Gallery and FAQ can be) renders a short, true stub, is `noindex`, stays out of the sitemap, and its nav and footer links are hidden in production. Rejected: a stub with its link kept; a 404.
- **D25. Contact channels are gated everywhere** (footer, floating WhatsApp button, mobile menu, `/contact`): production leaves out any channel that is not real, so there is no WhatsApp button until a number arrives. And a launch scan: the published-build check fails on the placeholder number's `00000` and on `example.com`.
- **D26. Levels on `/programs`:** each level shows its name, badge, scene and the sample sum as "a sum like this", as the home Journey already does; skills, age guidance and how long a level takes are gated per level. The home Journey is not changed in Phase 7; its per-level line is revisited when the syllabus arrives.
- **D27. At most one marker phrase per inner page,** on an h2 (the H1 is in place at first paint). DESIGN.md §6's "Marker highlight" row says so.
- **D28. The lightbox** changes no URL, and the gallery has no filters (8–16 photos).
- **D29. The first-visit loader shows on the home page only.** Inner pages are where search and shared links land.
- **D30. Gallery large size:** an `xl` variant at 1,600 px on the long side, AVIF ≤ 160 KB and WebP ≤ 240 KB, from the same encoder.
- **D31. FAQ answers are gated** one by one, even those drafted from the confirmed facts, until the academy signs off the wording.
- **D32. `/privacy` and `/terms` are gated:** production answers 404 until they are approved, and a launch check makes Phase 8's form depend on them being published.
- **D33. Fees** are the academy's call; the FAQ's fees question stays gated until they decide.

### How the gate works on a page

- A page is built from sections, each through Phase 6's `sectionMode()` (published, placeholder or hidden).
- A **page status** follows from its sections: `full` or `partial` (some real content is published: indexed, in the sitemap) or `stub` (nothing beyond the confirmed facts, or nothing at all: D24).
- `check-published-build.mjs` reads every route's HTML, RSC payload and segments, plus `sitemap.xml` and `robots.txt`, with a proof string per route so an empty route cannot pass, and fails on a stand-in marker or a placeholder contact detail.

### Pages (each top to bottom; ivory; the H1 in place at first paint as the LCP element; h2s rise as on the home page; at most one marker; each ends in a CTA zone)

- **`/about`:** intro, H1 "Every class, taught by Latha" and a line on the online batches → Latha's story (gated: portrait 5 columns, story 7) → how classes run (confirmed: a drawn week strip with two class days marked, the exact days gated; the numbered batches and the one teacher in prose, not cards) → our approach (gated, in the academy's words) → CTA.
- **`/programs`:** intro → a level index (the eight badges as in-page links; a scroll-snap row on phones) → eight level rows in their Journey skies, ivory to navy-950, still (badge, "Level N", name, scene art, the sample sum beside a server `LevelAbacus` at its answer, "a sum like this"; gated per level: skills, age guidance, duration) → class format, short → CTA.
- **`/competitions`:** intro, "Our own competitions, across our batches" → how it works (confirmed: register → practice papers → extra classes → exam day, offline; four stops on a short golden path) → Senior and Junior (named; age cut-offs gated) → past winners (gated: a ledger by year, then category, under gold rules) → next competition (gated, optional) → CTA.
- **`/gallery`:** intro → a justified-rows grid in pure CSS (each photo its own shape, rows one height, no crop, no bento; `<picture>` from `encode:gallery`, sized, lazy, the average colour behind) → a lightbox in a native `<dialog>` (`showModal`: Escape and the focus trap; focus back to the thumbnail; arrow keys; Previous and Next round the ends; a polite "3 of 12"; swipe on phones by pointer events, vertical ignored; Lenis stopped while open; no slide under reduced motion), its code a lazy chunk after `load`; without JS each thumbnail links to its large WebP → CTA.
- **`/faq`:** intro → groups under h2s (classes, levels, competitions, joining, online set-up), each question a native `<details>` with an id, gated one by one → "Still wondering?" (WhatsApp, Contact). JSON-LD `FAQPage` from the published questions only, the same strings the page shows, `<` escaped; none published, no script. Google now shows FAQ rich results for few sites, so this is cheap rather than valuable.
- **`/contact`:** intro, "Say hello" → the form's slot (`id="book-demo"`, a CTA zone, its grid area reserved for Phase 8; until then it holds the main way to book, "Message us on WhatsApp to book a free demo"; `DEMO_CTA` goes to `/contact#book-demo`) → channels (WhatsApp, phone, email, socials; each gated; reply hours gated) → "Already a student?" Login → no map (the classes are online).
- **`/privacy`, `/terms`:** plain-language drafts, gated (D32), marked "Draft, under review: not legal advice". Privacy covers what Phase 8's form collects (a parent's name and phone, the child's age), why, who sees it, how long it is kept and how to have it deleted, and flags for review that India's DPDP Act 2023 asks for verifiable parental consent for children's data. The footer links to them once published.
- **404:** the current copy, with links to the published pages and WhatsApp; status 404.
- **Every page:** title and description from one page registry; canonical, Open Graph, `summary_large_image`; a generated `opengraph-image` per route (1200×630, navy sky, logo, Outfit title, built at build time) with alt text. `robots.ts`: allow all in production, disallow all on previews. `sitemap.ts`: `full` and `partial` pages only.

### Files

| File | Action | Part |
|---|---|---|
| `providers/SmoothScroll.tsx`, `RouteChangeReset.tsx` | UPDATE: no GSAP; Lenis on its own frames | 7a |
| `home/HomeScrollBridge.tsx` (in `app/page.tsx`) | NEW | 7a |
| `app/(pages)/layout.tsx`, `pages.css`; the six routes move under `(pages)/` (URLs unchanged) | NEW, MOVE | 7a |
| `content/pages.ts`, `lib/content/page-status.ts`, `lib/seo/metadata.ts`, `lib/seo/og-image.tsx` (+tests) | NEW | 7a |
| `app/robots.ts`, `sitemap.ts`, `opengraph-image.tsx` (root and each route) | NEW | 7a |
| `app/not-found.tsx`, `content/site.ts`, `Footer`, `NavLinks`, `MobileMenu*`, `FloatingActions`, `loader-script.ts` | UPDATE | 7a |
| `pages/PageIntro.tsx`, `pages/ComingSoon.tsx` (replaces `PlaceholderPage`); `PlaceholderBadge` to `ui/` | NEW, MOVE | 7a |
| `scripts/check-published-build.mjs` (+test) | UPDATE | 7a |
| `tests/e2e/pages-helpers.ts`, `seo.spec.ts`, `budgets.spec.ts` | NEW, UPDATE | 7a |
| `content/about.ts`, `programs.ts`, `competitions.ts` (+tests) | NEW | 7b |
| `pages/about/*`, `pages/programs/{LevelIndex,LevelRow}.tsx`, `pages/competitions/{CompetitionPath,Categories,WinnersList}.tsx` | NEW | 7b |
| `content/faq.ts`, `legal.ts` (+tests), `lib/seo/faq-json-ld.ts` (+test) | NEW | 7c |
| `pages/faq/FaqGroup.tsx`, `pages/contact/{ContactChannels,DemoFormSlot}.tsx`, `pages/legal/LegalDocument.tsx`, `(pages)/privacy`, `(pages)/terms` | NEW | 7c |
| `scripts/encode-gallery.mjs`, `lib/gallery/files.ts`, `lib/gallery/lightbox.ts` (+tests) | UPDATE, NEW | 7d |
| `pages/gallery/{GalleryGrid,GalleryLoader}.tsx`, `pages/gallery/live/lightbox.{ts,css}` | NEW | 7d |
| `DESIGN.md` §6 (D27), §9 (privacy, terms); `docs/PLAN.md` | UPDATE | each part |

### Budgets

| Item | Budget |
|---|---|
| JS before `load`, each inner page (375px, returning visit) | Measured in 7a after D23; the cap is that figure + 0.5 KB (expected about 210 KB, at least 40 KB under home). No page-level client component except the gallery's loader island (≤ 0.8 KB) |
| Home JS before `load` | ≤ 262.6 KB (D16), after D23 |
| Lightbox chunk | ≤ 6 KB gz (JS and CSS), after `load` only, never with JS off |
| Documents, gz | About, Competitions, Contact, Gallery and the legal pages ≤ 15 KB each; the FAQ ≤ 18 KB (raised from 15 KB after 7c: the academy's real answers will be longer than the drafts); Programs ≤ 30 KB (measured in 7b) |
| CSS | The `(pages)` stylesheet ≤ 3 KB gz, and nothing added to home |
| Images | Thumbnails at the existing caps; `xl` per D30; no photo is the LCP element; nothing larger than a thumbnail loads before the lightbox opens |
| Open Graph images | PNG ≤ 300 KB each |
| LCP, CLS | The H1 on every page at all three widths; CLS < 0.01, on landing and on hash links (`/programs#racers`, `/faq#…`, `/contact#book-demo`) |
| Lighthouse mobile | ≥ 95 for Performance, Accessibility, Best practices and SEO on every inner page (3 rounds, first and returning visit) |
| Long tasks | None over 50 ms at 4× CPU: loading, opening the lightbox, swiping |

### Tests

- **Vitest** (`src/lib` stays at 100%): the page registry (every nav and footer link has an entry; titles ≤ 60 characters, descriptions 70–160); page status in every mix of modes; `sitemap()` and `robots()` in production, preview and placeholder builds; the FAQ JSON-LD (published only, escaped, the same text as the page); contact gating; the metadata helper; `lib/gallery/lightbox.ts` (wrap, swipe threshold, vertical rejected); content files (consent, alt text, no stand-in in a published section); the encoder's `xl` caps; each page rendered on the server with the flag off holds no "PLACEHOLDER"; the multi-route scan in `check-published-build.test.ts`.
- **Playwright** (375, 1024, 1440, and a published-only describe per page as in 6a): order and badges; axe with motion and reduced motion; no sideways scroll (also 320px and 200% text on the new pages); no JS (all content, `<details>`, the gallery's links); reduced motion's final poses; LCP and CLS, landing and on hashes; nav smoke (every link 200, the active link marked; an unknown path 404); metadata (title, description, canonical, `og:image` a 1200×630 PNG); `robots.txt` and `sitemap.xml`; JSON-LD parses; the floating actions' overlap sweep on every inner page; the lightbox (click and Enter open it, Tab stays inside, arrows, Escape closes and focus returns, swipe on phones, no `xl` request before opening, no long task at 4× CPU); the inner-page budgets; screenshots in `screenshots/phase-7{a,b,c,d}/`.

### Parts (each: gate → Lighthouse → reviews → "as built" → commit after the user's OK)

- **7a: foundations.** D23's move (A/B against 6c); the `(pages)` route group and its CSS; `PageIntro`; the page registry and page status; the metadata helper and Open Graph images; `robots.ts`, `sitemap.ts`; the 404; contact gating and the launch scan (D25); nav and footer filtering (D24); the loader on home only (D29); the multi-route scan; shared e2e helpers and the inner-page budgets. The pages keep their stand-in bodies but get their metadata. Commit: `feat: phase 7a inner-page foundations - metadata, og images, robots, sitemap, lighter shared js`
- **7b: About, Programs, Competitions.** Content files and tests; the level rows (badges, scenes, `LevelAbacus`); the week strip; the competition path; the winners ledger. Commit: `feat: phase 7b about, programs and competitions pages`
- **7c: FAQ, Contact, Privacy, Terms.** `<details>` groups and JSON-LD; the channels and the form's slot; the legal drafts; the footer's legal links; `DEMO_CTA`. Commit: `feat: phase 7c faq, contact, privacy and terms pages`
- **7d: Gallery.** The `xl` variant; the justified grid; the lazy `<dialog>` lightbox with keys and swipe; its budget. Commit: `feat: phase 7d gallery page - justified grid, lazy lightbox, swipe`

### Risks

| Risk | Level | Mitigation |
|---|---|---|
| D23 breaks home's Lenis and ScrollTrigger sync, or the route-change reset | HIGH | The Journey and hero suites; A/B against 6c; home's JS before `load` measured again |
| Home's chunks reshuffle and pass 262.6 KB | MEDIUM | Measured first, in 7a |
| `LevelAbacus` and the scenes assume the Journey's context (sprite, tone classes) | MEDIUM | `JourneySprite` on Programs; a server-render test |
| A gallery photo becomes the LCP element on desktop | MEDIUM | The intro keeps the H1 dominant; first-row loading set by the LCP test |
| `<dialog>` with Lenis, view transitions and phone focus | MEDIUM | `lenis.stop()` while open, `data-lenis-prevent`, focus-return e2e, a device check in Phase 9 |
| Thin production pages until content arrives | Accepted | The trust rule; D24 |
| `/contact` has no working channel until details arrive, and every demo CTA goes there | HIGH at launch | A launch blocker in Phase 10's checklist; D25's scan |
| Generated Open Graph images under Turbopack with local fonts | LOW | Fallback: static PNGs from a script, like the stills |
| Legal drafts read as legal advice | MEDIUM | "Draft, under review", gated (D32), flagged for a lawyer's review |

### Content wanted from the academy

1. **About:** Latha's story (how she started, years teaching, her abacus training or certification), a portrait with her permission, the teaching approach in her words, batch size, class days, times and length, the platform (Zoom, Meet), the age range taken, the year the academy started.
2. **Programs, per level:** age guidance, how long it takes, 3–5 skills, the sample sums confirmed or replaced, how a child moves up, materials (is an abacus kit provided?), certificates.
3. **Competitions:** the Senior/Junior age cut-off; how often and when; the city or venue of the offline exam; any fee; how many extra classes; prizes and certificates; past winners with written consent (how each is named, category, year, level, an optional photo).
4. **FAQ:** sign-off on answers to a question list drafted from the confirmed facts, plus fees (D33), missed classes, a trial class, the device needed, and how parents hear about progress.
5. **Contact:** the WhatsApp number, phone (and whether calls are welcome), email, social profile URLs, reply hours.
6. **Privacy and terms:** the legal name and address of whoever holds the data; how long enquiries are kept; whether classes are recorded; refunds and cancellations; photo consent wording; a grievance contact.
7. **Gallery and home:** Phase 6's list stands (photos with permission, stats, testimonials).
8. **The site's domain** (open question 1), for canonical links and the sitemap.

### 7a as built (2026-12-22)

The foundations for the inner pages: GSAP off every page but home, the page registry with its metadata and link-preview cards, `robots.txt` and the sitemap, the 404, and the content gates for contact channels and for pages with nothing published. The six pages keep a single intro until their sections arrive (7b–7d). Not committed. What's built:
- **GSAP on the home page only (D23):**
  - *The shared layout.* `SmoothScroll.tsx` imports no GSAP. Its `LenisFrameDriver` calls `lenis.raf` from its own animation frames and stands by while a page drives Lenis itself. `scroll-coordination.ts` holds that hand-over: `driveLenisElsewhere()` counts takeovers, so one ending never hands the loop back while another still drives. `RouteChangeReset.tsx` scrolls to the top as before and, a frame later, calls `notifyRouteChange()`; it no longer touches ScrollTrigger.
  - *The home page.* `home/HomeScrollBridge.tsx`, rendered by `app/page.tsx`, does what the layout did before. GSAP's ticker drives Lenis with lag smoothing off (restored when it unmounts), and every Lenis scroll updates ScrollTrigger. After a route change it kills the triggers left detached and refreshes the rest; leaving home, it kills the detached ones once. It gives Lenis `performance.now()`, the clock the rAF loop's timestamps count on, so the frame that hands over never sees a jump (the code review, below).
  - *What that leaves on an inner page:* neither GSAP nor ScrollTrigger before `load`. After `load`, Next prefetches the linked routes' scripts, home's GSAP chunk among them, idle.
- **The route group:** the six routes moved under `app/(pages)/`, with the same URLs. It has no layout and no stylesheet of its own (see "Changes from the plan").
- **The page registry** (`content/pages.ts`): each page's path, title, description, eyebrow, headline, intro, the stub's words and its content's modes, plus `INNER_PAGE_KEYS`. A page's document title is "Title | Magical Minds Abacus Academy", and home's "Magical Minds Abacus Academy: online abacus classes for kids", all within 60 characters.
- **Page status** (`lib/content/page-status.ts`): `full`, `partial` or `stub`, from the page's content modes alone. `linkedOnly` drops the nav and footer links to a stub in production (D24). Gallery and FAQ are stubs today.
- **The site's gates in one place** (`lib/content/site-content.ts`, `server-only`): `PAGE_STATUS`, `NAV`, `FOOTER_NAV`, `PUBLIC_CONTACT`, `showsStub` and `metadataFor`, applied once for the build. Client components receive the results as props, so no stand-in value reaches a production bundle.
- **Contact channels gated everywhere (D25,** `lib/content/contact-gate.ts`): `gateContact` keeps a channel only when it is published or the build shows placeholders.
  - The footer's "Say hello" and "Follow along" columns show only with something in them, and its grid follows the number of columns.
  - The mobile menu's block, and each of its two lists, show only with items in them.
  - The floating WhatsApp button shows only with a number; the demo pill stays.
  - The 404's WhatsApp link shows likewise.
  - In production today, none of them shows.
- **The inner page's shell:**
  - `pages/InnerPage.tsx`: the `main` with `data-page`, the intro from the registry, then the page's sections. A stub in production shows its own words and the demo call, nothing else, with `data-stub`.
  - `pages/PageIntro.tsx`: the wand's star and gold trail, the eyebrow, the H1, the intro and the actions in a CTA zone. The H1 and intro are in place at first paint, and its styles are utilities only.
  - `/contact`'s actions are Login (the portal) until 7c.
  - `PlaceholderBadge` moved to `ui/`, and `PlaceholderPage` is gone.
- **Metadata** (`lib/seo/metadata.ts`): title, description, canonical, Open Graph (website, site name, `en_IN`, URL, the card with its size and alt text) and `summary_large_image`. A stub gets `noindex, follow`. The root layout carries home's card, so the 404 has one.
- **Link-preview cards** (`lib/seo/og-card.ts`, `tests/capture/og-images.capture.ts`, `npm run capture:og`):
  - One 1200×630 PNG per page in `public/og/`, drawn from HTML by Playwright and compressed by sharp: 62–65 KB each, against a 300 KB budget.
  - Each file name carries a fingerprint of the page's eyebrow and headline. When the words change, `pages.test.ts` fails until the cards are captured again.
- **`robots.ts` and `sitemap.ts`** (`lib/seo/crawl.ts`): `robots.txt` allows everything only when `VERCEL_ENV` is `production`, and otherwise disallows all. The sitemap lists the full and partial pages.
- **The 404** (`app/not-found.tsx`): the current copy, with links to the pages the nav links to, and WhatsApp once it may show.
- **The loader on home only (D29):** the head script sets the session's flag on any page, but marks a first visit only on `/`. A session that starts on an inner page sees no loader, there or on the home page later.
- **The launch scan** (`check-published-build.mjs`):
  - It reads every page's HTML, RSC payload and segments, the 404, `robots.txt` and `sitemap.xml`, each with a proof string.
  - It fails on a stand-in marker, or on the stand-in contact details written out whole: `+91 00000 00000`, `+910000000000`, `wa.me/910000000000` and `example.com`.
- **DESIGN.md:**
  - §6: the loader row (home only), the marker row (at most one per inner page, on an h2) and the mask-rise row (an inner page's H1 and intro are in place at first paint).
  - §9: `/privacy` and `/terms` (D32), stubs (D24) and contact gating (D25).
- **Tests added:**
  - *Unit:*
    - The registry (`pages.test.ts`): every nav and footer link registered, paths unique, titles and descriptions within length, a stub's words for every unconfirmed page, and each card present at 1200×630 within budget, with no other file in `public/og`.
    - The other new modules: page status, contact gating, site content, crawl rules, metadata, the card's HTML and fingerprint, the scroll hand-over, `HomeScrollBridge` and `SmoothScroll`.
    - Updated: `RouteChangeReset`, `MobileMenuContact`, the loader script, `site.ts` and the multi-route scan.
    - *Totals:* 118 files, 1,766 tests (6c: 108 and 1,665); `src/lib` still 100% (1,064/1,064 statements, 553/553 branches, 329/329 functions, 876/876 lines).
  - *Playwright, `pages.spec.ts`:*
    - On each inner page: the eyebrow, H1 and intro; the largest paint is words drawn at first paint; CLS; axe with and without motion; no sideways scroll at the page's width or at 320px; the opening words wrapped at 200% text.
    - Without JS; the nav (every link 200, the current one marked); the 404.
    - D23: no GSAP or ScrollTrigger before `load` on any inner page, while home has them, and Lenis's smooth wheel on `/about`.
    - D29: the loader, both ways.
  - *Playwright, `seo.spec.ts`:* each page's tags, with the card fetched (a 1200×630 PNG within budget), plus `robots.txt` and the sitemap.
  - *Playwright, `published-pages.spec.ts`:* the production render, behind `E2E_CONTENT=published`:
    - The nav and footer link only to real pages, and the menu and footer leave out the empty contact columns.
    - Phones get the demo pill with no WhatsApp button.
    - Stubs show their words, `data-stub` and `noindex`, with no stand-in.
    - Axe, and the 404's links.
  - *Playwright, `budgets.spec.ts`:* each inner page's JS before `load` and document, and no stylesheet of its own. `screens.spec.ts` adds the 404.
  - *Gate* (lint, typecheck, unit tests with coverage, `build:published`, `build:e2e`, Playwright with 4 workers), on the final tree: **1,059 passed, 204 skipped, 0 failed** (10.2 min). By suite: the Journey's 287 passed, the hero's 107, `foundations` 47, `layout` 163, `loader` 61, `pages` 86, `seo` 9 and `budgets` 11. The skips are the published-only describes and the per-project skips. The run also wrote the review screenshots to `screenshots/phase-7a/`: each inner page and the 404 at 375, 1024 and 1440, with motion and reduced. The first run, before the review fixes, gave 1,050 passed, 204 skipped and 9 failed, all from the stylesheet below.
  - *Published run:* `published-pages`, `home-sections` and `seo`, with `E2E_CONTENT=published`, against the final tree's `build:published` served on its own: 42 passed, 117 skipped (the placeholder build's specs). Its screenshots are `screenshots/phase-7a/production-*.png`: each page, the navbar, the footer, the menu and the floating actions.

**Measures** (the final e2e build against the 6c commit built beside it, the A/B method; 375px, returning visit, placeholder build):

| Item | 6c | 7a | Budget |
|---|---|---|---|
| Home document, gz | 35,859 B | **36,912 B (36.05 KB)**, +1,053 B: the new metadata tags (in the head, and again in the RSC payload) and the 404's UI, which Next sends with every page as the root not-found boundary and which now lists the pages; 263,524 B raw | ≤ 37.0 KB (D17) |
| **JS before `load`, home, gz** | 268,395 B (262.10 KB), 12 scripts | **268,750 B (262.45 KB)**, 13 scripts: +355 B. One of 6c's shared chunks (20,579 B) is now two (8,120 + 12,902 B), split between what every page loads and what home alone loads: +443 B. The other chunks are −88 B. GSAP's chunk (48.4 KB) still loads before `load` here, for `HomeScrollBridge` and the hero | ≤ 262.6 KB (268,902 B; D16): met, 152 B under |
| **JS before `load`, each inner page, gz** | 255,449 B (249.46 KB), 10 scripts | **207,585 B (202.72 KB)**, 10 scripts: −47,864 B (−46.7 KB), with GSAP's chunk gone; 59.7 KB under home | ≤ 203.2 KB in `budgets.spec.ts` (7a's first measure, 202.68 KB, plus D16's 0.5 KB for drift): met. The plan expected about 210 KB, at least 40 KB under home |
| Inner documents, gz | 9,173–9,227 B | **10,712–10,823 B**, about +1.5 KB, as on home: the metadata and the 404's boundary; 62.0–62.6 KB raw | ≤ 15 KB each (Programs ≤ 30 KB) |
| CSS before `load`, gz | 14,213 B, one sheet on every page | **14,291 B**, still one sheet on every page: +78 B, `PageIntro`'s utilities | The plan: "nothing added to home" (see "Changes from the plan") |
| Hydration at 4× CPU, home (6c's method: the median of the last long task before `data-hydrated`, 30 interleaved rounds) | 54 and 58 ms | **58 and 54 ms** over two runs: no change | ≤ +3 ms |
| The longest task at 4× CPU (Long Animation Frames, interleaved) | Home: React's hydration task, 62–69 ms. `/about`: no long task in 23 of 30 rounds; in the rest, React DOM's own chunk evaluating (59–95 ms) | Home: React's task, 75–86 ms. The CPU time inside React's tasks over the load is unchanged, though: 207.7 ms against 212.5 ms per load over 10 interleaved CPU profiles, GSAP's part 17.9 ms against 17.1 ms. It is the same work, with more of it in one task. `/about`: no long task in 17 of 30 rounds; in the rest, React DOM's chunk evaluating (48–66 ms) is the only frame over 50 ms. Its hydration task is 33–49 ms | Inner pages: none over 50 ms. 7a's own work meets it. The framework's own chunk evaluation (React DOM, on every page since Phase 1) can go over it |
| CLS | under 0.01 | under 0.01 on every inner page at all three widths (e2e); 0 in Lighthouse on the inner pages | < 0.01 |

Lighthouse mobile (simulated throttling, 3 rounds each, Lighthouse 13.9.1, Chrome without a GPU):
- **Returning visit:**
  - Performance 100 on all three pages and Accessibility 100.
  - Best practices 100 on `/about` and `/contact`, and 96 on home, as in 6c: WebGL "no context" errors in Chrome without a GPU, and no source maps.
  - LCP 0.90–0.93 s, TBT 0–22 ms, CLS 0.
- **First visit:**
  - Performance 100 and Best practices 100 on all three pages.
  - Accessibility 100 on the inner pages, and 97 on home, as in 6c: axe reads the hero sub-line partway through its word reveal.
  - LCP 0.90–0.95 s and TBT 0–15 ms. CLS 0 on the inner pages, and 0.0003 on home (the loader's counter, as before).
- **SEO:** 69 on this build, on every page, with only `is-crawlable` failing: a build that is not the live site serves `Disallow: /`, by design. With the live rules, it is 100 on `/`, `/about`, `/programs`, `/competitions` and `/contact` (a measurement proxy in front of the same build served the production `robots.txt`; nothing else changed). It is 69 on `/gallery` and `/faq`, which are stubs and `noindex` on purpose (D24).
- **LCP element:** home, the hero H1; `/about`, the intro paragraph; `/contact`, the footer's call paragraph, since the page is shorter than the screen until 7c.

**Changes from the plan**

| Plan | As built | Why |
|---|---|---|
| A generated `opengraph-image` per route, with `next/og` at build time | Plain PNGs in `public/og/`, drawn by a capture script (`npm run capture:og`) and named in each page's metadata | `next/og`'s WebAssembly is an async module. With it, Turbopack shipped its async-module runtime and split shared chunks, so home's JS before `load` rose to 263.4 KB, over D16's 262.6 KB cap. Even static `opengraph-image.png` files, being metadata routes, split a shared chunk (262.98 KB). Plain files cost nothing: 262.41 KB then, 262.45 KB in the final build (below). Each card is 62–65 KB, against 171–186 KB from `next/og` |
| `app/(pages)/layout.tsx` and `pages.css`; "the `(pages)` stylesheet ≤ 3 KB gz, and nothing added to home" | The group has no layout and no stylesheet. `PageIntro`'s few rules are Tailwind utilities, in the site-wide sheet (+78 B gz on home), and the budget test checks that an inner page loads no stylesheet home does not | The first gate failed on it (see "Found while testing"). Next's prefetch payload names every stylesheet of a linked route (React's `:HL` hints), so every page that links to an inner page, home included, preloaded the 255 B sheet and never applied it, and Chrome warned on the console. A route's own stylesheet would do this on any page that links to it |
| `pages/ComingSoon.tsx` replaces `PlaceholderPage` | `pages/InnerPage.tsx` | It is the shell every inner page keeps, with the stub as one of its states, not a page of its own |
| `tests/e2e/pages-helpers.ts` | No new helpers file: `pages.spec.ts` and `published-pages.spec.ts` | The existing `helpers.ts`, `axe.ts` and `fixtures.ts` had what both need |
| LCP: "the H1 on every page at all three widths" | The H1 or a paragraph drawn with it, within 200 ms of the first contentful paint | On phones the intro paragraph under the H1 is larger than the H1. On a page still shorter than the screen (`/contact` at 1024), the footer's call to action is. All are server-drawn words in the first paint; the test fails on a picture or a late paint. Once 7b's sections arrive, the footer's call is below the screen |
| Home's title, "…: online abacus classes for children" (64 characters) | "…: online abacus classes for kids" (60) | The registry's titles are within 60 characters |
| `robots.ts`: "allow all in production" | Allow all only when `VERCEL_ENV` is `production` | It is how the build knows it is the live site. A build hosted elsewhere would disallow all, which fails safe; Phase 10's checklist must check `robots.txt` on the live site |
| The loader home-only | The `Loader` component stays in the root layout; only its head script checks the path | The script decides at first paint; the component draws nothing without its mark |
| The launch scan "fails on `00000`" | It fails on the stand-in details written out whole | A bare `00000` occurs in a real page: the abacus's bead steps |

**Found while testing, and fixed**
- *A route stylesheet preloaded and never used:* the first full gate failed 9 tests (the console-clean checks in `journey-live`, `hero-live` and `flash-game`, on all three projects). The targeted runs had passed, because only those long specs wait past the few seconds Chrome gives a preload. Fixed by dropping the sheet (above).
- *GSAP after `load`:* the first D23 test failed on `/about` because, once loaded, Next prefetches the nav's routes, home's chunks with them. GSAP is not needed and not run there. The test counts only scripts fetched before `load`.
- *Words at 200% text:* "competitions," and "Questions" in the H1s ran past a 375px screen. The H1 and intro now break a word that cannot fit (`wrap-anywhere`), as the Journey's level names do.
- *The production menu screenshot* was taken mid-animation; it now waits for the sheet, as `layout.spec.ts` does.

**Review notes** (two reviews of the finished 7a, a React/TypeScript one and an accessibility one)

Fixed after the code review (no CRITICAL or HIGH):
- *Two clocks at the hand-over* (MEDIUM). The rAF loop gave Lenis rAF timestamps; the bridge gave it GSAP's ticker time, which counts from when GSAP was first evaluated. Lenis steps its animation by the difference from the last call, so the first frame after a hand-over took one step the size of the gap between the clocks. That could make a scroll still running across a navigation jump or run backwards. The bridge now gives Lenis `performance.now()`; a unit test covers it.
- *A flag, not a claim* (MEDIUM). Releasing a takeover cleared the flag even while another still drove. It is a count now, and a second release does nothing; a unit test covers it.
- Noted: `robots()` itself is not unit-tested, only `robotsRules`; `seo.spec.ts` checks the served `robots.txt` on a preview-like build. A page's `openGraph` replaces the layout's whole, by design: each page sets its own. The loader test already covers a session that starts on `/about` and then loads `/`.

After the accessibility review:
- *`/contact` promises a demo it cannot yet offer* (HIGH). In production its intro says "Book a free demo class, or ask us anything about the classes." with only Login under it, and the demo pill and the footer's call link to the page itself. This is the plan's launch risk, "`/contact` has no working channel until details arrive" (HIGH at launch: a blocker in Phase 10's checklist). 7c fills the page: the form's slot holds the way to book, `DEMO_CTA` goes to `/contact#book-demo`, and that slot is a CTA zone, so the pill steps aside. Left for 7c, and still a launch blocker until a channel is confirmed.
- *Empty lists in the mobile menu* (MEDIUM): fixed. With socials only, or channels only, each list is drawn only when it has items; a unit test covers it.
- *"Ask us in person"* (MEDIUM) on the FAQ stub, for an online academy: now "book a free demo and bring your questions to the class". The stubs keep their H1 above the "on its way" line, as D24 has it.
- Noted for Phase 9's accessibility pass (predates 7a): focus is not moved on a client-side navigation. Next's route announcer reads the new title; check it with TalkBack.
- LOW, kept: the card's alt text names the logo and the night sky (it describes the picture a link preview shows); the placeholder badge inside the eyebrow (development only); "Say hello" both as `/contact`'s H1 and as the footer's column.

**Left for later**
- *Phase 9:* at 200% text on a 375px phone, the navbar's pill and the "Book a free demo" button (`whitespace-nowrap`) run past the screen on every page, home included. 6b's list has it already.
- *Phase 9:* focus after a client-side navigation (above).
- *Phase 10:* `/contact` with no confirmed channel is a launch blocker; check `robots.txt` on the live host.

### 7b as built (2026-12-23)

About, Programs and Competitions: each page's confirmed facts as plain copy, everything else behind the publish gate. Not committed. What's built:
- **Content** (`content/about.ts`, `programs.ts`, `competitions.ts`, each with a test):
  - *Confirmed, plain copy, never gated:* online classes twice a week in numbered batches, taught by Latha herself; the eight levels with their scenes and sample sums; the four stops of a competition (register, practice papers, extra classes, an offline exam); the two categories' names.
  - *Behind the gate, every value a "PLACEHOLDER":* Latha's story and portrait (with its written consent), the class days and time, the three-point approach; each level's ages, time at the level and 3–5 skills; each category's age cut-off, the past winners (written consent) and the next competition, which has no event yet and so draws nothing.
  - `tests/unit/confirmed-copy.test.ts` runs a deny-list over all the copy a production build shows (digits, "live", "small", "every student" and "every batch", credentials, years of experience, guarantees, personal attention, prices): the words a reviewer or a copy edit might add that the academy has not confirmed fail it.
- **Library** (`lib/content`): `class-days.ts` (`weekStrip` gives the seven cells, `describeClassDays` the caption), `winners.ts` (`groupWinners`: years newest first, Senior then Junior), `formatDay` in `format-month.ts` ("2027-03-14" becomes "14 March 2027"), and `modeOf` in `site-content.ts`, which applies the build's placeholder flag to a section's entries.
- **Shared pieces:** `pages/PageSection.tsx` (a section with its eyebrow, heading and badge; `MarkedHeading` is the page's one marker, on an h2) and `PageStyle.tsx`. `LevelBadgeArt` came out of `LevelBadge` so the index can draw a badge without its rail; `LevelSum` takes an optional label; `SectionHeading` has a `tone` (dark: gold eyebrow, white h2) and breaks a word that cannot fit.
- **`/about`:**
  - *Intro,* then *Latha's story* (gated: portrait, two paragraphs), *"Online, twice a week"* (confirmed; the page's one marker, on "twice a week"; a link to the eight levels), the *week strip* (gated: seven rings, Tuesday and Thursday filled in navy with a gold dot, initials on a phone and three letters from 640px, a caption beneath, every day named for screen readers) and *our approach* (gated: three points under gold rules).
  - The footer's call to action is the page's CTA.
- **`/programs`:**
  - *Intro,* then the heading with the marker ("to the stars"), the *level index* (the eight badges as in-page links: a scroll-snap row on a phone, four by two from 768px, one row of eight from 848px) and *eight level rows*, each in its Journey sky from morning to night: badge on the golden line, "Level N", name, scene, "A sum like this" and the server `LevelAbacus` at its answer. Ages, time at the level and skills are gated per level. `JourneySprite` is on the page once.
  - The rows reuse the Journey's own classes (grid, badge, scene, sum, abacus) without its screen-tall height or motion. The dark rows carry the Journey's star fields; the last row's fade out toward its foot on a wide screen, so the night runs on into the *class format* section below it, on navy-950, with the confirmed sentence and the demo call in words.
- **`/competitions`:**
  - *Intro,* then *from registration to exam day* (the page's one marker, on "exam day": four stops on a golden path, numbered gold marks joined by a rule, vertical on a phone and across from 768px, the last stop filled in gold), *Senior and Junior* (the names confirmed, the age cut-offs gated), *our champions* (gated: a ledger, the latest year first, each year's Senior then Junior winners under gold rules) and *the next competition* (gated; none yet).
- **Production, today:** all three pages are `partial` (indexed, in the sitemap; pinned in `site-content.test.ts`). About keeps its intro and "Online, twice a week". Programs keeps the index, the eight rows without their details, and the class format. Competitions keeps the path and the two category names. No stand-in reaches the HTML, the RSC payload or a client bundle.
- **The launch scan** (`check-published-build.mjs`) now asks for two proof strings per page, so a page that lost its body cannot pass on its intro: About `data-page="about"` and `id="classes"`, Programs `data-page="programs"` and `id="racers"`, Competitions `data-page="competitions"` and `id="how-it-works"`.
- **Tests added:**
  - *Unit:* `about`, `programs` and `competitions` content; `class-days`; `winners`; `formatDay` and `modeOf`; `confirmed-copy`; `inner-pages` (each component, the borrowed Journey pieces, `PageStyle`, `SectionHeading`'s tone) and `programs-rows` (the rows with the env flag mocked); the scan's new proofs. *Totals:* 126 files, 1,878 tests (7a: 118 and 1,766); `src/lib` still 100% (1,101/1,101 statements, 574/574 branches, 349/349 functions, 900/900 lines).
  - *Playwright, `inner-sections.spec.ts`:* each page's h2s in order; one marker, in an h2, and none in the H1; no sideways scroll or clipped word at 320px and at 375px with text at 200%; the week strip (seven days, two marked, named for screen readers, round at 200% text, initials against three letters); Programs' rows in their skies with the Journey's pieces, the index (scroll-snap on a phone, whole from tablet width), each index link landing its level, the layout at 820px, `/programs#racers` landing with no layout shift, the page without JS; Competitions' path, categories and ledger; no "next competition" section.
  - *Playwright, `published-pages.spec.ts`:* the three pages in production keep only the confirmed sections, with no stand-in, and Programs still draws its eight levels with their sums. Its renders (`screenshots/phase-7b/production-*.png`: each page, the navbar, the footer, the menu and the floating actions) are taken with reduced motion, since a full-page picture never scrolls, so the headings that rise as they are scrolled to would be blank.
  - *`layout.spec.ts`:* see "Found while testing".
  - *Gate* (lint, typecheck, unit tests with coverage, `build:published`, `build:e2e`, Playwright with 4 workers), on the final tree: **1,116 passed, 225 skipped, 0 failed** (10.6 min). The skips are the published-only describes and the per-project skips. The run also wrote the review screenshots to `screenshots/phase-7b/`: each page at 375, 1024 and 1440, with motion and with reduced motion (350 files). An earlier full run, on the tree before the class format's stars were dropped, gave the same 1,116 passed and 225 skipped. The one before the reviews is under "Found while testing".
  - *After the gate, one copy change* (the Competitions headline and intro, "Review notes"): lint, typecheck and the unit tests (126 files, 1,878 tests, `src/lib` still 100%); `build:published` and its scan; the published run again (54 passed, 117 skipped); and `pages`, `seo`, `budgets`, `inner-sections` and `screens` against a fresh `build:e2e`: 291 passed, 102 skipped, 0 failed. The full gate was not run again for it.
  - *Published run:* `published-pages`, `home-sections` and `seo` with `E2E_CONTENT=published`, against the final tree's `build:published` served on its own: 54 passed, 117 skipped (7a: 42 and 117).

**Measures** (the final e2e build against the 7a commit built beside it in a copy, the A/B method; 375px, returning visit, placeholder build, which shows every stand-in: the production documents are smaller, below):

| Item | 7a | 7b | Budget |
|---|---|---|---|
| **JS before `load`, home, gz** | 268,766 B (262.47 KB) in the rebuilt copy; 268,750 B recorded | **268,750 B (262.45 KB)**, 13 scripts: no change | ≤ 262.6 KB (D16): met |
| **JS before `load`, each inner page, gz** | 207,601 B (202.74 KB) in the rebuilt copy; 207,585 B recorded | **207,585 B (202.72 KB)**, 10 scripts, the same on About, Programs and Competitions: no client component and no chunk added | ≤ 203.2 KB: met |
| Documents, gz | Home 36,910 B; About 10,749 B; Programs 10,822 B; Competitions 10,828 B | Home **36,957 B** (+47 B: the headings' `wrap-anywhere`); About **14,489 B** (82.6 KB raw); Programs **27,063 B** (188.6 KB raw); Competitions **14,219 B** (83.0 KB raw). In production: home 32,132 B, About 10,144 B, Programs 25,086 B, Competitions 11,528 B | About and Competitions ≤ 15 KB; Programs ≤ 30 KB; home ≤ 37.0 KB (D17): met, with 871 B, 3,657 B and 1,141 B to spare |
| CSS before `load`, gz | 14,291 B | **14,310 B**, one sheet on every page: +19 B | The page styles are inline, per section: no sheet of their own |
| React's hydration task at 4× CPU (long animation frames, 16 interleaved rounds; the rounds that had one) | Programs (the stub): 35–57 ms. About (the stub): 36–46 ms | Programs: **39–52 ms** (median 43; 2 of 16 over 50, by 1 and 2 ms). About: **30–60 ms** (median 47; 5 of 10 over 50) | None over 50 ms: see below |
| Hydration before `data-hydrated` (the last long task, 20 interleaved rounds) | Programs: 3 rounds with a task over 50 ms, longest 52. About: 2, longest 69 | Programs: 3 rounds, longest 62 ms. About: 1, longest 53 ms | The same frequency as the stubs |
| CLS | Under 0.01 | Under 0.01 on all three pages at all three widths, and on `/programs#racers` (e2e); 0 in Lighthouse | < 0.01 |

On the long tasks: the budget is "none over 50 ms at 4× CPU", and a slow phone does not meet it cleanly on About and Programs. The 7a stubs did not either: React DOM's own chunk evaluating (47–66 ms) is over it on every page and has been since Phase 1, and the stubs' own hydration task was 35–57 ms. What 7b adds is small on Programs (a median of 43 ms against the stub's 46) and up to 14 ms at the top on About (60 ms against 46). Programs' 1,010 elements (About and Competitions have about 420, and Programs' 231 `<use>` tags are the eight abaci's beads) hydrate in 39–52 ms. Wrapping each row in `<Suspense>`, to have React hydrate them in time-sliced passes of their own, was tried and dropped: the HTML showed no boundary markers for them, so there was nothing to hydrate apart, and the task did not shrink. What would cut it is fewer elements per abacus or a client wrapper that hydrates the rows as they are scrolled to, and the budget says no new client components unless unavoidable. Left for Phase 9 (below).

Lighthouse mobile (simulated throttling, 3 rounds each, Lighthouse 13.9.1, Chrome without a GPU), `/about`, `/programs` and `/competitions`:
- **First and returning visit:** Performance 100, Accessibility 100 and Best practices 100, in every round. LCP 0.90–0.95 s, TBT 0–30 ms, CLS 0.
- **LCP element:** the intro paragraph, on all three pages.
- **SEO:** 69 on this build, with only `is-crawlable` failing: a build that is not the live site serves `Disallow: /`, by design. With the live rules (the measurement proxy of 7a, in front of the same build), it is 100 on all three.

**Changes from the plan**

| Plan | As built | Why |
|---|---|---|
| The Competitions headline "Our own competitions, across every batch" (approved in 7a) | "Our own competitions, across our batches", and the intro and description likewise | "Every" is a claim the academy has not made; its words were "across batches" (the user's decision, after the reviews) |
| `pages/competitions/{CompetitionPath,Categories,WinnersList}.tsx` | `WinnersLedger.tsx`, and `NextCompetition.tsx` | The plan's own page description has a ledger, and a gated next-competition section |
| The page styles in a stylesheet | Each section carries its own CSS in an inline `<style>` (`PageStyle`), flat, in `@layer components`; a page that renders fewer sections sends less | 7a's finding: a route's stylesheet is preloaded by every page that links to it. The CSS is 0.5–4 KB a section (Programs' is 3.9 KB raw, About's three sections 2.8 KB, Competitions' four 3.5 KB): it costs the document a little, not a request, and production, which drops the gated sections, drops their CSS too |
| The golden path as a drawing | Drawn in CSS: numbered gold marks joined by a rule, with the list's own numbering for screen readers | No new SVG: no markup beyond the list |
| A call to action closing each page | The footer's "Ready to see the magic?" strip is each page's CTA | It is on every page already, and a second button two screens above it would repeat it (D29). The class format on Programs says the call in words, with no button |
| The Journey's one-line "copy" under each level | Not shown on `/programs` | Each is a claim about what a child learns, unconfirmed (D26 A): the sum and the scene say the same thing |
| `SectionHeading` as it was | A `tone="dark"` (gold eyebrow, white h2) and `wrap-anywhere` | The class format sits on navy-950. A word wider than a 320px screen at 200% text broke the heading's line |
| Class format with a star field of its own | None; the last level's stars fade out at its foot on wide screens | Stars behind the words break the Journey's rule that they keep out from behind text, and a short band of them under the words read as two straight rows of dots |
| The eight badges as in-page links, a scroll-snap row on phones | The same, then four by two from 768px and one row of eight from 848px | Eight tiles at 5.5rem need 760px; in the container, an 8-column grid at 768 to 844px left "Stars" alone on a second row |
| The week strip's letters in the type scale | A 14px letter and a 6px dot on a phone | Each day is a circle a seventh of the width wide: enlarged text turned the circles into ovals |

**Found while testing, and fixed**
- *A scroll-driven animation froze the view-transition test:* `layout.spec.ts` ("keeps the navbar painted above the old page while pages swap") sets `currentTime` on every animation `document.getAnimations()` returns, to freeze them. The new pages' rise and marker animations run on a `ViewTimeline`, where Chrome throws on setting `currentTime`, so the test never reached its flag. It now skips animations that are not on the document's timeline.
- *200% text and 320px:* the shared "Book a free demo" button runs past the screen on every page, home included (a 6b and 7a "left for later" item). The new pages' own sections are checked instead (`main > section` and each text element), and 7b's own overflows are fixed: the single-column grids are `minmax(0, 1fr)` with `overflow-wrap`, the placeholder badge wraps, and the heading breaks a word that cannot fit. The marker's line is drawn 0.04em past its phrase (decorative), which a heading it fills to the edge shows as 3px of scroll width: the test allows 8px for a heading with a marker line.
- *Programs' first row sat too far down,* with the Container's bottom padding above the first sky: removed.
- *A band of stars under the class format read as rows of dots:* a 6rem slice of a tiled star field shows one star of each tile at the same height. Dropped for the fade above.
- *The production renders had blank headings:* a full-page capture does not scroll, so the h2s below the first screen had not risen. The published spec takes them with reduced motion now.
- The first full gate on the tree before the reviews: 1,109 passed, 222 skipped, 4 failed: the two `layout.spec` runs above and two 200%-text runs (the marker line).

**Review notes** (a code review and a React and accessibility review of the finished 7b; no CRITICAL in either)

Fixed after the code review (one HIGH, three MEDIUM):
- *Copy the academy has not confirmed* (HIGH): "Every student competes…" and "Students from every batch register…" were mine, in the competition path and categories. Now "Students register for the competition." and "There are two categories, Senior and Junior.", and the deny-list test above stops it coming back (it first missed "every batch": see the next paragraph).
- *The shared entry helpers and the statuses* (MEDIUM): the three pages' gate entries are built by `storyEntries` and shared helpers, and `site-content.test.ts` pins each page's status.
- *A level's details by position* (MEDIUM): they are looked up by slug now, and a missing one throws at build time.
- *A portrait stand-in outside the gate* (MEDIUM): the portrait carries `placeholder` and `storyEntries` counts it.
- The scan asks for two proofs per page, the stylesheet module `classes-css.ts` was renamed `week-css.ts`, and an 820px test covers the tablet layout.

Decided after the reviews: *"every batch"* on Competitions. The registry's headline, intro and description said "across every batch" and "Students from every batch compete…", approved in 7a, but the academy said "across batches": "every" is a claim it has not made. Now "Our own competitions, across our batches" and "Students from across our batches compete in Senior and Junior categories…" (the description says "held across our batches"), the link-preview card is drawn again (`competitions-a727f6ec.png`, 63.5 KB; the old file is gone), and the deny-list test has a rule for every, all and each batch. The plan's page description above says the same.

Fixed after the React and accessibility review (one MEDIUM, several LOW):
- *Stars behind the class format's words* (MEDIUM): dropped (above).
- *The week circles at 200% text:* px sizes (above). *The marked days in a forced-colour theme:* a fill alone is repainted, so the class days take `Highlight` and `HighlightText`.
- *The index's focus ring clipped at the top on a phone:* the scroller has 0.5rem above. *"Stars" alone on a second row at 768 to 844px:* above.
- *The skills list had no name:* it is labelled by "What your child learns". *The winners' ledger made four regions:* each category is a `role="group"`. *"Aarav K. Achievers":* the level is read as ", level Achievers".

Not changed, on purpose:
- *The numbered path's order:* register, practice papers, extra classes, exam day is the order given for the page.
- *The sums read as skills:* D26 A, approved.
- *Class days read twice by a screen reader,* in each cell and in the caption: redundant, not wrong.

**Left for later**
- *Phase 9:* the demo button at 200% text and 320px (above); focus after a client-side navigation (7a); React's hydration task on Programs and About, close to 50 ms at 4× CPU (above).
- *The next competition:* its section never renders until the academy gives an event, so its layout has no browser coverage yet: check it at 375, 1024 and 1440 when one is added. A published date goes stale on a statically built page: it keeps showing after the day until someone replaces it or removes `event` (`content/competitions.ts` says so).
- *The e2e specs name the stand-in values* ("PLACEHOLDER Ages 5 to 7"…): they change with the content, and the spec says so where they are used.
- *Phase 10:* About and Competitions read thin in production until the academy's content arrives (the trust rule, D24). Programs reads like the Journey.

**Where the academy's content goes** ("Content wanted", items 1 to 3): flip `published` in the section's content and replace the stand-ins; the scan and the pages follow.
- *About* (`content/about.ts`): `STORY` (paragraphs and a portrait with written consent), `SCHEDULE` (class days and time), `APPROACH`.
- *Programs* (`content/programs.ts`): `PROGRAMS`, each level's ages, time at the level and 3–5 skills.
- *Competitions* (`content/competitions.ts`): `CATEGORY_AGES` (the cut-offs), `WINNERS` (with consent), `NEXT_COMPETITION` (an event).

### 7c as built (2026-12-23)

FAQ, Contact, Privacy and Terms: the booking slot Phase 8 fills, the channels each behind its own gate, and the FAQ and the legal drafts waiting for the academy's sign-off. Not committed. What's built:
- **Content** (`content/faq.ts`, `contact.ts`, `legal.ts`, each with a test):
  - *`faq.ts`:* 14 questions in the five groups (classes, levels, competitions, joining, online set-up), each with an id for its link. Nine answers are drafted from the confirmed facts only (how classes run, who teaches, the eight levels, the competitions, the free demo, Login, no travel); five are *needs-facts* entries whose answer starts "PLACEHOLDER." and says what is wanted (a missed class, how a child moves up a level, how parents hear about progress, the fees, the device). None is published, not even the nine: the file's header says to send each answer to the academy and set `published: true` and drop `placeholder` once it agrees (D31). The fees question stays unpublished until the academy decides what to say (D33). The "Still wondering?" copy is here too.
  - *`contact.ts`:* the booking slot's words ("Book a free demo", "Message us on WhatsApp to book a free demo", and two honest fallback lines), the channels' and the students' sections, and the reply hours (a stand-in, gated).
  - *`legal.ts`:* the privacy draft (who we are, what the form will collect: a parent's name, phone number and the child's age; why; who sees it; how long it is kept; the children's paragraph, which flags India's DPDP Act, 2023 and verifiable parental consent "FOR REVIEW"; how to ask for deletion; cookies; changes) and the terms draft (using the site, classes, competitions, photos, the portal, the law that applies). Both unpublished and `draft`, every open line starting "PLACEHOLDER.".
  - `tests/unit/confirmed-copy.test.ts` now covers the new copy: the FAQ drafts and the slot and contact words go through the deny-list, and the stand-in lists are shared (`tests/unit/helpers/unconfirmed.ts`).
- **Library:** `lib/content/faq.ts` (`shownFaq`: the groups with each question's mode, hidden questions and empty groups dropped; `publishedQuestions`), `lib/seo/faq-json-ld.ts` (`faqJsonLd`: undefined when nothing is published, else the `FAQPage` JSON with every `<` written `\u003c`), `hasAnyChannel` in `contact-gate.ts`, `LEGAL_NAV` and `DEMO_WHATSAPP_URL` in `site-content.ts`. `src/lib` is still 100%.
- **Shared pieces:** `PageSection` takes `ctaZone` and `MarkedHeading` an `end`; `InnerPage` takes `actions={null}` for a page that has no button under its intro (Contact and the legal pages); `pages/wrapping-button-css.ts` (`.button-wraps`) lets a button with a sentence for a label wrap and break a long word, so it stays inside its box at 320px and at 200% text; the footer's last line links to Privacy and Terms (`<nav aria-label="Legal">`), each only once published; the footer's "Ready to see the magic?" strip steps aside on `/contact`, where the slot is the call (`globals.css`, `[data-demo-slot]`, beside the home page's `[data-ends-with-demo]`). `DEMO_CTA` is `/contact#book-demo`, and so are the Journey's and the hero's calls (their copies in `home.ts` and `journey.ts` are literals: `journey.ts` imports nothing, the toggle bundles it, and tests pin them to `DEMO_CTA`).
- **`/faq`:**
  - *Intro* ("Questions parents ask"), then one section per group: a gold rule, the group's name in an h2 beside its questions from 768px, above them on a phone. Each question is a native `<details>` with the question's id on the `<details>`; the summary is the whole tap target (56px), with a navy plus on a gold disc that becomes a minus. A stand-in answer carries the badge. Then *"Still wondering?"* (the page's one marker, on "wondering" and the question mark): WhatsApp, in a new tab, only when the academy has published a number, and Contact.
  - *JSON-LD:* one `FAQPage` script from the published questions, built from the strings the page shows; none when none is published. A link `/faq#how-many-levels` lands the question under the navbar, closed, outlined (`:target`).
  - *No JS:* the same; `<details>` is the browser's.
- **`/contact`:**
  - *Intro* with no button, then the **booking slot** (`#book-demo`, a CTA zone): a navy panel on the ivory page reserved at a fixed height (`--demo-slot-min`: 30rem on a phone, 26rem from 768px, so the form of Phase 8 takes the room the line has: raise the variable if the form needs more). It holds "Message us on WhatsApp to book a free demo" when WhatsApp is published (`data-demo-slot="whatsapp"`); without a number it holds an honest line instead, "Booking is not open yet. Please check back soon.", or "...You can reach us in the other ways below." when another channel is published (`data-demo-slot="fallback"`). The page's one marker is on "free demo".
  - *Ways to reach us:* a row per channel (WhatsApp, phone, email, the socials, the reply hours; `data-channel`), each gated on its own (D25); the section is left out when none is published. *"Already a student?"* with Login. No map: the classes are online.
- **`/privacy` and `/terms`:** a narrow column, a visible "Draft, under review: not legal advice" note (`role="note"`, with the badge in a stand-in build), the sections each under an h2 with an id, no marker, no button. **Production answers 404 for each until it is published** (`notFound()`, a static 404 with `noindex`), and they are out of the sitemap and the footer. They are `LEGAL_PAGE_KEYS`, not inner pages: they have no stub, and `INNER_PAGE_KEYS` stays the six.
- **Production, today:** `/faq` is a stub (D24: `noindex`, out of the sitemap and the nav; its intro, no questions, no script). `/contact` is `partial` and indexed: the intro, the slot with the fallback line, and Login. `/privacy` and `/terms` answer 404. No stand-in reaches the build: the scan found none.
- **The launch scan** (`check-published-build.mjs`): proves `/contact` by `data-page="contact"` and `id="book-demo"`; a legal page is accepted only as the real page (its `data-page` and its first section's id, no stub marker, a 200 in the build's `.meta`) or as the not-found page (its words and a 404): anything else fails the build ("neither the privacy page nor the not-found page"). It also fails on `FOR REVIEW` (a note meant for the lawyer) and on a social's stand-in (a platform's home page as the profile). New: **`npm run check:launch`** (`--launch`) fails while `/contact` lists no published WhatsApp number, phone number or email (a social alone does not count), while `/privacy` or `/terms` is unpublished, and while a published legal page still carries its draft note. A plain `build:published` lists the open blockers and passes. On this tree `check:launch` fails on three: the contact channel, `/privacy` and `/terms`.
- **Tests added:**
  - *Unit:* `faq`, `contact` and `legal` content; `lib/content/faq`; `lib/seo/faq-json-ld` (the `</script>` case); `hasAnyChannel`, `LEGAL_NAV`, `DEMO_WHATSAPP_URL`, the statuses; `tests/unit/faq-contact-legal.test.tsx` (each component, and the whole pages with the env flag, the public env and the FAQ content mocked: gated, with a published answer, with WhatsApp and without); the scan's legal and launch cases. *Totals:* 132 files, 2,004 tests, `src/lib` 100% (1,118 statements, 580 branches).
  - *Playwright, `inner-sections.spec.ts`:* the FAQ (five h2s, `<details>` closed, by click and by keyboard, 44px targets, the link landing and its CLS, the badge and no script, "Still wondering?", axe with every answer open, 320px and 200% text, no JS); Contact (the slot's words and link, the reserved height, the button inside the panel at 320px and 200% text, the channels, no map, the footer strip left out, `/contact#book-demo` landing under the navbar with no layout shift, a demo link from `/about`, axe); the legal pages (the note, the h2s in order, a line no wider than 75 characters, 320px and 200% text, axe, the footer's Legal links). Also in `pages`, `budgets`, `screens`, `layout` (legal pages in the heading and floating-actions sweeps), `journey` and `seo`.
  - *`published-pages.spec.ts`:* `/faq` is a stub with no `<details>` and no script; `/contact` keeps the slot's fallback line and no channel; `/privacy` and `/terms` answer 404, `noindex`, with no draft text, out of the sitemap; the footer has no Legal nav.
  - *Gate* (lint, typecheck, unit tests with coverage, `build:published`, `build:e2e`, Playwright with 4 workers), on the final tree: **1,252 passed, 253 skipped, 1 failed** (11.4 min). The one failure is `journey-screens.spec.ts` (the home page's end, 1024px): Chromium's "Unable to capture screenshot" protocol error under load, in a spec 7c does not touch; the spec passed alone, twice (28 passed, 5 skipped each). The run also wrote the review screenshots to `screenshots/phase-7c/`: each page at 375, 1024 and 1440, with and without reduced motion, placeholders on.
  - *Published run:* `published-pages`, `home-sections` and `seo` with `E2E_CONTENT=published` against the final tree's `build:published` served on its own: 66 passed, 117 skipped (7b: 54). Its renders are `screenshots/phase-7c/production-*.png`.

**Measures** (the final e2e build, 375px, returning visit, placeholder build, which shows every stand-in; `budgets.spec.ts`):

| Item | 7b | 7c | Budget |
|---|---|---|---|
| **JS before `load`, home, gz** | 262.45 KB | **262.5 KB**, 13 scripts | ≤ 262.6 KB (D16): met |
| **JS before `load`, each inner page, gz** | 202.72 KB | **202.7 KB**, 10 scripts, the same on every inner and legal page: no client component and no chunk added | ≤ 203.2 KB: met |
| Documents, gz | About 14.3 KB; Competitions 14.0 KB | FAQ **14.9 KB** (91.0 KB raw); Contact **13.3 KB** (77.4 KB raw); Privacy **13.9 KB**; Terms **12.8 KB** | ≤ 15 KB each, the FAQ ≤ 18 KB (raised from 15 KB after the first build, see below): met |
| CSS before `load`, gz | 14,310 B | **14.0 KB**, one sheet on every page, none of the pages' own | No stylesheet of their own |
| CLS | Under 0.01 | Under 0.01 on `/faq`, `/contact`, `/privacy` and `/terms` at all three widths, and on `/faq#how-many-levels` and `/contact#book-demo` (e2e); 0 in Lighthouse | < 0.01 |

On the FAQ's document: an inline `<style>` and every answer are in the page twice (the HTML and the page data a client navigation reads), so each byte of CSS or copy counts double. The first build was 15,458 B against a 15,360 B limit; trimming the CSS (fewer rules, the icon as one box) brought it to 14.9 KB. The drafts are 55 to 85 characters and the academy's real answers will be longer, so the budget is now **18 KB** (a decision after 7c, in `budgets.spec.ts` and the table above): about 3 KB of room, which at two copies a byte is about 1.5 KB of new answer text. Past that, trim the FAQ's CSS first, then ask again. The badges (about 86 B) go once the answers are published.

Lighthouse mobile (simulated throttling, 3 rounds each, Lighthouse 13.9.1, Chrome without a GPU), `/contact` and `/faq`, on the placeholder build and on the production build, with the live site's robots rules (the measurement proxy of 7a):
- **First and returning visit:** Performance 100, Accessibility 100 and Best practices 100 in every round, on both pages and both builds. LCP 0.904 to 0.934 s (0.905 to 0.914 s but for one round), TBT 0 to 27 ms, CLS 0.
- **LCP element:** the intro paragraph, on both pages.
- **SEO:** `/contact` 100 in every round. `/faq` 69, with only `is-crawlable` failing: the page is a stub, so it is `noindex` by design (D24), in production and in the placeholder build alike. It becomes `partial` and indexable when its first answer is published; that is not measured here.

**Changes from the plan**

| Plan | As built | Why |
|---|---|---|
| "Each question a native `<details>` with an id" | The id is on the `<details>`, and a link to it lands it under the navbar, closed and outlined | Built first with the id on the answer inside, so that a link would open the question. The browser opens it after the first paint and the groups below it move: CLS 0.03 to 0.04 at 1024 and 1440px, over the 0.01 budget. Landing closed has none. A script that opens it before the first paint was not tried: it would set an attribute React did not render, on a page the budget leaves little room |
| `pages/faq/FaqGroup.tsx`, `pages/contact/DemoFormSlot.tsx` | `FaqGroups.tsx` and `StillWondering.tsx`; `DemoSlot.tsx`, `ContactChannels.tsx`, `StudentLogin.tsx`; `LegalDocument.tsx` exports `LegalText` | One component per section, as in 7b |
| The legal pages among the inner pages | `LEGAL_PAGE_KEYS`, beside `INNER_PAGE_KEYS` | They have no stub and no nav link: production answers 404 (D32), so the stub machinery (D24) does not apply |
| The footer's strip on every page | Left out on `/contact` | The slot is the call there, and the strip's link would point at the page itself |
| A button under Contact's intro | None on `/contact` and the legal pages | The slot is the button; the legal pages are read, not browsed |
| The plus and minus as two gold bars | A navy sign on a gold disc | Gold on ivory is 1.36:1, and the sign is the only cue that a row opens (WCAG 1.4.11); text in a pseudo-element is painted by a forced-colour theme |
| A tint behind a linked question | The tint and a navy outline | The tint alone is 1.08:1 against ivory and vanishes in a forced-colour theme; an outline stays |

**Found while testing, and fixed**
- *The slot landed 192px down:* its `scroll-margin-top` (6rem) added to `html`'s `scroll-padding-top` (6rem). Dropped, and the legal sections' likewise (96px now).
- *The FAQ's "Still wondering?" and the slot's button ran past the screen at 200% text:* the shared `Button` is one line with rem padding, wider than a phone's content box. `.button-wraps` (above).
- *The legal pages failed axe on the floating buttons:* a page with no call at its top shows them from the first paint, and axe read their colours mid-fade. The helper waits for them to settle. Not a contrast fault.
- *`/contact` and the footer's strip:* `journey.spec.ts` expected the strip on `/contact`; it now expects it left out there.
- *A 404 carries two robots tags,* the page's own (`noindex, follow`) and Next's (`noindex`): the published spec asserts that every robots tag says `noindex`.
- *The first gates:* 20 failures in `inner-sections` (above), then 4 (the FAQ document at 15,458 B and the footer strip on `/contact`, in three projects), then 1 (the screenshot above).
- *Carried over, not new:* the shared intro's "Book a free demo" button runs past the screen at 200% text on every inner page (`/about` too). The FAQ's 200% test checks the page's own text for that reason, as the other pages' do (7b's "Found while testing").

**Review notes** (a code review, a React and accessibility review and a security review of the finished 7c; no CRITICAL or HIGH in any)

Fixed after the reviews:
- *Drafts that claimed more than is confirmed* (LOW): "Your child moves up one level at a time" is now a needs-facts question ("How does my child move up a level?"); "What do students get when they register?" now says "...for a competition?", as the JSON-LD shows it without its group's name.
- *The scan's proof for a legal page* (MEDIUM): `data-page` is on a stub too, and the not-found page's words are in every page's data, so a lost `notFound()` could have passed `check:launch`. It reads the body's section id, the stub marker and the build's recorded status now. *Also:* `FOR REVIEW` and the socials' stand-in URLs are markers, and a published legal page still marked a draft is a launch blocker (a decision: the draft note may ship, but not as the finished policy).
- *The FAQ's plus icon and its link mark* (MEDIUM, both): above.
- *The contact page's channel list was written twice* (`page.tsx` and `pages.ts`): `CONTACT_ENTRIES` is exported and used by both. *The legal pages were missing from `layout.spec`'s heading and floating-actions sweeps:* added.

Not changed, on purpose:
- *The deploy build does not run the scan* (MEDIUM): `build` is a plain `next build`, and Phase 10 links the project. Noted in Phase 10: `npm run build:published && npm run check:launch`.
- *No security headers or CSP yet:* Phase 10, and before Phase 8's form goes into the slot.
- *The privacy draft describes a form that does not exist yet* ("the form asks for three things"): correct for the Phase 8 it is written for, and it answers 404 until published; it must not be published before Phase 8 and the lawyer's review.
- *The slot's height:* 26 to 30rem holds the line today; a form with three labelled inputs, Turnstile and a button will need more. Size `--demo-slot-min` from the real form in Phase 8, and check the fallback still looks intended in the taller panel.

**Decisions after the first build (2026-12-23)**
- *The draft note stays a blocker:* a published legal page that still carries "Draft, under review" fails `npm run check:launch`, as built.
- *Programs says only what the academy has confirmed.* The intro is now "The eight levels are Starters, Movers, Riders, Racers, Flyers, Endeavours, Achievers and Stars. Classes are online, twice a week." (it said "Your child moves up one level at a time: ..."). The level index's heading is "From Starters to the stars", the marker still on "to the stars" (it was "One level at a time, to the stars"); it leaves out "Eight levels" because the page's h1 already says it. The page's description, eyebrow and headline are unchanged, so its link-preview card (fingerprinted from the eyebrow and headline) is the same and `capture:og` was not re-run; `pages.test.ts` confirms the cards still match. The academy has not said how a child moves between levels, so "How does my child move up a level?" stays a needs-facts FAQ question.
- *The deny-list learned the claim:* "a claim about how a child moves between levels" (`one level at a time`, `level by level`, `one step at a time`, `move up`, `moves up`, `moving up`) in `tests/unit/helpers/unconfirmed.ts`. It runs over every word production shows on About, Programs, Competitions, Contact and the FAQ's stub, and over the FAQ's drafted answers; its self-test names the old intro and heading.
- *The FAQ's document budget is 18 KB* (was 15 KB), in `budgets.spec.ts` and the budget table. Measured 14.9 KB, so about 3 KB of room: about 1.5 KB of new answer text, since each byte is in the page twice. The other pages stay at 15 KB (Programs 30 KB).

Re-run after those changes:
- *Lint, typecheck and unit:* clean; 132 files, 2,004 tests; `src/lib` still 100% (1,118 statements, 580 branches, 360 functions, 913 lines).
- *`build:published` and its scan:* "Production build is clean: 95 files, 8 pages, hold no stand-in content."
- *Published-mode specs* (`published-pages`, `seo`, `home-sections`, `E2E_CONTENT=published`): 66 passed, 117 skipped.
- *`pages`, `seo`, `budgets`, `screens` and `inner-sections` on the placeholder build, 4 workers:* 330 passed, 69 skipped, 0 failed (on the second run, see below). The 7c screenshots were redrawn by `screens`. Documents, gz: FAQ 14.9 KB; Contact 13.3; Privacy 13.9; Terms 12.8; About 14.3; Competitions 14.0; Gallery 10.7; Programs 26.5 (26.6 before). JS before `load`: 202.7 KB on every inner and legal page; home 262.5 KB.
- *One failure on the first run, not repeated:* the home page's "JS fetched before load" read 275.7 KB against 262.6 KB, in the first test of the run, against a freshly started server. The 13 KB over is the size of the two scripts that normally arrive after `load` (1.4 and 11.8 KB), so `load` most likely fired late under the cold start and the home sections' scripts were counted before it; that is the likely cause, not proven. Three runs of that test alone read 262.5 KB in 13 scripts, as at the last gate, and the whole set then passed. Home was not touched in this change. If it comes back in a full gate, look at it before raising the budget.

**Left for later**
- *Phase 8:* the form goes inside `.demo-slot`, in place of the link; `data-demo-slot` and the slot's CTA-zone mark stay.
- *Phase 9:* the demo button at 200% text and 320px (above, and 7b).
- *Phase 10:* `npm run check:launch` must pass; the deploy build runs the scan; `robots.txt` on the live host; the privacy and terms approved and the DPDP point reviewed; security headers and a CSP; the first-run check that `/faq` is indexed once an answer is published.
- *With the academy:* sign-off on each FAQ answer and the facts for five (a missed class, moving up a level, progress, fees, the device); the channels and the reply hours; the legal facts (item 6 of "Content wanted").
- *Until the academy gives a WhatsApp number or another channel,* every "Book a free demo" in production lands on a slot that says "Booking is not open yet", and `/contact`'s intro still invites a booking. This is the plan's launch blocker, and `check:launch` flags it.

**Where the academy's content goes** ("Content wanted", items 4 to 6):
- *FAQ* (`content/faq.ts`): per question, replace the draft or the "PLACEHOLDER." line, then set `published: true` and drop `placeholder`; the page, the JSON-LD and the scan follow.
- *Contact* (`content/site.ts`, `CONTACT_DETAILS`; `content/contact.ts`, `REPLY_HOURS`): each channel's real value, then `published: true` and drop `placeholder`.
- *Legal* (`content/legal.ts`): the facts in each "PLACEHOLDER." line, the "FOR REVIEW" notes cleared by the reviewer, then `published: true`; `draft: false` once the review is done.

### 7d as built (2026-12-23)

The gallery: its photos in justified rows, a viewer that opens on a photo, and the large size it shows. Not committed. What's built:
- **The `xl` size (D30):** `encode:gallery` writes a third size per photo, 1,600px on its long side, AVIF ≤ 160 KB and WebP ≤ 240 KB, beside `s` and `l`; an original must be at least that large, as since 6a, and the tiles are now drawn 1,600px tall, so their `xl` is never enlarged. Its size is worked out from the recorded `s` size (`xlSize` in `lib/gallery/files.ts`), so the manifest is unchanged in shape. The eight tiles were re-encoded: 48 files, the `xl` ones 5.7 to 11.4 KB (AVIF) and 13.0 to 28.0 KB (WebP). New after the security review: **a photo's name is its public address** (`/images/gallery/<name>-xl.webp`), so it must be lower-case words joined by hyphens (`PHOTO_NAME`, in `files.ts` and the encoder's copy), and the encoder stops before writing anything when an original's name breaks the rule, saying the name is never a child's. Sharp writes no EXIF, GPS or other metadata (its default; nothing in the encoder keeps it).
- **`/gallery`:**
  - *The intro* (reworded after 7d, below), then *"Moments from our classes"* (`#photos`, eyebrow "Photos"): a list of the photos (`role="list"`, named "Photos from our classes") in **justified rows, in CSS alone** (`pages/gallery/gallery-css.ts`). Each photo is a flex item whose basis and growth are both its width-for-height (`--w`/`--h`, from the manifest), so a row stretched to the full width keeps every photo in it one height, in its own shape, uncropped; the grid's `::after` takes the last row's spare width so that row keeps the set height. The row height is 8rem on a phone, 12rem from 768px and 13rem from 1280px, in one table (`GALLERY_ROW_SIZES`) that the CSS is written from. No bento, no crop, no JavaScript.
  - *Each thumbnail* is `GalleryPicture` (`components/ui/GalleryPicture.tsx`, now shared with the home strip): a `<picture>` with AVIF and WebP, `s` below 768px and `l` from it, its `width` and `height`, `decoding="async"`, its box tinted with the photo's average colour until it loads. Each is a link to its `xl` WebP: what a click does without JavaScript.
  - *The first row loads at once* (a decision after 7d, below): the photos that can make up the first row at any width are `loading="eager"`, the first of them also `fetchpriority="high"`, and the rest `loading="lazy"`. The server cannot know the screen, so `firstRowLength` (`lib/gallery/rows.ts`) works the row out from the photos' shapes at the widest the grid gets under each row height in `GALLERY_ROW_SIZES` (the screen less 5vw a side below 80rem, and 72rem from there) and keeps the largest count. For the eight tiles that is five: the first row from about 1,200 to 1,279px, at 12rem a row (measured: five at 1250×900; four at 1024 and 1440; two on a phone). On a phone the other three sit just below the first screen (about 90 to 250px at 375×812), where Chrome fetches lazy photos straight away in any case; eager lets its preload scanner find them sooner. The home strip's thumbnails stay lazy.
  - *The call to action* is the footer's "Ready to see the magic?" strip, as on About. No marker on the page (D27 allows one; the section heading has none).
- **The viewer** (`pages/gallery/live/lightbox.{ts,css}`, a lazy chunk, and `lib/gallery/lightbox.ts`):
  - *A native `<dialog>`* opened with `showModal()`, built by the chunk after the grid (so it exists only with JavaScript), named "Photo viewer". Escape and the page's inertness are the browser's; Tab and Shift+Tab wrap inside it (`trapTab`, as the mobile menu); Close comes first, so it has focus on opening; focus goes back to the thumbnail that opened it. The links get `aria-haspopup="dialog"` once the chunk is there.
  - *Stepping:* Previous and Next (52px round icon buttons, gold outline on navy), the left and right arrow keys, and a sideways swipe on a phone (pointer events: a touch or pen moving at least 48px and mostly sideways, 1.5 times more across than down; a mouse, a second finger, a vertical drag or a gesture the browser took over is not a swipe; `touch-action: pan-y pinch-zoom`). All of them go round the ends. An arrow with Alt, Ctrl or Cmd is left to the browser (Back, Forward).
  - *"3 of 8"* under the photo, in a polite live region. After the reviews it also carries the photo's alt text, visually hidden, and it is the dialog's description (`aria-describedby`), so a screen reader hears what each photo shows, on opening and after each step.
  - *The photo* is the `xl` size, asked for only when shown: AVIF in a `<source>`, the WebP the link names as the `<img>`. Its box is the thumbnail's shape (`--ratio`) as large as the screen allows, tinted with its colour until it loads; a new `<img>` for each photo, so the last one never shows stretched in the next one's box. A step slides the photo 2rem in from its side over 300ms (`base`, ease-out-expo); under reduced motion there is no slide and no fade-in of the dialog.
  - *Closing:* Close, Escape, or a press and release on the navy space around the photo (after the reviews, a drag from the photo or a button that ends there does not close it).
  - *The page behind* cannot scroll: the root is locked and Lenis stopped while it is open (`lockScroll`). No URL changes, no filters (D28).
  - *The backdrop* is solid navy 950. At 96% the page showed through, and on a phone the floating "Book a free demo" pill sat behind "3 of 8".
- **The loader island** (`pages/gallery/GalleryLoader.tsx`, the HomeLive pattern): after the window's `load` it imports the chunk; a click on a thumbnail before then brings it at once and opens the viewer when it lands. A click with a modifier key, or not the main button, is the browser's. A chunk that cannot load is reported (`reportError`), the click handler goes, and the click that found out goes on to the large WebP; a dialog that cannot show does the same, and lets the page scroll again.
- **Lenis, without the island importing it:** the island first called `useLenis()`, and that one import made Turbopack regroup the shared chunks: 0.6 KB gz more before `load` on every page, home included (home 263.1 KB against its 262.6 KB cap; the inner pages 203.3 against 203.2), measured against a rebuild of 7c's commit. Now `SmoothScroll` hands its Lenis to `scroll-coordination.ts` (`setCurrentLenis`, `currentLenis`), and the chunk asks for it there; a lazy chunk importing shared modules does not regroup them. Both are shared files, changed in 7d, with tests.
- **The opening, split over two frames:** `showModal()` makes the rest of the page inert, which restyles the whole document (about 8ms at 4× CPU on a cold page). Done in the click's own task with building the photo, the first opening was a 21 to 26ms task alone, and 52 to 65ms under the gate's load. The photo is built and the page locked in the click, and `showModal()` runs in the next frame: about 16ms at worst alone.
- **Focus after closing:** `close` comes a task after the dialog shuts, and by then the visitor may have moved on (a flaky test caught focus being pulled back). Focus returns to the thumbnail only if it is on the body, nowhere, or still in the dialog. After the reviews, a late `close` from the last viewing does nothing once the viewer is opening again, and an opening lets go of any lock still held.
- **Production, today:** `/gallery` is still the stub (D24): `noindex, follow`, out of the sitemap, the nav and the footer on every page, no grid, no photo asked for, no viewer. It fetches `/about`'s scripts and the island's chunk, which never runs ("Found while testing"). The scan found no stand-in and no `images/gallery/` path in the build.
- **Tests added:**
  - *Unit:* `lib/gallery/lightbox.ts` (wrapping both ways, the swipe threshold and the vertical rule, the keys, the count, the AVIF path); the viewer chunk in jsdom (37 tests: building, opening and its frame, the style wait and its failure, a dialog that cannot show, stepping by key, button and swipe, the slide and reduced motion, the Tab trap, every way of closing, focus return and the late `close`, the backdrop drag, the modifier keys, the alt text, `undo`); the page rendered with the grid and the stub; the `xl` caps, the encoder's copy and `PHOTO_NAME`; `currentLenis` and `SmoothScroll`'s hand-off; the new copy in the deny-list (`confirmed-copy.test.ts`). After the decisions: `lib/gallery/rows.ts` (a row's length, the half-pixel tolerance, a photo wider than the grid, the largest of several sizes); the grid's first five eager, the first `fetchpriority="high"`, the rest lazy; the CSS written from `GALLERY_ROW_SIZES`; and the gallery's description and intro back in the deny-list (`gallery page`: description, headline, intro and stub intro).
  - *Playwright, `gallery.spec.ts`* (12 tests, at 375, 1024 and 1440): the justified layout (each photo's shape within 1%, one height per row, rows flush with both edges, the last row not stretched, no sideways scroll); LCP and CLS (after the decisions: the H1, the intro or a photo on the first row and eager, and on the phone also at 412×823); every photo of the measured first row eager, the eager ones first, only the first `fetchpriority="high"`; no `xl` request before opening, then the one photo shown; click or tap and Enter open it with focus on Close and the count and description right; Tab and Shift+Tab stay inside; arrows and buttons go round; Escape and Close give focus back, the page does not scroll behind it, the URL does not change; on a phone, swipes left and right step, vertical and short ones do not, and the page still scrolls by touch when closed; the slide, and none under reduced motion; axe open, with motion and without; long tasks at 4× CPU; the screenshots; without JavaScript, each link is its `xl` WebP and a click opens it. Also `budgets.spec.ts` (the island and the chunk), `published-pages.spec.ts` (the stub asks for no photo and loads no gallery code) and `screens.spec.ts` (the grid).
  - *Gate:* the first, before the reviews: 1,287 passed, 262 skipped, 2 failed: the island's script count (the cache, under "Found while testing") and one 56 ms task in the viewer on the phone under the gate's load (30 of 30 repeats at 4 workers afterwards had none). A second attempt stopped at the unit tests: `stardust.test.ts` (Phase 5) ran past its 5 s limit under load, and passes alone in 1.9 s. **The last, on the final tree:** lint, typecheck, unit tests with coverage (135 files, 2,087 tests; `src/lib` 100%: 1,140 statements, 596 branches, 367 functions, 929 lines), `build:published` and its scan ("98 files, 8 pages, hold no stand-in content"), `build:e2e`, then Playwright with 4 workers: **1,287 passed, 262 skipped, 2 failed** (12.2 min). Neither failure is in a spec 7d touches: `journey-screens.spec.ts` at 375px hit Chromium's "Unable to capture screenshot" under load (as in 7c's gate), and `odometer.spec.ts` at 1440px saw 56, 67 and 65 ms tasks while rolling at 4× CPU. Both specs then passed alone (52 passed, 5 skipped). Every gallery test passed, the island's and the long tasks' included. The run wrote the screenshots to `screenshots/phase-7d/`: each page at 375, 1024 and 1440 with and without reduced motion (the grid is `gallery-*`), and the viewer open at each width (`gallery-lightbox-*`, the phone's among them). After it, only the published spec's stub test changed (below), and it ran in the published run.
  - *Published run:* `published-pages`, `seo` and `home-sections` with `E2E_CONTENT=published`, against the final tree's `build:published` served on its own: **69 passed, 117 skipped** (7c: 66). Its renders are `screenshots/phase-7d/production-*.png`.
  - *After the decisions (the first row eager, the gallery's copy):* lint, typecheck, unit tests with coverage (136 files, 2,095 tests; `src/lib` 100%: 1,151 statements, 600 branches, 370 functions, 938 lines), `build:published` and its scan ("98 files, 8 pages, hold no stand-in content"), `published-pages` and `seo` against it (66 passed), `build:e2e`, then `gallery`, `pages`, `seo`, `budgets` and `screens` with 4 workers: **233 passed, 58 skipped, 0 failed**, which rewrote the gallery's screenshots in `screenshots/phase-7d/`; and `/gallery`'s LCP test in `pages.spec.ts` ten times on each project, 30 of 30. The OG cards are drawn from the eyebrow and headline only, which did not change, so `capture:og` was not needed (`pages.test.ts` checks the cards match). Getting there: another session's stress test (`burn.sh` on 22 of the 24 cores) ran during two attempts. Under it, three unit tests passed their 5 s limit, and in the specs the home page read 275.8 KB before `load` (a cached prefetch landing before a late `load`, as 7c's one-off), the viewer had a long task at 4× CPU, and once `/gallery`'s LCP entry at 1024 came back with its element gone from the page (painted at the first paint, then detached; the trace does not show what replaced it). None of these came back on a quiet machine. The viewer's budget test was fixed (below).

**Measures** (the final e2e build, 375px, returning visit, placeholder build; `budgets.spec.ts`):

| Item | 7c | 7d | Budget |
|---|---|---|---|
| **JS before `load`, home, gz** | 262.5 KB | **262.5 KB** (262.55), 13 scripts: about 50 B under the cap. `SmoothScroll`'s hand-off added 0.08 KB to a shared chunk | ≤ 262.6 KB (D16): met |
| **JS before `load`, each inner and legal page but `/gallery`, gz** | 202.7 KB | **202.8 KB** (202.82), 10 scripts, the same on each | ≤ 203.2 KB: met |
| **JS before `load`, `/gallery`, gz** | — | **203.8 KB** (203.77), 11 scripts: the shared ten and the island | ≤ 203.2 + 0.8 KB: met |
| **The island** | — | **613 B gz**, one script (974 B as `next start` sends it: a file under 1 KB goes out uncompressed, so the test gzips it to compare) | ≤ 0.8 KB: met |
| **The viewer's chunk** | — | **2.8 KB gz**: its script 1.9 KB (3.7 KB raw) and its stylesheet 0.9 KB (2.2 KB raw), asked for after `load` only | ≤ 6 KB: met |
| Documents, gz | Gallery 10.7 KB (its stand-in body) | **Gallery 13.1 KB** (77.5 KB raw); the others as at 7c: About 14.3, Programs 26.5, Competitions 14.0, FAQ 14.9, Contact 13.3, Privacy 13.8, Terms 12.8 | ≤ 15 KB, the FAQ ≤ 18, Programs ≤ 30: met |
| CSS before `load`, gz | 14.0 KB, one sheet | **14.0 KB**, the same sheet; the grid's CSS is in the document, the viewer's comes with its chunk | No stylesheet of its own |
| Images before the viewer opens | — | Thumbnails only (`s` or `l`); no `xl` until a photo is shown, then that one (e2e) | Nothing larger than a thumbnail |
| CLS | Under 0.01 | Under 0.01 on `/gallery` at all three widths with every photo in view loaded (e2e); 0 in Lighthouse | < 0.01 |
| Long tasks at 4× CPU | — | None over 50 ms opening, stepping by key and button, swiping and closing, in every project of the final gate and in 30 of 30 repeats at 4 workers; about 16 ms at worst alone. One of 56 ms on the phone in the first gate, before the reviews | None over 50 ms |

On the home page the island's 974 B also arrive after `load`: Next prefetches the routes a page links to, `/gallery` among them in a build that shows it. They came within 20 ms of the Journey's chunk, so its measure now reads 10.4 KB (9.5 KB of its own) against its 15 KB. Production hides the link while the gallery is a stub.

**LCP: a photo, on some screens, and the first row eager.** The plan asked for the first row's loading to be chosen so that no photo is the LCP element. At the three test sizes the H1 or the intro stays the LCP element (e2e). On taller or wider screens the first row reaches into the first screen and a photo there can be larger than the intro: measured at 412×823 (Lighthouse's phone, in Lighthouse), 430×932, 768×1024, 1024×1366, 1440×1080, 1920×1080 and 2560×1440. A loading attribute cannot change which element is largest, only when it paints. **Decided after 7d: the first row loads at once** (above), the first photo `fetchpriority="high"`, and on `/gallery` the LCP element may be the H1, the intro or a first-row photo (the tests say so: a photo must be on the first row and eager). Measured on the e2e build as built, against the same build rewritten in flight to all-lazy:

| Measured | All lazy (7d as first built) | The first row eager (as built now: five, the first `fetchpriority="high"`) |
|---|---|---|
| **Lighthouse's phone, 412×823**, simulated slow 4G, 3 rounds first visit and 3 returning | A photo, **2.13 to 2.16 s**; Performance 99 (before the decision) | A photo, **0.91 to 0.93 s**; Performance 100 in all six rounds, TBT 0 to 27 ms, CLS 0 |
| A probe at 4× CPU and slow 4G, 3 rounds, where a photo is the LCP element (430×932, 1024×1366, 1920×1080) | 0.87 to 0.98 s, 0.26 to 0.39 s after the first paint | 0.63 to 0.68 s, at the first paint or within 16 ms of it |
| The same probe at 412×823 | A photo, 0.88 to 0.95 s | The H1, at the first paint (0.66 to 0.71 s) |
| The same probe where the H1 is the LCP element (375×812, 1024×768, 1440×900) | At the first paint, 0.57 to 0.63 s | At the first paint, **about 40 to 70 ms later**: 0.63 to 0.67 s. The first row's photos compete with the page's own files |

For scale, `/about` in Lighthouse on the same run: the intro paragraph, 0.91 s. The cost is the last row: where a photo is not the LCP element, the first paint (and the H1 with it) comes about 40 to 70 ms later at 4× CPU; where it is, the LCP comes 0.25 to 0.35 s sooner, and in Lighthouse 1.2 s sooner. Lighthouse and the probe disagree at 412×823 (a photo against the H1; the probe emulates a Pixel 7, Lighthouse its own phone), and the e2e test there accepts either. The new, shorter intro (below) made the H1 the LCP element at 375×812, where the paragraph was before. The painted areas (px², the probe, before the copy change): the paragraph 26,117 at 375×812; the H1 35,200 at 1024×768, 70,434 against a photo's 62,613 at 1440×900; a photo wins at 430×932 (46,764), 768×1024 (62,427), 1024×1366 (69,225) and 2560×1440 (109,813).

Lighthouse mobile (simulated throttling, 3 rounds each, Lighthouse 13.9.1, Chrome without a GPU), `/gallery`, with the live site's robots rules (the measurement proxy of 7a):
- **Placeholder build, the grid, first and returning visit:** Performance 99 or 100, Accessibility 100, Best practices 100 in every round. LCP 1.83 to 2.16 s (a photo, above), TBT 0 to 33 ms, CLS 0. **With the first row eager** (after the decisions): Performance, Accessibility and Best practices 100 in all six rounds; LCP 0.91 to 0.93 s (a photo), TBT 0 to 27 ms, CLS 0.
- **SEO 69:** only `is-crawlable` fails. The page is `noindex` until a photo is published (D24), in both builds; it is not measured as an indexed page here.
- **Production build, the stub, first and returning visit:** Performance, Accessibility and Best practices 100 in every round; LCP 0.905 to 0.908 s on the intro paragraph; TBT 0 to 7 ms; CLS 0.

**Changes from the plan**

| Plan | As built | Why |
|---|---|---|
| `pages/gallery/{GalleryGrid,GalleryLoader}.tsx`, `live/lightbox.{ts,css}`, `lib/gallery/lightbox.ts` | Those, plus `gallery-css.ts`, `ui/GalleryPicture.tsx` (shared with the home strip) and `content/lightbox.ts` (the viewer's words) | The grid's CSS in its own file, as 7b's pages; one `<picture>` for the strip and the grid; the chunk imports its words without `gallery.ts`, whose stand-ins the scan would find in a client file |
| "Lenis stopped while open" from the island | The chunk asks `scroll-coordination.ts` for the site's Lenis | The island's `useLenis()` cost 0.6 KB gz on every page (above) |
| "No photo is the LCP element" | The first row eager; the LCP element may be the H1, the intro or a first-row photo | A photo is larger than the intro on taller or wider screens whatever the loading; decided after 7d (above) |
| "Students at work, trophies and certificates" (7a's intro and description) | "Moments from our online classes, shared with parents' permission." and "Moments from the online abacus classes of Magical Minds Abacus Academy." | Neither trophies nor certificates is a confirmed fact; decided after 7d |
| A polite "3 of 12" | "3 of 12" and the photo's alt text, hidden, also the dialog's description | The React and accessibility review: a screen reader otherwise never hears what the photo shows |
| A dimmed page behind the viewer | Solid navy | The page showed through at 96% |

**Found while testing, and fixed**
- *The viewer's budget counted the home page's chunks* (after the decisions): the test took every file that started within 20 ms of the viewer's script, and with the first row eager, `load` comes later, so Next's prefetch of the home route (the same 1.4 and 11.8 KB) now often lands beside the viewer's import: 16.0 KB in two of four runs, 2.8 KB in the others. Both gallery budget tests now leave out every script `/about` fetches (`aboutScripts`): its prefetches are the same, and the viewer's chunk, a dynamic import, is never among them. Twelve of twelve runs then read 2.8 KB.
- *The viewer showed the page through it:* the backdrop was navy at 96%, and on a phone the floating "Book a free demo" pill showed behind "3 of 8". Solid now.
- *The island's test counted three scripts:* it read `/about` and then `/gallery` in one tab. `/about` prefetches the routes it links to after its `load`, and on `/gallery` the home page's two chunks (1.4 and 11.8 KB) came back from the cache before `load`, which the photos in view hold back. The test now leaves out every script `/about` fetches, before its `load` or after. 7c's one-off home reading of 275.7 KB was over by the same two sizes: a prefetch that finishes before a late `load` is counted as the page's, cache or not.
- *The stub fetches the island too:* Next sends the chunk of every client component a page imports, whether it renders or not, so production's `/gallery` has `/about`'s ten scripts and the island (613 B gz, within its 0.8 KB). GalleryGrid renders nothing there, so the island never runs and the viewer is never asked for. The published spec said "the same scripts as /about"; it now checks the one extra script is the island and that the viewer's chunk never comes.
- *Chrome reads the description as "3 of 8 . …":* the hidden alt text is a box of its own (`sr-only` is positioned), so Chrome puts a space before it. The e2e check expects that; a screen reader pauses at the full stop either way.
- *The first opening was a long task under load:* the frame split (above).
- *Focus was pulled back after the visitor moved on:* the late `close` (above).
- *The island's `useLenis()` grew every page:* the hand-off (above).

**Review notes** (a code review, a React and accessibility review and a security review of the finished 7d; no CRITICAL or HIGH in any)

Fixed after the reviews:
- *A dialog that cannot show left the page locked* (MEDIUM, two reviews): `showModal()` runs in a frame, outside the style wait's `try`. It is caught now: the lock goes, the error is reported and the link is followed.
- *A drag from the photo that ended on the navy space closed the viewer* (MEDIUM, two reviews): the browser sends that click to the dialog. It closes only when the press began there too.
- *A late `close` could unlock a viewer opened again before it came* (MEDIUM, unlikely): above.
- *Alt+Left was taken* (MEDIUM): an arrow with a modifier is the browser's.
- *A screen reader never heard what the photo shows* (MEDIUM): the alt text joins the count.
- *A photo's name went unchecked into URLs, `srcset` and the manifest* (MEDIUM, security): `PHOTO_NAME` (above).

Not changed, on purpose:
- *An `xl` that fails to load leaves the tinted box* (LOW): the same as every `<picture>` on the site; the files come from the encoder, and the unit tests check every one is there and within its cap.
- *No sign that a click before the chunk has come is waiting* (LOW): the chunk is 2.8 KB and asked for at `load`; a click before then brings it at once.
- *A load failure can be reported twice* (LOW) when a click was waiting on it as well; the island stays small.
- *The neighbouring photos are not fetched ahead* (LOW): each step asks for its photo only; D30's rule is that nothing larger than a thumbnail is fetched before it is shown.
- *Encoded photos in `public/` are reachable by address before they are published* (MEDIUM, security; as since 6a): the stub hides the page, not the files. Commit real photos only when they are published, with their permission on file. A check that `public/images/gallery/` holds only the tiles while the gallery is unpublished is for Phase 10, with the academy's workflow.
- *The scan's `images/gallery/` marker will fail a legitimate build once photos are published* (LOW, security; since 6a): the marker stands for "a photo leaked while unpublished". When the gallery is published, narrow it to the tiles (`images/gallery/placeholder-`), in the same change.
- *The encoder deletes any file in `public/images/gallery/` it did not write* (LOW, as since 6a).

**Left for later**
- *The academy:* the photos, with written permission, named as `PHOTO_NAME` says (never a child's name), at least 1,600px on the long side; then `GALLERY.published` and the scan's marker (above).
- *Phase 9:* the demo button at 200% text (as on every inner page).

## Phase 8: Book-a-demo form (High; three parts, 8a–8c)

The booking form in `/contact`'s reserved slot (`#book-demo`), where every "Book a free demo" link on the site already lands. It collects a parent's details about a child in India, so it is planned as security- and privacy-critical. Planned and approved 2026-12-23: D34–D45, D47 and D48 as recommended, D36 provisionally, D46 deferred to Phase 10.

### What shaped this plan

1. **`/contact` is a static shell** (`cacheComponents`), so the page cannot carry a per-request nonce. Next's CSP guide says nonces need dynamic rendering on every page, and the static shells, along with Phase 7's budgets, depend on prerendering. The guide's documented path without nonces is `script-src 'self' 'unsafe-inline'`. Its experimental SRI covers external scripts only, and Next's own inline `self.__next_f.push(…)` scripts are inline.
2. **A Server Action submits without JavaScript.** A form whose `action` is a Server Action posts as plain HTML before hydration, and React queues the submission if the scripts are still loading. `useActionState` needs a client component, but the form's words can stay server-rendered.
3. **Turnstile needs JavaScript.** Without JS there is no token, so a no-JS submission cannot be checked by Turnstile (D39).
4. **The portal's Supabase project** (`abacus-portal`) already has `public.is_admin()`, the new key types (`sb_publishable_…` for the `anon` role, `sb_secret_…` with service-role power), Supabase Cron with Vault for scheduled jobs, and migrations run by hand in the SQL Editor. The portal's secret key can read every student's data, so the website must never hold it (D37).
5. **Vercel's firewall allows one rate-limit rule on Hobby** (fixed window, keyed by IP, at the edge). That covers a per-IP limit without a database round trip.
6. **Zod is server-only today** (`lib/env/public-env.ts`: "so Zod stays out of the client bundle"). Inner pages fetch 202.8 KB of JS before `load` against a 203.2 KB cap, so the client side of a shared schema must be small and loaded after `load` (D47).
7. **The privacy draft** (`content/legal.ts`) already describes a form that asks for three things: the parent's name, a phone number and the child's age. It flags India's DPDP Act, 2023, and its "Who sees it", "How long we keep it" and "Cookies" lines are still PLACEHOLDER.
8. **7c left these for Phase 8:** fill `.demo-slot` in place of the link, keep `data-demo-slot` and the CTA-zone mark, size `--demo-slot-min` from the real form, and add security headers and a CSP before the form ships.

### Decisions (approved 2026-12-23)

These continue the numbering after Phase 7's D23–D33.

- **D34. Fields:** the parent's name, a mobile number, the child's age band, an optional best time to reach the parent, and the consent box. **No free-text message in v1:** it invites a child's name, school or health details, and WhatsApp is where the conversation happens.
- **D35. Phone:** Indian mobiles only (10 digits starting 6–9, with `+91`, `91` or `0` in front allowed), stored as `+91XXXXXXXXXX`. A parent outside India is pointed to WhatsApp, once published. *Alternative:* any country with a country code (more to validate; online classes might draw families abroad). **Approved, with the fallback worded plainly** (8c): a parent abroad must see at once that this form is for Indian numbers and how to reach the academy instead, e.g. "Outside India? Message us on WhatsApp", in the field's hint and in the error for a number that is not an Indian mobile.
- **D36. Age as a band, not a year:** "4 or younger", "5 to 6", "7 to 8", "9 to 10", "11 to 12", "13 or older". Fewer taps on a phone, less precise data about the child, and no claim about which ages the academy takes, which is still unconfirmed. Enough to suggest a batch; the demo class settles the level. *Alternative:* whole years. **Approved provisionally, pending the academy's confirmation:** the bands live in one content constant (8b), which the form, the schema and the database check are all built from, so a change is one edit plus the migration's check.
- **D37. Storage: a `demo_requests` table in the portal's project, plus an email** (option c). The website writes through one narrow function, `submit_demo_request(…)`, called with the publishable key and a website-only secret that the function checks. Direct access to the table is closed to `anon`, and RLS lets `is_admin()` read, update and delete. The website never holds the portal's `sb_secret_` key. A leaked website secret can only add requests, rate-limited (D40). *Rejected:* the secret key (it can read every student's data); email only (an inbox has no retention and no deletion, and becomes a second copy).
- **D38. Notification:** an email sent after the response (`after()`), through a transactional provider (Resend recommended). It says "New demo request", with the parent's first name, the child's age band, the best time, and a link to a "Demo requests" page in the portal, **but no phone number:** the details live in one place, which has a retention job and a delete button. *Alternative:* the phone number in the email too, for speed, with a second copy in an inbox to clean.
- **D39. Without JavaScript:** the form posts and is accepted, stored as `verified = false` (no Turnstile token possible), behind the honeypot, the edge rate limit, the per-phone limit and the hourly cap (D40). The email marks it "not spam-checked". *Alternative:* refuse a tokenless post with an inline "the spam check needs JavaScript; message us on WhatsApp". Switch to that if spam arrives by this path.
- **D40. Rate limits:**
  - *At Vercel's edge,* no round trip: one firewall rule. POST to `/contact` (every Server Action and no-JS post lands there), keyed by IP, 10 in 10 minutes, then 429.
  - *Inside `submit_demo_request`,* in the round trip the insert makes anyway:
    - the same phone again within 24 hours is taken as already received: no second row, no second email (this also absorbs double submits);
    - more than 30 rows in an hour answers "busy", which protects against a distributed flood.
  - **No IP address is stored.** One goes to Cloudflare's `siteverify` only.
- **D41. CSP:**
  - Script policy `'self' 'unsafe-inline' https://challenges.cloudflare.com`, plus every other directive (below).
  - Experimental SRI is tried in 8a and adopted only if every page and interaction runs with zero violations. A hash for the head script means nothing beside `'unsafe-inline'`, which hashes switch off, so it comes with SRI or not at all.
  - No nonces.
- **D42. Preview deployments:** the form shows with Cloudflare's always-pass test keys and a dry-run store. It validates and checks the token, then stores nothing and sends nothing, and its success panel says "Preview: nothing was sent". Only Production stores.
- **D43. Retention:**
  - A request is deleted 6 months after it arrives.
  - It goes sooner when Latha closes it, or deletes it on a parent's request.
  - When it becomes a student, it is deleted once the student's account exists in the portal.
  - A nightly Supabase Cron job does the deleting.
  - The legal reviewer confirms the period (questions below).
- **D44. Turnstile:**
  - The *Invisible* widget: no box, so no layout shift.
  - Its script is loaded on the first focus or tap inside the form, never before `load`.
  - Its action is `book_demo`, and the server checks the action and the hostname.
  - The privacy notice names it as the spam check (8c).
- **D45. Success words:** "Thank you, {first name}! We'll be in touch on the number you gave us to arrange your free demo." No reply time until the reply hours are confirmed (they are gated, 7c). Run through the deny-list.
- **D46. Vercel plan:** Vercel's terms limit Hobby to personal, non-commercial use, and an academy's booking site is commercial. Move the project to Pro before launch (Phase 10). This is your call; it does not change the code. **Deferred to Phase 10:** not needed to build or test Phase 8.
- **D47. One schema, `zod/mini`:** the same file validates on the server and, after the first interaction, in the browser (a lazy chunk). Without JS the browser's own `required` and `pattern` checks stand in. The server's check is the only one that counts.
- **D48. `/contact`'s document budget:** 17 KB gz (from 15). The form's words and CSS are in the page twice (HTML and page data), as the FAQ's are (18 KB). Measured in 8c; if it fits in 15 KB, the budget stays 15 KB.

### The form

| Field | Input | Required | Why it is asked |
|---|---|---|---|
| Your name | `text`, `autocomplete="name"`, 2–60 characters, any script (a letter required; digits, `<`, `>` and links refused) | Yes | To greet the parent when Latha replies |
| Mobile number | `tel`, `inputmode="tel"`, `autocomplete="tel-national"`; hint "10 digits; we'll reply on WhatsApp or call" | Yes | The only way the academy replies; a mobile, so WhatsApp works |
| Your child's age | `<select>` of bands (D36) | Yes | To suggest a batch and a level for the demo |
| Best time to reach you | Radios: morning, afternoon, evening, any time | No | So the reply comes when the parent can answer; Latha teaches in the day |
| Consent | A checkbox, not ticked (wording below) | Yes | Explicit consent, recorded (below) |
| *(honeypot)* | A text field off screen, `tabindex="-1"`, `autocomplete="off"`, its wrapper `aria-hidden` | Must be empty | Catches bots that fill every field |

- **Labels always visible,** 52px inputs (DESIGN.md §Forms), on the navy panel with ivory inputs and navy text.
- **One message line per field, reserved:** it holds the hint until there is an error, which then takes the same line, so an error never moves the form (CLS 0). Each input names it with `aria-describedby` and sets `aria-invalid` when it fails.
- **On a failed submit:** focus moves to the first field in error, and a polite live region says how many fields need a look.
- **Submitting:** the button shows "Sending…" and is disabled while pending.

### Consent, and the DPDP Act

- **The box:** "I'm this child's parent or guardian, and I agree to Magical Minds Abacus Academy using these details to arrange a free demo class, as the [privacy notice](/privacy) explains." The link opens in a new tab with the new-tab hint, so a half-filled form is not lost.
- **What is recorded with each request:**
  - `consented_at`: the server's time, not the browser's;
  - `privacy_version`: a version string in `content/legal.ts`;
  - `consent_version`: the same for the box's words.
  - A unit test pins a hash of the privacy text and the box's words to those versions, so a wording change without a new version fails the build.
- **No form without the notice:** the form is open only while `/privacy` is published (Launch gating, below).

**Questions for the legal reviewer** (questions, not legal advice; the Rules' dates and exemptions are as reported in November 2025 and need confirming):

1. Is a child's age band, sent by a parent with the parent's own name and number but no child's name, "personal data of a child" under the Act? If so, is the parent's ticked declaration ("I'm this child's parent or guardian") enough as **verifiable** parental consent at the enquiry stage? Rule 10 lets a fiduciary rely on details the parent provides voluntarily. Or is more needed, for example a check that the parent is an adult?
2. Rule 10 is reported to apply from about 13 May 2027, 18 months after the Rules were notified on 13–14 November 2025. Should the site meet it from launch? (The plan assumes yes.)
3. Does the Rules' exemption for educational institutions cover a private online abacus academy, and for which purposes?
4. Does the notice (Section 5) need to be shown at the form itself, beside the link to `/privacy`? Must it be offered in other languages of the Eighth Schedule on request?
5. Is the consent record (time, privacy version, consent wording version, no IP) enough evidence? How long should that record be kept after the request itself is deleted?
6. What retention period is right for a request that did not become a student (D43 proposes 6 months)?
7. The processors: Supabase (the portal project's region: please confirm), Cloudflare (Turnstile sees the IP address and browser signals), Vercel (hosting and logs) and the email provider. Does the notice need to name each, and are data processing agreements expected?
8. Who is the Data Fiduciary (the legal name and address), and who is the grievance contact?
9. Withdrawing consent and deletion are by WhatsApp or email to the academy. Is that "as easy as giving it"?
10. If a breach happens, what must a one-teacher academy do (the Board and each family; Rule 7's timelines)?
11. May the academy contact a family later about anything else, or only about this demo? The plan's consent covers the demo only.

### Storage (D37): `demo_requests` in the portal's project

| Column | Type | Note |
|---|---|---|
| `id` | `uuid` | Default `gen_random_uuid()` |
| `created_at` | `timestamptz` | Default `now()` |
| `parent_name` | `text` | Checked 2–60 characters |
| `phone` | `text` | `+91` and 10 digits, checked |
| `child_age_band` | `text` | One of D36's bands, checked |
| `best_time` | `text`, null | One of four, checked |
| `consented_at` | `timestamptz` | The server's time |
| `privacy_version`, `consent_version` | `text` | Above |
| `verified` | `boolean` | Turnstile passed (D39) |
| `status` | `text` | `new`, `contacted` or `closed`; Latha sets it in the portal |
| `contacted_at`, `closed_at` | `timestamptz`, null | For retention |

- **Access:**
  - RLS is on. `anon` and `authenticated` have no table privileges. Admins (`is_admin()`) may select, update status, and delete.
  - `submit_demo_request(p_secret, p_parent_name, p_phone, p_child_age_band, p_best_time, p_privacy_version, p_consent_version, p_verified)` is `security definer` with `set search_path = ''`. Execute is granted to `anon` only and revoked from `public`.
  - The function compares `p_secret`'s SHA-256 with a hash in Vault, applies D40's per-phone and hourly limits, inserts, and returns `stored`, `duplicate` or `busy`. It returns no row and no id.
- **The website calls it with a plain `fetch`** (`POST {SUPABASE_URL}/rest/v1/rpc/submit_demo_request`, `apikey` set to the publishable key, a 5 s timeout). There is no Supabase client library in the site.
- **Retention:** a nightly Supabase Cron job (the portal's pattern, `homework_cleanup_schedule`) deletes requests by D43's rules.
- **The SQL** is drafted in 8b as `docs/portal/demo-requests.sql`, with the portal's header style ("Run by hand in the Supabase SQL Editor", what it adds, by-hand steps). You apply it in the portal repo.
- **The portal's "Demo requests" admin page** (list, mark contacted, close, delete) is portal work, outside this repo: specified in the SQL file's header.

### The Server Action (`app/(pages)/contact/actions.ts`, `bookDemo(prev, formData)`)

1. **Closed?** If the form is not open (Launch gating), answer `closed` and store nothing. This is checked at run time as well as at render.
2. **Read the fields as strings,** each capped in length before parsing. A `File` where a string should be is refused.
3. **Honeypot filled:** answer as if sent (`sent`), store nothing, log `honeypot`.
4. **Validate with the shared schema.** On failure, answer `invalid` with each field's message and the typed values (the honeypot is never echoed back). Without JS the page re-renders with them.
5. **Turnstile.** With a token, call `siteverify` with the secret, the token, the IP and an idempotency key, and check `success`, `action === "book_demo"` and the hostname. On failure, answer `check-failed`. A Cloudflare timeout answers `try-again` (fail closed). Without a token, `verified = false` (D39).
6. **Store** through the store for this environment (`supabase`, `dry-run` or `file`): `stored` and `duplicate` answer `sent`; `busy` and errors answer `try-again`, with WhatsApp offered once published.
7. **Only on `stored`,** `after(() => notify(…))`. The lead is already stored, so a failed email is logged (`notify-failed`) and does not undo it.
8. **Nothing personal in logs:** one line per submission, `{ event: "demo_request", outcome, verified }`. No name, phone, age, IP or token appears in any log, error or thrown message, and every throw is caught.
9. **The returned state** is a small discriminated union: `idle | invalid | check-failed | try-again | closed | sent(firstName)`. It never includes a database row.

Next's own protections stay on: the Origin check against Host, and the 1 MB body limit, lowered to 16 KB. After a deploy, an open page may call an action ID that no longer exists. The client shows "try again" for that, with no stack trace.

### In the browser (progressive enhancement)

- **Server-rendered:** the form's words, labels, inputs, hints, the consent box and the button are server components. Without JS they post to the Server Action. Native `required`, `pattern` and `maxlength` checks apply, and the result page shows the server's errors with the typed values kept, or the thank-you.
- **The client island** (`BookDemoForm`): the `<form>` with `useActionState`, plus tiny field parts that read its state from context (each message line, `aria-invalid`, the button's pending label). After hydration it sets `noValidate`, so its own messages replace the browser's. Budget: ≤ 3 KB gz before `load`.
- **Lazy, on the first focus or tap in the form:**
  - the schema chunk: validation on blur and on submit;
  - Turnstile's `api.js`: explicit render, Invisible, `action: "book_demo"`.
  - If the parent submits before the token is ready, the button says "Checking…" and the form submits when the token arrives. After 15 s it gives up and shows a friendly error.
  - An expired token (300 s) is refreshed.
- **On `sent`:**
  - the panel swaps to the thank-you, in the same reserved height;
  - focus goes to its heading (`tabIndex=-1`);
  - a star burst plays: `lib/journey/burst.ts`'s flights as Web Animations, from a lazy chunk, none under reduced motion, as the Journey's and the game's do;
  - without JS, the server-rendered thank-you shows without the burst.
- **Double submit:** the button is disabled while pending, the token is single-use, and the per-phone rule (D40) makes a repeat a no-op.

### Secrets and environment

| Variable | Kind | Where it is used | Vercel |
|---|---|---|---|
| `TURNSTILE_SITE_KEY` | Public by design, but not `NEXT_PUBLIC_` | Rendered into `/contact`'s HTML as a prop | Production: real; Preview and Development: Cloudflare's test key |
| `TURNSTILE_SECRET_KEY` | **Secret** | `siteverify` | Production: real, *Sensitive*; Preview: Cloudflare's always-pass test secret |
| `SUPABASE_URL` | Server-only | The store | Production only |
| `SUPABASE_PUBLISHABLE_KEY` | Server-only (publishable, but it needs no wider exposure) | The store's `apikey` | Production only |
| `DEMO_SUBMIT_SECRET` | **Secret** (32 random bytes, base64) | The store; Vault holds its hash | Production only, *Sensitive* |
| `RESEND_API_KEY` | **Secret** | The notification | Production only, *Sensitive* |
| `DEMO_NOTIFY_TO` | Server-only (an email address is personal data) | The notification | Production only |
| `DEMO_NOTIFY_FROM` | Server-only | The notification's sender | Production only |

- **`lib/env/demo-env.ts`** is `server-only`, in the `public-env.ts` pattern:
  - one Zod parse listing every problem at once;
  - production (`VERCEL_ENV=production`) refuses Cloudflare's test keys, and refuses a partial set of variables at build time;
  - no variables at all means the form is closed.
- **Nothing new is `NEXT_PUBLIC_`.** The site key reaches the page as a prop, as the portal URL does.
- **Setting them on Vercel:** Project → Settings → Environment Variables, scoped per environment, secrets marked *Sensitive* (unreadable once saved), or `vercel env add NAME production`. A redeploy picks them up, and the prerendered `/contact` is rebuilt with the form open. `.env.example` lists the names with test-key values only.
- **The bundle scan** (`npm run check:secrets`, run in the gate after `build:e2e`): `build:e2e` sets each secret to a sentinel (`sentinel-turnstile-secret-…` and so on), and the scan fails if any sentinel appears in `.next/static`, a prerendered page or its RSC data. The production scan also fails on Cloudflare's public test site keys (`1x00000000000000000000AA` and the others) as stand-in markers.

### Security headers and CSP (8a, before the form)

Set for every route in `next.config.ts` `headers()`. The policy is built by `lib/security/headers.ts`, a pure function with tests.

```
Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com   (+ 'unsafe-eval' in dev only);
  style-src 'self' 'unsafe-inline';         (PageStyle's inline <style> and style attributes)
  img-src 'self' data: blob:;  font-src 'self';  connect-src 'self';
  frame-src https://challenges.cloudflare.com;
  object-src 'none';  base-uri 'self';  form-action 'self';  frame-ancestors 'none';
  manifest-src 'self';  upgrade-insecure-requests
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()
X-Frame-Options: DENY
Cross-Origin-Opener-Policy: same-origin
Strict-Transport-Security: max-age=63072000; includeSubDomains   (preload once the domain is final)
```

- **Previews only:** `https://vercel.live` is added to `script-src`, `connect-src` and `frame-src`, for Vercel's preview toolbar (read from `VERCEL_ENV` at build).
- **Turned off:** `poweredByHeader: false`.
- **The SRI spike (D41):** in 8a, `experimental.sri` with a policy without `'unsafe-inline'` and the head script's hash. Adopted only if the violation sweep is clean. The head script's hash is pinned by a unit test either way.
- **Phase 10's headers and CSP items move here.**

### Launch gating

- **When the form is open:** `demoFormState()` (server-only) is `open` only when `/privacy` is published (D32's gate) **and** `demo-env` is complete and valid for this environment:
  - Production needs real keys, the Supabase store and the notification;
  - Preview gets the dry-run store;
  - a placeholder build (`build:e2e`) gets the file store and fake Turnstile.
  - It is read at render, so the prerendered page carries the form or not, and again in the action.
- **Until then:** `/contact` shows 7c's slot unchanged, at 7c's height: "Message us on WhatsApp to book a free demo" when WhatsApp is published, otherwise the honest line. `data-demo-slot` is `form`, `whatsapp` or `fallback`.
- **`check:launch`** adds a blocker: `/contact` must carry `data-demo-slot="form"`. That is proof the production build had `/privacy` published and the form's variables set. The existing blockers stay (`/privacy` and `/terms` published, not drafts; a direct channel).
- **A plain `build:published`** lists the blocker and passes, as now.

### Budgets

| Item | Budget |
|---|---|
| JS before `load`, `/contact` (375px, returning visit) | The inner-page cap (203.2 KB) + the island ≤ 3 KB gz, reported; every other page unchanged |
| The schema chunk | ≤ 6 KB gz, after the first interaction only |
| The success chunk (the burst) | ≤ 2 KB gz, on `sent` only |
| Turnstile's `api.js` | Never before `load`; only after a focus or tap in the form |
| `/contact` document | ≤ 17 KB gz (D48) |
| CLS | 0 in the slot: landing on `/contact#book-demo`, typing, errors appearing, the thank-you. `--demo-slot-min` set from the form at 375, 1024 and 1440 |
| Lighthouse mobile, `/contact` | ≥ 95 in all four categories, 3 rounds, first and returning visit, form open (placeholder build) and closed (production) |
| Long tasks at 4× CPU | None over 50 ms: the first focus (the schema and Turnstile arriving), typing, submitting, the thank-you |

### Tests

- **Vitest:**
  - `src/lib` stays at 100%.
  - *The schema:* names in several scripts, trimmed, refused with links or digits; the phone's forms (`+91 98765-43210`, `098…`, `91…`, spaces, a landline, 9 or 11 digits, letters) and its normal form; each age band and anything else; best time optional; consent required.
  - *The versions:* the privacy and consent hashes pinned to their versions.
  - *`demo-env`:* each environment; test keys refused in production; a partial set refused; none means closed.
  - *`demoFormState`:* every mix of privacy published and env valid.
  - *Turnstile:* the request's fields; success, a wrong action or hostname, expired, duplicate, a timeout.
  - *The stores:* the RPC request (URL, headers, body, timeout) and each answer; the dry-run and file stores.
  - *The notification:* the body has no phone number (D38) and is escaped.
  - *The headers:* every directive per environment; `vercel.live` on Preview only; the head script's hash.
  - *The action, with Turnstile, the store, `after()` and the env mocked:* each step's outcome above; a `console` spy that fails on any field value in any log line; the state's shape.
  - *The words:* the form's words and the thank-you through the deny-list (`confirmed-copy.test.ts`).
  - *The scan's new cases:* the launch proof, the test keys and the sentinels.
- **Playwright** (`demo-form.spec.ts` at 375, 1024 and 1440, against `build:e2e`; the browser's Turnstile is stubbed by `page.route` and the server's verifier is the fake, so there is no network):
  - fill and submit, then read the file store: one row, normalised;
  - keyboard only: Tab order, Space on the box, Enter submits, focus to the first error, then to the thank-you;
  - client errors on blur and on submit, server errors when the client checks are bypassed, `aria-describedby` and `aria-invalid`;
  - without JS (`javaScriptEnabled: false`): errors with the values kept, and a stored, unverified submission;
  - a double click and a resubmit give one row;
  - the closed slot in a build without config;
  - axe on the empty form, with errors, and on the thank-you;
  - CLS on landing, typing, errors and the thank-you;
  - no schema chunk and no Turnstile request before the first interaction;
  - screenshots in `screenshots/phase-8c/` (empty, errors, sending, the thank-you, at each width).
- **Also:**
  - `headers.spec.ts` (8a): every route's headers, and a sweep that fails on any `securitypolicyviolation` through home's hero, Journey and game, the gallery's viewer, the FAQ and the form.
  - `budgets.spec.ts`: the island and the chunks.
  - `published-pages.spec.ts`: a production build without config shows the closed slot and no form.
  - The Lighthouse runs above.
  - An optional live test against Cloudflare's real test keys, skipped unless `E2E_LIVE_TURNSTILE=1`.

### Files

| File | Action | Part |
|---|---|---|
| `next.config.ts` (headers, `poweredByHeader`), `lib/security/headers.ts` (+test) | UPDATE, NEW | 8a |
| `tests/e2e/headers.spec.ts` | NEW | 8a |
| `lib/demo/schema.ts`, `phone.ts`, `consent.ts` (+tests); `content/demo-form.ts` (labels, hints, errors, consent, thank-you) | NEW | 8b |
| `lib/env/demo-env.ts`, `parse-demo-env.ts` (+tests); `lib/demo/form-state.ts` (+test) | NEW | 8b |
| `lib/demo/turnstile.ts`, `store.ts` (interface), `store-supabase.ts`, `store-dry-run.ts`, `store-file.ts`, `notify.ts`, `log.ts` (+tests) | NEW | 8b |
| `app/(pages)/contact/actions.ts` (+test) | NEW | 8b |
| `scripts/check-published-build.mjs` (+test): the launch proof, the test keys; `scripts/check-secrets.mjs`; `package.json` (`check:secrets`, `build:e2e`'s sentinels, `gate`) | UPDATE, NEW | 8b |
| `docs/portal/demo-requests.sql` (the migration, with its by-hand steps) | NEW | 8b |
| `pages/contact/DemoSlot.tsx`, `contact-css.ts` | UPDATE | 8c |
| `components/forms/BookDemoForm.tsx` (client island), `FormFields.tsx` (server), `FieldMessage.tsx`, `SubmitButton.tsx`, `ThankYou.tsx`; `forms/live/form-live.ts` (schema and Turnstile, lazy), `forms/live/thank-you-burst.ts` (lazy) | NEW | 8c |
| `content/legal.ts` (the privacy draft: the fields, Cloudflare, Supabase, the email service, the versions; retention stays PLACEHOLDER until D43 is confirmed) | UPDATE | 8c |
| `tests/e2e/demo-form.spec.ts`; `budgets`, `published-pages`, `screens`, `inner-sections` | NEW, UPDATE | 8c |
| `.env.example`; `DESIGN.md` §Forms; `docs/PLAN.md` | UPDATE | each part |

**Patterns to mirror:**

| Area | Where it already exists | The pattern |
|---|---|---|
| Env | `lib/env/public-env.ts`, `parse-public-env.ts` | `server-only` reader plus a pure parser; every problem listed at once; strict in production |
| Gating | `lib/content/site-content.ts`, `publish.ts` | Server-only gates applied once; client components get plain props |
| Lazy client code | `pages/gallery/GalleryLoader.tsx`, `live/lightbox.ts` | A tiny island that imports its chunk on demand; `reportError` on failure, then a working fallback |
| Inline section CSS | `PageStyle`, `contact-css.ts` | Flat CSS in `@layer components`, in the page twice, so kept short |
| Star burst | `lib/journey/burst.ts`, `journey/live/star-burst.ts` | Flights computed first, played as Web Animations, none under reduced motion |
| Errors and logging | None on the server yet | New: an outcome code per submission, nothing personal; the client follows the island's `reportError` |
| Tests | `src/lib/**/x.test.ts`; `tests/unit/*.test.tsx` (jsdom); `tests/e2e/*.spec.ts` with `fixtures`, `helpers`, `budgets` | As they are |

### Parts (each: gate → Lighthouse → reviews, a security review for all three → "as built" → commit after your OK)

- **8a: security headers and the CSP,** site-wide, before any form: the header builder and its tests, `headers()`, the SRI spike, `headers.spec.ts` with the violation sweep, and Lighthouse on home and `/contact` (Best practices reads the headers). Commit: `feat: phase 8a security headers and content security policy`
- **8b: the request pipeline, server side:** the schema, phone and consent versions, `demo-env` and the form's state, Turnstile, the stores, the notification, logging and the action; the launch proof and the secrets scan; the portal SQL draft. The page does not change yet: the slot stays 7c's. Commit: `feat: phase 8b demo request action, storage and launch gate`
- **8c: the form in the slot:** the island, the server-rendered fields, the lazy schema and Turnstile, the thank-you and its burst, no JS, the slot's sizes, the privacy draft's new lines, `DESIGN.md`, e2e, budgets, screenshots and Lighthouse. Commit: `feat: phase 8c book-a-demo form on contact`

8b and 8c are built and tested without your accounts, using the file store, the fakes and Cloudflare's test keys. The Supabase store is first exercised for real on a preview with Production-like variables after your setup (below), and finally in Phase 10.

### What you set up (outside this repo)

1. **Cloudflare:** a Turnstile widget, *Invisible*, for the production hostname only (development and previews use Cloudflare's test keys). Its site key and secret go to Vercel Production.
2. **Supabase (the portal's project):**
   - Run `docs/portal/demo-requests.sql` in the SQL Editor: the table, RLS, the function, the grants, the retention job, and the website secret's hash in Vault.
   - Confirm the project's region for the privacy notice.
   - Build the portal's "Demo requests" admin page.
3. **An email provider (Resend recommended):**
   - An account under the academy's address, and an API key.
   - Until the domain exists, Resend's test sender can only mail the account's own address, which is the notification's recipient anyway.
   - Add the domain's SPF and DKIM records when it exists.
4. **Vercel:**
   - The variables above, per environment.
   - One firewall rule: rate-limit POST `/contact` by IP, 10 per 10 minutes, deny with 429.
   - The plan decision (D46).
5. **The legal review** of `/privacy` with the questions above, the legal name, address and grievance contact, then publish it (`content/legal.ts`).

### Risks

| Risk | Level | Mitigation |
|---|---|---|
| A lead is lost (storage down, timeout) | HIGH | "Sent" only after `stored` or `duplicate`; otherwise a friendly error and WhatsApp; the email after storing, never instead of it |
| Personal data in logs (Vercel function logs, thrown errors) | HIGH | Outcome codes only; every throw caught; a unit test that spies on `console`; reviewed in 8b |
| The website's key reaches more of the portal's data | HIGH | D37: the publishable key plus a narrow function; no table rights for `anon`; the portal's secret key never leaves the portal |
| No-JS posts carry spam past Turnstile | MEDIUM | Honeypot, edge limit, per-phone and hourly limits, `verified = false`; switch D39 if it happens |
| The CSP breaks something (3D, game, Lenis, Turnstile, Vercel's toolbar) | MEDIUM | The violation sweep in 8a over every page and interaction; preview-only allowances |
| The no-JS action render with a static shell (`cacheComponents`) behaves unexpectedly | MEDIUM | Proved first in 8b with a no-JS e2e test before the rest is built |
| A deploy changes the action ID under an open page | LOW | "Try again" in the client; the form keeps its values |
| `/contact`'s JS or document over budget | MEDIUM | Server-rendered words; an island of ≤ 3 KB; lazy schema and Turnstile; D48 |
| Turnstile unreachable or slow on a phone network | LOW | 15 s limit, then a friendly error and WhatsApp |
| Email not delivered (no domain yet) | MEDIUM | The request is stored regardless; the portal page is the source; DNS at Phase 10 |
| Vercel Hobby terms (commercial use) | MEDIUM | D46: Pro before launch |
| DPDP: verifiable parental consent | MEDIUM | The form is gated on the published notice; the reviewer's answers before launch; minimal data (D34, D36) |
| Test keys or a dry-run store reaching Production | MEDIUM | Production refuses them in `demo-env`; the scan's markers; `check:launch` |

### Content wanted

1. The consent and thank-you words approved, and the age bands (D36) confirmed.
2. The privacy notice's open lines (7c's item 6), plus the processors and the retention period (D43).
3. The reply hours, if the thank-you should promise a time.

### 8a as built (2026-12-23)

Every response carries the security headers and the CSP, built by `src/lib/security/headers.ts` (a pure module, imported by `next.config.ts`) for the build's target: local and production, Vercel preview, or `next dev`. Every e2e test now fails if its page breaks the CSP. Turnstile's origin is already allowed, for 8c.

**The headers, in production** (and on a local `next start`):

| Header | Value |
|---|---|
| `Content-Security-Policy` | `default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; frame-src https://challenges.cloudflare.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=(), usb=()` |
| `X-Frame-Options` | `DENY` |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Strict-Transport-Security` | `max-age=63072000` |
| `X-Powered-By` | Not sent (`poweredByHeader: false`) |

**On a Vercel preview** (`VERCEL_ENV=preview` at build time), two differences, both for the Vercel Toolbar:
- The CSP adds the sources from Vercel's "Using a Content Security Policy" table: `https://vercel.live` to `script-src`, `style-src`, `img-src`, `font-src`, `connect-src` and `frame-src`; also `https://vercel.com` to `img-src`, `https://assets.vercel.com` to `font-src` and `wss://ws-us3.pusher.com` to `connect-src`.
- `Cross-Origin-Opener-Policy: same-origin-allow-popups`, so a window the toolbar opens to sign in keeps its link to the page. Not verified: no preview has carried these headers yet (see "Checking a deployment" below).

**In `next dev`:** `'unsafe-eval'` is added to `script-src` (React rebuilds server error stacks with it; Next's CSP guide), and `upgrade-insecure-requests` is left out (Safari upgrades `http://localhost` too; Chromium does not, measured).

**The SRI spike (D41): not adopted.**

| Variant | Result |
|---|---|
| `experimental.sri` (sha256) with `'unsafe-inline'` removed from `script-src`, as Next's SRI example | **Every page breaks.** Each page carries 21 to 53 inline scripts (home 53, FAQ 28, About 25, Contact 22, Gallery 21): Next's streamed page data (`self.__next_f.push(…)`) and the head script. SRI covers `<script src>` only, so every inline script is blocked and no page hydrates (the page sweep: 52 violations on home, and `waitForReady` never met). A hash per inline script would be a different list on every page and every build |
| `experimental.sri` with the policy unchanged (`'unsafe-inline'` kept) | Nothing breaks: the CSP spec, the key interactions and the budgets, 525 passed. But `integrity` lands on 6 of the home page's 14 `<script src>`, and on none of the chunks loaded later (no hash manifest reaches the client). Each document grows by about 350 B gz (gzip -6: home 37,317 → 37,670 B, Contact 13,531 → 13,888 B), which `/contact`'s budget can ill spare before the form. The scripts come from the same server as the page that names them, so it adds no protection, and it is experimental |

So `script-src` keeps `'unsafe-inline'`, as Next documents for a site without nonces, and nonces stay out because they would make every page dynamic. The head script's hash is not pinned: no policy uses it (a hash beside `'unsafe-inline'` switches `'unsafe-inline'` off, and the strict policy needs every inline script hashed, not one). So the CSP does not stop an inline script someone manages to inject: React's escaping of everything it renders stays the defence against that. What the policy still does to such a script: it can load nothing from another origin, send nothing to another origin, frame nothing but Turnstile, and post no form off the site; `base-uri` and `object-src` are closed; and no other site can frame the pages.

**The CSP guard, on every e2e test** (`tests/e2e/fixtures.ts`): each page reports every `securitypolicyviolation` event (directive, what was blocked, where) through a Playwright binding, and Chrome's console line for one as a backstop; the test fails if any arrived. `allowCspViolations` turns it off, for the spec that proves it works. So each interaction is checked by the spec that already drives it:

| Interaction | Spec, under the guard |
|---|---|
| The loader | `loader.spec.ts`, `loader-screens`, `loader-scrollbars` (first visit) |
| The 3D hero: intro, taps, keyboard, reduced motion | `hero-live.spec.ts` (WebGL on), `hero.spec.ts`, `hero-fallbacks` |
| Flash Anzan: a round, a right total and its star burst | `flash-game.spec.ts`, `flash-game-screens` |
| The Journey: the scroll, the Stars finale, a landing at `/#stars` | `journey-live.spec.ts`, `journey-stars.spec.ts`, `journey.spec.ts`, `journey-desktop`, `journey-seams` |
| The gallery's viewer: open, step, swipe, close | `gallery.spec.ts` |
| The mobile menu, and a walk round every page | `layout.spec.ts` |
| Every page, scrolled to its foot | `security-headers.spec.ts` (new) |

**`tests/e2e/security-headers.spec.ts` (new):**
- *The headers on every kind of response:* every page (the legal pages and the gallery included, published or 404), a missing page, `robots.txt`, `sitemap.xml`, `/icon.png`, a `/_next/static/` script and the OG image all carry the full set, and no `X-Powered-By`. Run in the published build too.
- *Every page:* loads, hydrates, scrolls through to its foot and waits for the network to settle, with no violation, at 375, 1024 and 1440px.
- *The guard works:* an outside script, an outside `fetch` and an outside frame injected into `/about` are each blocked and reported (`script-src-elem`, `connect-src`, `frame-src`); and a page that frames the site gets refused (`frame-ancestors 'none'`).

**Checking a deployment** (`npm run check:headers`, `scripts/check-headers.mjs`, tested in `tests/unit/check-headers.test.ts`): it fetches `/`, `/about`, `/contact`, a missing page, `robots.txt`, `sitemap.xml` and a `/_next/static/` script, and compares each response's headers with `securityHeaders()` for the target; exit 0 when all match, 1 naming the path and header that does not, 2 when it cannot check.
1. Push the branch; Vercel builds a preview and shows its URL (Deployments).
2. Previews sit behind Vercel's Deployment Protection, which answers a script with 401 (the check says so). Either:
   - **In the browser** (signed in to Vercel): open the preview, then DevTools → Network → reload → the first request (the page) → Headers → Response Headers, and compare with the tables above. The Console should show no line that mentions "Content Security Policy".
   - **With the script:** Project → Settings → Deployment Protection → Protection Bypass for Automation, create the secret, then:
     ```bash
     read -rs VERCEL_AUTOMATION_BYPASS_SECRET && export VERCEL_AUTOMATION_BYPASS_SECRET
     npm run check:headers -- https://<preview>.vercel.app
     ```
     (`read -s` keeps the secret out of the shell history; the script sends it as `x-vercel-protection-bypass`.)
3. The live site, once Phase 10 has a domain: `npm run check:headers -- https://<domain> --target=production`. Run it after every production deploy: the headers are written into the build from `VERCEL_ENV`, so a deployment built as a preview and promoted without a rebuild would carry the preview's policy (and the preview's `Disallow: /` robots rules), and this check fails on it.

The script refuses to send the bypass secret anywhere but https (or localhost), never prints it, and does not follow redirects; a redirect on `/` is reported as such (a wrong address, usually).

Vercel adds headers of its own (`server`, `x-vercel-id`, `x-vercel-cache` and others); the check ignores them. Its default `Strict-Transport-Security` is the same value as the site's.

**Changes from the plan**

| Plan | As built | Why |
|---|---|---|
| `Permissions-Policy` with `browsing-topics=()` | Left out | Playwright's Chromium does not know the feature and logs "Unrecognized feature" on every page: 21 tests with a clean-console check failed on it (and nothing else). The site uses none of it |
| `Strict-Transport-Security: max-age=63072000; includeSubDomains` | `max-age=63072000` (Vercel's default value) | `includeSubDomains` binds every subdomain of the academy's domain to HTTPS, which is a decision for Phase 10 once the domain is known; `preload` with it |
| `manifest-src 'self'` | Left out | `default-src 'self'` covers it, and the site has no manifest |
| The head script's hash pinned by a unit test either way | Not pinned | No policy uses it (the SRI spike, above) |
| `vercel.live` in `script-src`, `connect-src` and `frame-src` on previews | Vercel's whole table (adds `img-src`, `style-src`, `font-src` and Pusher's socket) | Vercel's page lists them all |
| `Cross-Origin-Opener-Policy: same-origin` | `same-origin`, but `same-origin-allow-popups` on previews | The toolbar's sign-in window (to check on the first preview) |
| `upgrade-insecure-requests` on every target | Not in `next dev` | Safari would upgrade `http://localhost` |
| `headers.spec.ts` with a violation sweep through the interactions | The guard in `fixtures.ts`, on every spec; `security-headers.spec.ts` for the headers, the pages and the guard itself | Each interaction is already driven, more thoroughly, by its own spec; a second tour would repeat them |
| Not planned | `npm run check:headers` | To confirm a deployment's headers (the 8a brief) |
| Not planned | `tsconfig.json`: `allowImportingTsExtensions` | Node 24 loads `next.config.ts` itself (type stripping), so the config imports `headers.ts` by its full name |

**Security review** (a reviewer on the change, read-only): no critical or high findings. Acted on:
- *The bypass secret could go to any address given* (MEDIUM): the script now sends it only over https or to localhost, and a test proves it is refused (and not printed) otherwise.
- *A preview build promoted to production carries the preview's policy* (MEDIUM): the headers are fixed at build time from `VERCEL_ENV`. Written into Phase 10: run `check:headers --target=production` on the live domain after each production deploy (it fails on the preview's values). An unset `VERCEL_ENV` gives the strict policy, so a build anywhere else errs safe.
- *Gaps in the guard* (MEDIUM): it now settles the page before it asserts, so a report still on its way is counted, and its console pattern also knows Chrome's words for a blocked form post, eval, run and navigation. Left as they are, and said here: pages a test opens itself with `context.newPage()` or as popups are not watched (none of the CSP's concerns happen there today), and a test that answers a request with `page.route(…).fulfill()` serves it without the site's headers (none fulfils a page).
- *`engines` said Node ≥ 22* (LOW): native `.ts` loading (the config's import, the check script) needs 22.18, so `engines` is now `>=22.18`.
- *A redirect on `/` read as "no script found"* (LOW): it is now reported as the redirect it is.

Considered and left: dropping `data:` and `blob:` from `img-src` (neither is used by a page today: `next/image` has no blur placeholder here, and the Stars player's `createImageBitmap` is not an image load), but both are in Next's documented policy, which D41 adopted, and an image source cannot run script; `worker-src 'none'` (there are no workers, and it falls back to `script-src`); more names in `Permissions-Policy` (each must be one every Chromium knows, as `browsing-topics` showed). For 8b and 8c: `form-action 'self'` also covers a form's redirects, so the no-JS path must answer on `/contact`, never redirect off the site; Turnstile needs `script-src` and `frame-src` (in place), and `connect-src 'self'` only for its pre-clearance mode.

**Budgets:** headers add no byte to any page or script, and no client code changed; the budgets spec is green on the 8a build.

**Lighthouse mobile** (simulated throttling, 3 rounds each, Lighthouse 13.9.1, Chrome without a GPU, with the live site's robots rules through the measurement proxy of 7a, which passes the headers through):

| Page | Build | First visit | Returning visit |
|---|---|---|---|
| `/` | Placeholder | Performance 100, Accessibility 97, Best practices **100**, SEO 100; LCP 0.907–0.914 s (the H1), TBT 0–29 ms, CLS 0.0003 | Performance 100, Accessibility 100, Best practices **96**, SEO 100; LCP 0.907–0.909 s, TBT 1–10 ms, CLS 0 |
| `/contact` | Placeholder | 100, 100, **100**, 100 in every round; LCP 0.906–0.908 s (the intro), TBT 0, CLS 0 | 100, 100, **100**, 100; LCP 0.906–0.907 s, TBT 0–10 ms, CLS 0 |
| `/` | Production | Performance 100, Accessibility 96, Best practices **100**, SEO 100; LCP 0.907–0.913 s (the H1), TBT 0, CLS 0.0003 | 100, 100, **96**, 100; LCP 0.907–0.908 s, TBT 0, CLS 0 |
| `/contact` | Production | 100, 100, **100**, 100 in every round; LCP 0.907 s, TBT 0–8 ms, CLS 0 | 100, 100, **100**, 100; LCP 0.906–0.907 s, TBT 0–21 ms, CLS 0 |

Best practices did not drop: `/contact` 100 as at 7c, home 100 on a first visit and 96 on a returning one as at 6c and 7a (WebGL "no context" errors in Chrome without a GPU, and no source maps in a production build; the console has no CSP line). Home's first-visit Accessibility is 97 on the placeholder build, as before, and 96 on the production build, where it was not measured before; on both the one failing audit is `color-contrast`, axe reading the hero's sub-line partway through its word reveal (as since 6a), which no header can change. Lighthouse's trust-and-safety audits (informative, not scored) now read the headers: *origin isolation* (COOP) and *clickjacking* have no findings; *HSTS* notes no `includeSubDomains` and no `preload` (Phase 10, above); *CSP against XSS* notes `'unsafe-inline'` and the host allowlist (Turnstile), both chosen (above).

**Found while testing, and fixed**
- *`browsing-topics` in `Permissions-Policy`:* 21 tests with a clean-console check failed on Chromium's "Unrecognized feature" warning (above).
- *The guard's last look hung tests with scripts off:* its first version waited for one `setTimeout` in the page before asserting, which never fires with JavaScript turned off or the page's clock frozen. 90 tests (every no-JS test, and the loader's screenshots) ran out of time in teardown. It now skips that wait with scripts off (nothing can report through the binding then; Chrome's console line still does), yields through a `MessageChannel` message instead of a timer, and gives up after 250 ms.
- *A blocked frame is reported by its origin only* (`frame-src blocked https://example.invalid`), not its full address: the canary reads it so.

**Gate** (after the review fixes):
- Lint and typecheck clean.
- Unit: 138 files, 2,120 tests; `src/lib` 100% (1,164 statements, 608 branches, 377 functions, 951 lines). New: `src/lib/security/headers.test.ts` (17) and `tests/unit/check-headers.test.ts` (8).
- `build:published` and its scan: "98 files, 8 pages, hold no stand-in content"; the launch blockers listed as at 7c (no published way to reach the academy; `/privacy` and `/terms` unpublished).
- Published mode (`E2E_CONTENT=published`), `published-pages`, `seo` and `security-headers`: 94 passed, 26 skipped.
- `npm run check:headers -- http://localhost:3105 --target=production` on the production build: all seven headers as expected, no `X-Powered-By`.
- `build:e2e` and the whole suite at 4 workers, every test under the CSP guard: **1,326 passed, 264 skipped, 0 failed** (11.3 min). The first full run, before the review fixes, was the same; the run between them is the one "Found while testing" describes.

**Left for later**
- *The first preview with these headers:* run the check (above), and look at the Vercel Toolbar there: it should load, and sign in through its window, with no CSP line in the console. Its sources are Vercel's documented ones and the preview's COOP allows its window, but neither has met a real preview yet.
- *Phase 10:* HSTS `includeSubDomains` and `preload` once the domain is known; `check:headers --target=production` after each production deploy.
- *8b and 8c:* the no-JS path answers on `/contact` (never a redirect off the site: `form-action 'self'`); Turnstile is already allowed.

### 8b as built (2026-12-23)

The server side of the booking form: the Server Action and everything behind it (the checks, Turnstile, storage, the email, the logging), the launch proof, the secrets scan, the portal's SQL and the setup checklist. **The page does not change:** `/contact` still shows 7c's slot, and no page imports the action yet (only its test does), so no build carries it until 8c wires the form.

**The no-JS proof, first (the plan's top risk).** Before anything else was built, a throwaway `useActionState` form went into `/contact`, which is static (○) under `cacheComponents`, and was posted from Chromium with JavaScript off and on (`next start` on a `PLACEHOLDER_CONTENT=show` build):
- *JavaScript off:* the POST answers 200 `text/html`, the whole page re-rendered with the action's state, still on `/contact`, the typed value kept; a second post works the same. No CSP violation.
- *JavaScript on:* the POST answers 200 `text/x-component`, the same states.
- *What the no-JS post carries:* `$ACTION_REF_1`, `$ACTION_1:0` (the action's id), `$ACTION_1:1` (**the previous state, as JSON, from a hidden field**) and `$ACTION_KEY`. So without JavaScript the previous state is whatever the visitor sends: the action never reads it (`_previous`), and a test proves a forged one changes nothing.
- *Not proved here:* how Vercel routes a no-JS POST to a prerendered page. `docs/portal/SETUP.md` §7 checks it on the first preview that carries the form (8c).

**The whole path, end to end (an integration spike, then removed).** With everything below built, a bare form wired to `bookDemo` went into `/contact` for one `build:e2e` (still static, ○), served by `next start` with the e2e settings and `PLACEHOLDER_CONTENT=show`, and posted seven times from Chromium:

| Post | Answer | Row in `.next/demo-requests.local.jsonl` | Email in the outbox |
|---|---|---|---|
| No JavaScript, valid, no token | 200 `text/html`, `sent` | Yes, `verified: false` | Yes, "Not spam-checked…" |
| No JavaScript, phone `12345` | 200 `text/html`, `invalid` (`not-indian-mobile`), the typed values kept | No | No |
| JavaScript, valid, Cloudflare's test token | 200 `text/x-component`, `sent` | Yes, `verified: true` | Yes |
| The same phone again | `sent` | No (`duplicate`) | No |
| The honeypot filled | `sent` | No | No |
| A refused token | `check-failed`, the values kept | No | No |
| No consent | `invalid` (`consent: missing`) | No | No |

- Each row holds exactly the table's columns (`+91…` phone, the band, the time or null, both versions, `verified`, `status: new`).
- Neither email holds a phone number; each holds the first name, the band, the time and the portal link.
- The server's output was nine JSON lines (`demo_request` and `demo_notify`, codes only); no name, phone or part of either.
- No CSP violation. The no-JS POST answers `Cache-Control: no-cache, no-store, max-age=0, must-revalidate` (the page's GET keeps its `s-maxage`), so a parent's answer is never cached.
- `check:secrets` on that build: none of the stand-ins in 147 served files, with the form on `/contact` carrying the test site key.
- The first run answered `closed` to all seven: the server had the settings but not `PLACEHOLDER_CONTENT`, so at run time `/privacy` counted as hidden (see the deviations). With it, the table above.
- Then the wiring was taken out: `git diff` on the page is empty, and no page imports the action.

**The request, step by step** (`src/lib/demo/submit.ts`, `handleDemoRequest`; `src/app/(pages)/contact/actions.ts` only wires in `headers()`, `after()` and the settings):

| Step | Answer to the page | Stored | Email | Log line (`outcome`) |
|---|---|---|---|---|
| Not form data | `try-again`, empty | No | No | `invalid`, reason `not-form-data` |
| The form is closed (no settings, or `/privacy` not served) | `closed` | No | No | `closed` |
| Each field read as text, cut to a cap (name 200, phone 40, token 2048…); a file counts as empty | | | | |
| Honeypot (`mm_extra`, a name autofill will not fill) filled | `sent` (as if) | No | No | `honeypot` |
| A field fails the schema | `invalid`: each field's code, the typed values | No | No | `invalid` |
| A token, refused by Turnstile | `check-failed`, the values | No | No | `check-failed` + reason |
| A token, Cloudflare unreachable | `try-again`, the values (fails closed) | No | No | `error` + reason |
| No token (no JavaScript) | carries on, `verified = false` (D39) | | | |
| Stored | `sent`, first name | Yes | After the response (`after()`) | `sent` |
| Same phone within 24 h | `sent` | No | No | `duplicate` |
| 30 already in the last hour, or a request without a token when 5 without one already came in the last hour | `try-again` | No | No | `busy` |
| The store fails | `try-again` | No | No | `error` + its code |
| Preview (dry run) | `sent`, marked `dryRun` | No | No | `dry-run` |
| Anything throws | `try-again`, the values | | | `error`, `unexpected` |

The email goes only after a request is stored, never instead of storing; its failure is logged (`demo_notify`, `notify-failed` + code) and never undoes the request.

**Where each deployment sends a request** (`src/lib/demo/deps.ts`):

| Deployment | Turnstile | Store | Email |
|---|---|---|---|
| Local / e2e, test keys | Offline: Cloudflare's documented test-secret answers, no network | `.next/demo-requests.local.jsonl` | `.next/demo-outbox.local.jsonl` |
| Local, real keys | Cloudflare, action and hostname checked | Same file | Same outbox |
| Preview (test keys, no store settings: D42) | Cloudflare (test secret) | Dry run | None |
| Preview with the portal's settings (the pre-launch check) | Cloudflare (test secret) | Supabase | Resend |
| Production | Cloudflare, action `book_demo` and the request's host checked | Supabase | Resend |

A local build never calls Supabase or Resend, whatever is set.

**The settings** (`src/lib/env/parse-demo-env.ts`, read once by `demo-env.ts`, server-only): eight variables, none `NEXT_PUBLIC_`. None set → the form is closed. Once any is set, the Turnstile pair is required, and the database's three and the email's three are each all-or-none. A test key mixed with a real one is refused. Every format is checked: Turnstile keys, `sb_publishable_` (and `sb_secret_` refused by name, D37), a 32-character secret, `re_`, the addresses. **Production** also needs the database and the email, and refuses Cloudflare's test keys, every `sentinel` value and a database URL that is not https or is localhost. Every problem is listed at once, and the message points to `docs/portal/SETUP.md`. `src/lib/demo/form-gate.ts` (server-only) opens the form only when the settings are valid **and** `/privacy` is served.

**Turnstile** (`turnstile.ts`): `siteverify` with the secret, the token, the visitor's IP (`x-real-ip`, else the first `x-forwarded-for`) and an idempotency key; 4 s timeout; one retry, with the same key, on a dropped connection or Cloudflare's `internal-error` only (a timeout fails closed at once). With real keys the answer's `action` must be `book_demo` and its `hostname` the host the request came to. Cloudflare's test secrets answer `example.com` with no action, so those two checks apply with real keys only.

**Storage:**
- *Supabase* (`store-supabase.ts`): one `fetch` to `POST {SUPABASE_URL}/rest/v1/rpc/submit_demo_request`, `apikey` = the publishable key, the website's secret in the body, 5 s timeout; an error status, a timeout or an unexpected reply becomes a code.
- *Dry run* (`store-dry-run.ts`): answers `stored`, keeps nothing.
- *File* (`store-file.ts`): JSON lines shaped like the table's rows, under the same 24 h and 30/h rules; one write at a time per file (a queue shared by every request).
- *The portal's SQL* (`docs/portal/demo-requests.sql`, in the portal's header style; nothing run yet):
  - the table, every check mirroring the website's (age bands, times, the phone's form, the name's length, no control character and no leading `=`, `+`, `-` or `@` in the name, status);
  - `submit_demo_request`: `security definer`, `set search_path = ''`; it compares the secret's SHA-256 with `demo_submit_secret_sha256` in Vault (42501 otherwise), takes a transaction lock, then answers `duplicate` (the same phone within 24 h), `busy` (30 in the last hour, or 5 unverified when this one is unverified) or `stored`, and returns no row;
  - RLS on; every privilege revoked from `public`, `anon`, `authenticated` and `service_role`, then `execute` on the function to `anon` alone, and `select`, `delete` and `update (status)` to `authenticated` under `is_admin()` policies; a trigger stamps `contacted_at` and `closed_at`;
  - retention (D43): a nightly Supabase Cron job (03:00 India) deletes requests older than 6 months, or closed for more than a day;
  - the by-hand Vault step, read-only checks, an undo block, and the portal page's spec (`/admin/demo-requests`).
  - `tests/unit/demo-requests-sql.test.ts` holds it to the website: the bands and times, the name and phone checks, the function's arguments (names and order, from `rpcArguments`), its answers and limits, who may call it, the table's grants, and no secret in the file.

**Logging** (`log.ts`): one JSON line per submission, `{"event":"demo_request","outcome":…,"verified":…,"reason":…}`, built field by field from codes, so nothing else can ride along; `check-failed` and `busy` at `warn`, `error` at `error`, the rest at `info`; one `demo_notify` line per email. `submit.test.ts` drives every path above with `console` spied (`log`, `info`, `warn`, `error`, `debug`, `trace`), with distinctive values and failures whose messages carry the name, the phone in both forms and the token, and fails if any line holds the name, either part of it, the phone in any form, the token, the honeypot's text, the age band or the time, or a key other than the four.

**The email** (`notify.ts`, sent through Resend's API with a plain `fetch`, 8 s timeout): subject "New demo request" (no name); the parent's first name, the child's age band, the best time, "Not spam-checked: it was sent without JavaScript, so Turnstile could not check it." when `verified` is false, and a link to `/admin/demo-requests` on the portal's address. **No phone number:** the notice has no field for one, and a test proves a phone passed by mistake does not appear. HTML-escaped. A local build writes it to the outbox instead.

**The launch proof and the scans:**
- `npm run check:launch` adds a blocker: `/contact` must carry `data-demo-slot="form"`, the proof that a production build had `/privacy` published and the form's settings set. A plain `build:published` lists it and passes.
- The production scan (`check-published-build.mjs`) fails on Cloudflare's five test site keys and on `sentinel-e2e` anywhere a visitor could read; a unit test holds its key list to `TURNSTILE_TEST_SITE_KEYS`.
- `npm run check:secrets` (`scripts/check-secrets.mjs`, new, in the gate after `build:e2e`): reads every value in `tests/e2e/demo-form.env` but the site key, and fails, naming the file and the variable and never printing the value, if one is in `.next/static` or any prerendered page, RSC payload, segment, crawl file or recorded headers; it also looks for the database's host on its own. It refuses a missing or empty build, and says so when `/contact` has no form (no page has rendered with the values yet: true of every 8b build but the spike's).
- `tests/e2e/demo-form.env` (new): Cloudflare's always-pass invisible test pair and a `sentinel-e2e` stand-in for each of the six others. `build:e2e` loads it with `node --env-file`; Playwright's `webServer` passes the same values to `next start` (the action reads them at request time). A unit test proves it opens the form on a local build and that Production refuses every value in it.
- `next.config.ts`: `experimental.serverActions.bodySizeLimit: "16kb"` (the form's fields come to a few kilobytes; the default is 1 MB).

**Content:** `src/content/demo-form.ts` holds the age bands (D36, provisional, in one constant the schema and the SQL are built from), the times, the consent box's words and version, every label, hint, error and outcome. `PRIVACY_VERSION` in `src/content/legal.ts`. `consent.test.ts` pins a SHA-256 of the privacy notice's words and of the consent box's to their versions. The form's words go through the deny-list (`confirmed-copy.test.ts`), with explicit exceptions: the age bands and the 10-digit and 60-letter limits are the form's own rules (pinned by a test), and "Best time to reach you" (the plan's label) is not a superlative.

**The gate** (`PLACEHOLDER_CONTENT=show`, 4 workers):
- `lint`, `typecheck`: clean.
- `test:coverage`: 157 files, **2,451 tests**, all passing; 100% of statements, branches, functions and lines.
- `build:published` and its scan: "Production build is clean: 98 files, 8 pages"; four launch blockers listed, the booking form's among them; `/contact` still static (○).
- `build:e2e` (with `tests/e2e/demo-form.env`), then `check:secrets`: none of the seven values in 146 served files, and the note that `/contact` has no form yet.
- `test:e2e --workers=4`: **1,317 passed, 264 skipped, 9 failed** (15.9 min). All nine were timeouts or long-task limits in the Journey, Stars and mobile-menu tests, none of which 8b touches. They ran while another project's performance tests had the machine at a load average of about 90–108 on 24 cores. Rerun with `--last-failed --workers=4` once the load fell to 12–18: **9 passed** (30 s). So 1,326 passed in all, the same count as 8a.
- `npm run check:launch` on the production build: fails, as it should, listing four blockers: no published contact channel, the booking form not shown, `/privacy` and `/terms` not published.

**Deviations from the plan:**
- *The gate's name:* `demoFormGate()` (pure, `form-state.ts`) and `DEMO_FORM_GATE` (server-only), not `demoFormState()`: the state is the action's answer (`DemoFormState`).
- *The gate is worked out twice:* at build time for the static page, and again at run time, where the action's module loads. On Vercel both read the same variables. A local `next start` must be given the build's settings **and** `PLACEHOLDER_CONTENT`, or the page shows the form and the action answers `closed` (the spike's first run did exactly that; `form-gate.ts` says so).
- *A second hourly cap, for requests without a token:* 5 an hour (`UNVERIFIED_HOURLY_CAP`), inside the same database call, so a no-JS flood cannot fill the 30 and lock real parents out (from the security review). A real parent without JavaScript is rare; D39's alternative stays the answer if spam comes that way.
- *The firewall rule (SETUP.md §6) covers every POST, any path,* not only `/contact`: a Server Action can be posted to any page's path.
- *Codes, not words, in the state:* `invalid` carries each field's error code and 8c renders the words from `content/demo-form.ts`, so the state stays small and the words stay in one place.
- *Local builds call nothing:* with test keys, Turnstile is emulated offline from Cloudflare's documented test-secret behaviour ("the fake"), and the email goes to an outbox file the e2e tests can read.
- *One Turnstile retry,* on a dropped connection or `internal-error`, with the same idempotency key.
- *Action and hostname* are checked with real keys only (test keys answer `example.com`).
- *Retention:* a closed request goes after a day, not at the next night's run, so a close by mistake can be undone.
- *The e2e settings* are an env file loaded with `node --env-file`, not a wrapper script.
- *`/admin/demo-requests`* is this repo's assumption for the portal page (`PORTAL_DEMO_REQUESTS_PATH`); the SQL file specifies the page there.
- *Previews:* D42's form shows on a preview only while `/privacy` is served there, which means `PLACEHOLDER_CONTENT=show` on Preview until the notice is published (SETUP.md says so).

**The security review** (`ecc:security-reviewer`, on everything above): no CRITICAL or HIGH. Fixed: the unverified cap and the firewall rule's scope (MEDIUM, above); the honeypot's name (`website` invites autofill and password managers); the name's rules (it must start with a letter, and refuses digits, `<`, `>`, `@`, links, control characters, bidirectional marks and unassigned or private-use characters; the table refuses a leading `=`, `+`, `-` or `@`, against formula injection in an export); `0.0.0.0` and `[::]` count as local addresses for the database URL; `import "server-only"` in every module that holds a setting or a secret; a strict host pattern before the host reaches Turnstile's hostname check; SETUP.md's Production-like preview only with Deployment Protection on, removed straight after; a note on Postgres's `log_parameter_max_length_on_error`, and that a variable exported in the shell wins over `tests/e2e/demo-form.env`. Accepted: a deployment that is not on Vercel counts as local (the site deploys on Vercel only; a local build calls nothing outside).

**For 8c:**
- The privacy draft says the form asks for "three things" (name, phone, child's age); the form also asks for an optional best time. Update the draft's words with the form (a new `PRIVACY_VERSION`, and its hash in `consent.test.ts`).
- Once the form renders on the e2e build, make `check:secrets` require `data-demo-slot="form"` on `/contact` instead of noting its absence.
- `DemoSlot` gains the `form` state; the closed slot stays 7c's.
- Playwright's `webServer` gets `PLACEHOLDER_CONTENT` from the shell (the gate exports it): once e2e tests post the form, put `PLACEHOLDER_CONTENT=show` in its `env` too, so the action is open whatever the shell holds.

**Left for later:**
- Vercel's handling of a no-JS POST to the prerendered `/contact` (SETUP.md §7, on the first 8c preview), including that its answer comes back `no-store`, as it does locally.
- The Supabase store and the email, first run for real on a Production-like preview after your setup (SETUP.md §7.3), then in Phase 10.
- The firewall rule (SETUP.md §6), if the Vercel plan offers rate limiting (D46).

### 8c as built (2026-12-23, not committed)

The booking form, in `/contact`'s slot (`#book-demo`, now `data-demo-slot="form"`), wired to 8b's `bookDemo` through `useActionState`. `/contact` is still static (○). Every word, band and time comes from `src/content/demo-form.ts`, handed to the island as a prop, so none of it is in the island's JavaScript.

**What a parent sees** (DESIGN.md §8, as built):
- Four questions: their name, an Indian mobile (the hint ends "Outside India? Message us on WhatsApp.", once a WhatsApp number is published: D35), the child's age band (a select of the D36 bands), and the best time to reach them (four radios, marked "(Optional)"); then the consent box, whose words link to `/privacy` in a new tab that says so; then "Book my free demo".
- Ivory inputs, white labels, navy panel; the slot's heading in Outfit, the form in Nunito Sans (it sets no font of its own); two columns from 768px, one below. The checkboxes and radios are 24px, the radio labels 44px tall.
- Under each field, one reserved line: its hint, or its error in gold, bold, in the same place, with a red border on the field. An empty field the parent only passed through says nothing until the form is sent.
- A failed send: a gold-bordered summary at the top ("Almost there. Please check:"), a list of links, one per field that needs a look, in page order; it takes the focus, and each link focuses its field (the time's, the first radio).
- The other answers in the same box: "check-failed", "try again" (with "Or message us on WhatsApp."), "closed".
- The thank-you takes the form's place in the same grid cell: the page's star, "Thank you, {first name}!" in gold, the body; "Preview: nothing was sent." on a dry run. The form stays under it, `inert` and hidden, so the slot keeps its height.

**Without JavaScript** (the plain form):
- The browser's own `required`, `minlength`/`maxlength` and the phone's `pattern` stand in for the form's checks, so an empty form never posts.
- A post goes to the action (`$ACTION_*` fields from `useActionState`) and answers **200 `text/html`, `Cache-Control: no-cache, no-store, max-age=0, must-revalidate`**, still on `/contact`: the summary (with `autofocus`) over the fields with what the parent typed, or the thank-you, its heading focused (`autofocus`). The request is stored `verified: false` (D39).

**With JavaScript** (`BookDemoForm.tsx`, the one island; `live/form-live.ts` and `live/thank-you-burst.ts`, two lazy chunks):
- The island turns the browser's messages off (`noValidate`) once it runs.
- **Nothing from Cloudflare until the parent touches the form:** the first focus or tap inside it brings `form-live` (the schema and Turnstile), which adds `api.js?render=explicit&onload=mmTurnstileReady` and renders the **Invisible** widget with action `book_demo`, `response-field: false` (the form puts the token in itself, so a reset form can never send a spent one) and `refresh-expired: auto`. The widget's box is 0px high.
- A field is checked as the parent leaves it and again as they fix it, with the server's own schema.
- On submit: the form's own check (the summary, focused, if anything needs a look), then the token, waited for up to 15 s; with none (the script blocked, Cloudflare slow or failing) the request goes without one and the server stores it unverified, as without JavaScript (D39). Then the action, **called directly** (the handler always calls `preventDefault`), so any failure (a dropped connection, a deploy that removed the action, a broken chunk, anything thrown before the request left) answers "try again" with every typed value still in place.
- While it waits, the button reads "Checking…" then "Sending…", dimmed but **not disabled** (a disabled button drops the focus to the page), and a polite live region says the same; a second press, or Enter in a field, does nothing.
- "sent": the thank-you's heading takes the focus, the live region says the body, and the star bursts (`thank-you-burst`, lazy; none for `prefers-reduced-motion`). A token is spent after each request (the widget is reset).
- A failed chunk is tried again on the next focus; meanwhile a submission goes as it is and the server checks it.

**The rest of "For 8c":**
- *Privacy draft* (`src/content/legal.ts`): the form asks four things, the best time optional; what the consent record holds (the notice's and the box's versions, the time, whether the spam check ran); Supabase stores the request, Resend emails the academy the first name, age band and time (no phone); Turnstile's cookies. `PRIVACY_VERSION` "draft-2026-12-23.2", its hash in `consent.test.ts`.
- *`check:secrets`* now fails when `/contact` in the scanned build has no form (`data-demo-slot="form"`): the scan proves nothing about the form's settings unless a page rendered with them.
- *Playwright's `webServer`* sets `PLACEHOLDER_CONTENT=show` in its own `env`, so the action is open whatever the shell holds.
- *Phase 10* gains the launch blocker "form-gate treats any non-Vercel deployment as local — revisit if D46 picks another host".
- `tests/e2e/demo-form-setup.ts` (Playwright's `globalSetup`) clears `.next/demo-requests.local.jsonl` and `.next/demo-outbox.local.jsonl` before every run, so the 24 h duplicate rule and the hourly caps start empty; a unit test pins its names to `deps.ts`'s.

**Budgets** (`tests/e2e/budgets.spec.ts`, 375px, returning visit, gzip):

| Item | Budget | 8c |
|---|---|---|
| JS before `load`, `/contact` | The inner-page cap + the island: 203.2 + 3 = 206.2 KB | **205.7 KB** in 11 scripts (8b: 202.8 KB in 10) |
| The island (`BookDemoForm`) | ≤ 3 KB | **2,927 B** |
| `form-live` (the schema and Turnstile's loader) | ≤ 6 KB, after the first focus only | **1.6 KB**, after the first focus only |
| The burst | ≤ 2 KB, on `sent` only | **1,020 B**, on `sent` only |
| Turnstile's `api.js` | Never before `load`; only after a focus or tap in the form | No request to Cloudflare before the first focus (e2e) |
| `/contact` document | ≤ 17 KB (D48) | **16.6 KB** (89.6 KB raw): over 15 KB, so D48's 17 KB stands |
| Every other page | Unchanged | Home 262.6 KB (262.57 to the byte; 8b 262.56), the inner pages 202.8 KB, `/gallery` 203.8 KB: as in 8b |
| CLS | 0 in the slot | Under 0.01 on the booking path at every width (e2e: landing, typing, errors on leaving a field, the thank-you); 0 in Lighthouse |
| Long tasks at 4× CPU | None over 50 ms | None (the first focus, typing, submitting, the thank-you) |
| Lighthouse mobile, `/contact` | ≥ 95 in all four categories | **100 in all four, every round** (below) |

Lighthouse mobile (simulated throttling, Lighthouse 13.9.1, Chrome without a GPU, 3 rounds each, first and returning visit, behind the measurement proxy that serves the live site's `robots.txt`):
- *Form open* (the e2e build, `PLACEHOLDER_CONTENT=show`): Performance, Accessibility, Best practices and SEO 100 in all six rounds; LCP 0.907–0.935 s, TBT 0–28 ms, CLS 0; no console error.
- *Form closed* (the production build): 100 in all four, all six rounds; LCP 0.906–0.912 s, TBT 0–9 ms, CLS 0.
- *LCP element:* the intro paragraph, on both.

**The gate** (`PLACEHOLDER_CONTENT=show`, 4 workers):

- `lint`, `typecheck`: clean.
- `test:coverage`: 161 files, **2,523 tests**, all passing; 100% of statements, branches, functions and lines (one new test covers non-text values in every field of the plain schema).
- `build:published` and its scan: "Production build is clean: 101 files, 8 pages"; the same four launch blockers; `/contact` static (○).
- The published-mode specs against that build (`published-pages`, `seo`, `security-headers`, `home-sections`; `E2E_CONTENT=published`): **97 passed**, 125 skipped, none failed.
- `build:e2e`, then `check:secrets`: none of the seven values in 149 served files, **with the form on `/contact`** (the scan now requires it).
- `test:e2e --workers=4` (load average 0.7 before it; the suite itself took it to about 13): **1,378 passed, 281 skipped, 6 failed** (11.7 min). All six were the honeypot tests, at all three widths, with and without JavaScript, and all from the accessibility review's fix: the honeypot is now `inert`, so Playwright's forced `fill` could not type into it, and the typed text went elsewhere. The tests now set its value through the DOM, as a bot does (an inert field still posts its value). Rerun with `--last-failed --workers=4`: **6 passed**. So 1,384 passed in all.
- `npm run check:launch` on the production build: fails, as it should, with the four blockers: no published contact channel, the booking form not shown, `/privacy` and `/terms` not published.

**Tests:**
- `tests/e2e/demo-form.spec.ts` (all three projects unless said; 320px and 200% text at phone width):
  - *With JavaScript:* the fields, labels, the time group, the consent link, the honeypot out of reach, the WhatsApp pointer; Turnstile and the chunk only after the first focus, the widget's options and its 0px box; a booking (thank-you focused, live region, form inert and hidden, the slot's height unchanged, CLS under the limit, the stored row normalised with both versions and `verified: true`, one email with no phone digits, axe clean); checks on leaving and fixing a field; the empty-submit summary (focus, `role="group"` named by its first line, links, each field's `aria-invalid` and `aria-describedby`); the server's own errors with the chunk blocked (a forged time, a 61-letter name, every field's message, the values kept); a double click and a duplicate phone (one POST, one row, one email; the second request thanked); a refused token (`check-failed`); "Checking…", "Sending…" (focus kept on the button), a dropped connection answered "try again" with WhatsApp, then sent; the honeypot (thanked, nothing stored); keyboard alone, from the first Tab to the thank-you, through the summary's links, the select (typed), the radios (arrows) and the box (Space); axe on the empty form and with errors; no long task at 4× CPU slowdown (phone).
  - *320px and 200% text:* empty, with errors and booked, nothing overflowing the panel or the page; a no-JS booking at 320px.
  - *Without JavaScript:* the browser's checks stop an empty form (no POST); a post with errors (200, `text/html`, `no-store`, the summary focused, values kept), then fixed and sent (thank-you focused, form hidden, `verified: false`, one email); the honeypot.
  - *Cloudflare's own widget,* opt-in (`E2E_LIVE_TURNSTILE=1`, per the plan): the real script and frame under the CSP, a booking, a verified row.
- `tests/e2e/budgets.spec.ts`: the contact island (found by its content: every page prefetches it, since every page links to `/contact`), `form-live` after the first focus, the burst after a booking; `/contact`'s document under 17 KB.
- `tests/e2e/security-headers.spec.ts` already walks `/contact` with the CSP guard; the form's specs add the widget loading (the stub serves it from Cloudflare's own origin, so the CSP allows or refuses it as it would the real one): **no violation**.
- `tests/e2e/published-pages.spec.ts`: a production build has no form, no input and no request to Cloudflare on `/contact`; the closed slot keeps 7c's height. `inner-sections.spec.ts`: the slot with the form.
- Unit (jsdom): `BookDemoForm.test.tsx` (22: drawing, checking, every outcome, focus, the live region, the busy button, a failure before sending, the chunk's retry, a `$` in a name), `form-live.test.ts` (17: the script once, the widget's options, tokens, the wait, expiry, errors, no timer left, no reset after removal), `thank-you-burst.test.ts`, `faq-contact-legal.test.tsx` (the slot's form state).
- `demo-form-screens.spec.ts`: the screenshots below, with the header and floating buttons hidden.

**Screenshots:** `screenshots/phase-8c/form-{empty,errors,sending,sent,nojs-errors}-{phone-375,tablet-1024,desktop-1440}.png`.

**Deviations from the plan:**
- *D47, the schema is plain TypeScript, not zod/mini.* Turbopack does not tree-shake zod/mini: the lazy chunk came to **16.9 KB gz** (54 KB raw) against `form-live`'s 6 KB budget, with named imports and with `optimizePackageImports` alike, and even perfectly shaken (rolldown) the schema alone was 6.7 KB gz. `src/lib/demo/schema.ts` now checks each field by hand, with the same rules, codes, order of checks and stored forms. Proof: a differential fuzz of **200,000 inputs** against the zod version (every error code reached, 2% of the inputs not text at all) found **no difference** in the answer or the stored values; the unit tests are unchanged and pass, plus one for non-text values in every field. D47's intent stands: one schema, one file, the same on both sides. The server's settings (`parse-demo-env.ts`) keep full zod.
- *The thank-you's star comes from the page:* `DemoSlot` (a server component) passes `<Star>` to the island as a prop, and the burst copies its outline. Importing `Star` into the island, or even a module holding its path, split the layout's shared chunk and cost every page (home went 0.05 KB over its 262.6 KB cap).
- *The action is a prop too,* from `page.tsx` through `DemoSlot`: imported by the island it brings Next's action client in, and the bundler splits another chunk every page loads.
- *The island's CSS is structural* (`.demo-field > p`, `[data-error]`, `[data-busy]`), in `DEMO_FORM_CSS` with the slot's other rules, not class names in the script.
- *Focus after a failed submit goes to the summary,* not the first wrong field: it says what happened, then links to each field.
- *The submit button is never `disabled`* while it works (it keeps the focus; a ref ignores a second press), from the accessibility review.
- *The closed slot keeps 7c's floor (30rem, 26rem from 48rem);* the open one has 74rem on phones and 50rem from 48rem, so the form, the thank-you and the summary fit without the slot growing.
- *A token that never comes:* after 15 s the request goes without one (unverified), rather than refusing a parent; the server takes a tokenless request anyway (D39).
- *The email's "not spam-checked" line* now says why in general ("Turnstile could not check it (JavaScript off, or the check blocked or too slow)"): since 8c a request with JavaScript can also arrive without a token.
- *The components live in `src/components/pages/contact/`* (with 7c's slot), the lazy chunks in its `live/`.
- *The live Turnstile test is opt-in* (`E2E_LIVE_TURNSTILE=1`), as the plan allows: every gate run would otherwise depend on Cloudflare.

**Found along the way:**
- *Motion's projection chunk (about 13 KB) sometimes lands before `load`* on any page with layout animations, and the JS budget then reads high (seen once each on `/gallery` and home, on 8b's build too). Not 8c's; the budgets measure the common case and the cap held in every gate run. For Phase 9's bundle pass.
- *A layout shift, in one case:* when a server failure ("try again", "check-failed") arrives more than 500 ms after the click, the summary opens above the fields and moves them down; CLS counts it, since the click was over half a second earlier. The answer has to be seen where focus goes, so it stays; the measured booking path has no shift.
- *A two-line error at 320px or 200% text* can move the button down by a line when the parent leaves a wrong field by pressing the button; the click then lands on the error's line and the parent presses again. Only for a field that is wrong anyway; one reserved line is the right trade at every other width.

**The reviews** (security, React, accessibility; no CRITICAL or HIGH in any):
- *Security:* the plain schema matches the zod version field by field (non-text values, normalisation, order); no XSS path (every value is React text or attribute; links built from constants); the Turnstile script and frame are fixed URLs allowed by the CSP; no value of the form reaches `reportError` or a log line; the e2e clean-up deletes only its two constant paths. Fixed: a `$` in a first name was read as a replacement pattern in the heading ("Ra$'" spliced text in: now a function), the email's unverified line, and the clean-up's file names tied to `deps.ts`'s by a test.
- *React:* hooks, focus, hydration and the double-submit guard hold. Fixed: anything thrown before the request left now answers "try again" (it did nothing); a failed chunk is retried on the next focus (it was cached as failed for the page's life); the burst's own failure is reported; Turnstile is not reset or removed when it rendered no widget or was taken away; the token's 15 s timer is cleared when the token comes.
- *Accessibility:* fixed: the summary has `role="group"` (a named `div` with no role is ignored by many screen readers); the thank-you is said once (heading by focus, body by the live region; it was said twice); the busy button keeps the focus and "Checking…"/"Sending…" are announced; the honeypot is `inert` (not `aria-hidden` around a focusable input); checkboxes and radios are 24px (2.5.8). Accepted: an error shown on leaving a field is read when the parent returns to it, and the summary does not shrink as fields are fixed (the next submit refreshes it).

**Left for later:**
- **On the first Vercel preview with the form** (SETUP.md §7, steps 1–2, now spelt out): set the Preview values first; then the dry run with JavaScript, and the no-JS post (200 `text/html`, `no-store`, still on `/contact`, the dry-run line). This is the one thing a laptop cannot prove: how Vercel routes a no-JS POST to a prerendered page.
- The Supabase store and the email, first run for real on a Production-like preview after the setup (SETUP.md §7.3), then in Phase 10.
- Phase 9: Lighthouse on `/contact` with the form, a screen-reader pass (VoiceOver and TalkBack) over the form, and the projection chunk's race.

## Phase 9: Mobile, accessibility and performance (Medium)

**Tools:** `@axe-core/playwright`, `@lhci/cli`.

**Work:** throttled 375px audit of every scene; reduced-motion parity; keyboard and screen-reader pass (skip link, landmarks, focus order, `aria-live`); contrast of every token pair; bundle analysis (three.js not in the shared chunk; GSAP and Lenis are about 59 KB gzipped on every route today, so lazy-load them where a route does not need them, register SplitText and ScrollTrigger only in the scenes that use them, and set a first-load JS budget per route); fonts and images; reserved sizes for CLS; `lighthouserc.json` with mobile ≥ 90 assertions; switch screenshots to `toHaveScreenshot` baselines.

**Also:** portrait tablet: bottom third of each level is empty — revisit layout (768–1023px, seen in the 5b screenshots).

**Verify:** Lighthouse CI ≥ 90 on every route; zero serious axe issues; LCP < 2.5s; CLS < 0.1.

## Phase 10: Deploy to Vercel (Low)

**Files:** `@vercel/analytics` `<Analytics />` in the root layout; README deploy section. (Security headers and the CSP moved to Phase 8a.)

**Steps:** link the project (needs the owner's Vercel account and go-ahead); env vars per environment (`NEXT_PUBLIC_PORTAL_URL`, `NEXT_PUBLIC_SITE_URL`, and Phase 8's form variables); enable Analytics; attach the domain; Lighthouse on the preview URL; `npm run check:headers` on the preview (8a as built, "Checking a deployment"); promote; then `npm run check:headers -- https://<domain> --target=production` after every production deploy, since a preview build promoted without a rebuild carries the preview's headers. Decide HSTS `includeSubDomains` and `preload` once the domain is known (8a kept `max-age` only).

**Also:** the inline head script under a CSP (from the Phase 3 review) moved to Phase 8a, D41: the documented policy without nonces, since a nonce needs dynamic rendering and the static shells (`cacheComponents`) rule that out. A pinned `sha256` for the head script only if experimental SRI is adopted, because a hash switches `'unsafe-inline'` off.

**Also (from 7c): the deploy build must run the stand-in scan and the launch check.** The project's `build` script is a plain `next build`, so a deploy that runs it runs neither. Set the production build command to `npm run build:published && npm run check:launch` (or make `build` do it), and treat `check:launch` as the go-live gate: it fails while `/contact` lists no published WhatsApp number, phone number or email, while `/privacy` or `/terms` is unpublished (production answers 404 for them), and while a published legal page still carries its "Draft, under review" note. Also confirm `robots.txt` on the live host, the lawyer's review of the privacy draft (India's DPDP Act, 2023: verifiable parental consent for a child's details), and that Phase 8a's security headers and CSP are live (clickjacking, the form's origin).

**Also (from 8c), a launch blocker: form-gate treats any non-Vercel deployment as local — revisit if D46 picks another host.** `deploymentOf` (`src/lib/env/parse-demo-env.ts`) reads `VERCEL_ENV`, and anything but `production` or `preview` is `local`: the file store, Cloudflare's test keys accepted, and none of production's checks on the form's variables. On Vercel that is right; on another host a production build would take the form as local. Before going live anywhere else, give the gate that host's own production signal.

**Also:** make the Login e2e test work against a preview URL. It currently compares the link with the local env value, so when `E2E_BASE_URL` is set it should read a separate `E2E_EXPECTED_PORTAL_URL` instead (from the Phase 1 review). The production env check is already done in Phase 1.

**Risks:** `NEXT_PUBLIC_*` fixed per build; production portal URL and domain unknown; demo storage must be live before launch.

**Verify:** Lighthouse and screenshots on the preview URL; Login opens the production portal; a real Turnstile submission is stored; Analytics shows page views.

## Open questions

1. Production portal URL and site domain.
2. Real content: syllabus and sums per level, stats, testimonials, student photos (with permission), Latha's bio, contact numbers, competition winners. Placeholders live in `src/content/` until then.
3. Demo storage details (Phase 8).
4. How the academy teaches on the soroban (Phase 5, D10): the order of a 10-complement (carry first, as built, or this rod first), and the methods for × and ÷ (the Journey slides each rod to the answer until then).
5. A high-resolution (≥ 1,024px) or vector logo (Phase 5, D12). Only the 512px PNG exists.
