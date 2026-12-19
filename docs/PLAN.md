# Build plan: Magical Minds Abacus Academy website

> Source of truth for design: [DESIGN.md](../DESIGN.md). This file is the delivery plan.
> Each phase is built, gated and reviewed on its own before the next one starts.

## Status

| Phase | Name | Status |
|---|---|---|
| 1 | Foundations | done |
| 2 | Layout | done |
| 3 | Loader | done |
| 4 | Home hero and 3D abacus | pending |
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

**Files**
- `src/lib/abacus/model.ts` (+ tests): number → soroban bead state per rod (1 upper + 4 lower, decimal unit rod); sum → steps. Shared by the 3D and 2D abacus.
- `src/components/abacus/`: `Abacus3D.tsx` (cylinder rods, rounded glossy gold beads, one red accent bead, navy frame), `AbacusCanvas.tsx` (`dpr={[1,1.5]}`, `frameloop="demand"`, pauses off-screen), `AbacusLazy.tsx` (`ssr: false`), `AbacusStill.tsx` + `public/images/abacus-still.avif`
- `src/lib/device/is-low-end.ts`: `hardwareConcurrency`, `deviceMemory`, `saveData`
- `src/components/home/Hero.tsx`: mask-rise heading, word-staggered sub-line, magnetic CTA (desktop only); phone composition with the abacus above the copy and CTAs within thumb reach

**Risks:** three.js weight (load after first paint; the heading stays the LCP element); glossy beads without heavy shaders; the still image is captured from the canvas with Playwright once built.

**Verify:** unit tests of the model (0, 7, 42, 627, 10.25, all 9s, out of range); screenshots with motion and reduced motion; Lighthouse spot check that LCP is text; forced low-end path shows the still.

## Phase 5: The Journey (High; may split into 5a desktop, 5b phone)

**Files**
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
