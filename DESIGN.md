# DESIGN.md — Magical Minds Abacus Academy

> The brand rulebook for this website. **Every page, component and animation must follow this file.**
> If something here conflicts with a prompt, ask before breaking the rule.

---

## 1. The idea in one line

**"Maths feels like magic."** A child's abacus journey from the starting line to the stars.

The logo is a magic wand drawing numbers around a gold star. The whole site expands that image:
numbers appear by magic, beads glide on their own, and the page rises from daylight to a starry night sky.

**Audience:** parents (deciding whether to enrol their child) first, children second.
Most parents visit on **Android phones**. The site must feel premium to a parent and playful to a child,
never childish or cluttered.

**Tone of voice:** warm, confident, simple English. Short sentences. Talk to the parent ("your child").
No jargon. One idea per section.

---

## 2. Colour

Same palette as the student portal (`abacus-portal`), so the jump from site to login feels seamless.

### Core tokens (Tailwind v4 `@theme`)

| Token | Hex | Use |
|---|---|---|
| `navy-950` | `#070b3d` | Night-sky backgrounds, the Stars level, footer |
| `navy-900` | `#090d55` | Dark sections |
| `navy-800` | `#0a0f6a` | **Logo navy.** Headings on light backgrounds, primary buttons on light |
| `navy-700` | `#18207f` | Hover on navy |
| `navy-500` | `#3a46b3` | Links, focus rings on light |
| `navy-200` | `#bbc2ee` | Muted text on dark |
| `navy-100` | `#d5d9f5` | Decorative lettering and texture on light (the hero's giant "MAGICAL MINDS"). **Never text to read** |
| `navy-50`  | `#eef0fb` | Tinted light panels |
| `gold`     | `#ffd23f` | **The magic colour.** Beads, stars, glows, primary buttons on dark, highlights |
| `gold-soft`| `#ffe48a` | Glow halos, gradients |
| `red`      | `#e5231b` | Wand red. **Accent only**: small stars, a badge dot. Never large areas, never body text |
| `ivory`    | `#faf8f3` | Daylight backgrounds |
| `ivory-deep` | `#f3efe4` | The abacus's back panel: a shade deeper than the page, so the gold beads stand out |
| `ink`      | `#1b1f3b` | Body text on light |
| `white`    | `#ffffff` | Body text on dark |

### The day → night gradient (the journey)

The home page background is **driven by scroll**:

```
ivory #faf8f3  →  sky #dfe7ff  →  dusk #8f99e0  →  navy-800 #0a0f6a  →  navy-950 #070b3d
 (Starters)        (Movers/Riders)   (Racers/Flyers)  (Endeavours)        (Achievers/Stars)
```

Gold stars fade in as the background darkens.

### Rules
- **60 / 30 / 10:** 60% ivory or navy (background), 30% the other, 10% gold. Red stays under 2%.
- Gold text only on navy, never on ivory (fails contrast). On ivory, use navy-800 text with gold *shapes*.
- Every text/background pair must pass **WCAG AA** (4.5:1 body, 3:1 large text).
- No other hues. No purple-pink "AI gradients". No pure black.

---

## 3. Typography

| Role | Font | Weight | Notes |
|---|---|---|---|
| Display / headings | **Outfit** (Google, `next/font`) | 600–800 | Tight tracking (`-0.02em`) on big sizes |
| Body / UI | **Nunito Sans** (Google, `next/font`) | 400, 600, 700 | Friendly, very readable for parents |
| Numbers in animations | **Outfit**, `font-variant-numeric: tabular-nums` | 700 | Digits must not jump width while scrambling |

**Fluid scale (use `clamp`):**

| Token | Size |
|---|---|
| `display` | `clamp(3rem, 8vw, 7.5rem)` — hero words only |
| `h1` | `clamp(2.5rem, 5vw, 4.5rem)` |
| `h2` | `clamp(2rem, 3.5vw, 3rem)` |
| `h3` | `clamp(1.375rem, 2vw, 1.75rem)` |
| `body-lg` | `1.25rem` |
| `body` | `1.0625rem` (17px) — never smaller than 16px on phones |
| `small` | `0.875rem` |

Line length 60–75 characters. Body line-height 1.6, headings 1.05–1.15.

---

## 4. Layout and spacing

- Container: `max-w-7xl`, side padding `clamp(1.25rem, 5vw, 4rem)`.
- Spacing scale: Tailwind defaults (4px base). Sections breathe: `py-24` mobile, `py-32`+ desktop.
- Radius: `rounded-2xl` cards, `rounded-full` buttons and pills, `rounded-3xl` big panels.
- Shadows: soft and coloured, never grey: `0 20px 60px -20px rgb(10 15 106 / 0.35)`. On dark, use gold glow instead of shadow.
- Grid: 12 columns desktop, 4 columns phone.
- **Mobile is designed, not shrunk.** Every big scene has its own phone composition (see §7).

---

## 5. Signature elements

### The abacus (our hero object)
- Built **in code** with React Three Fiber (cylinders for rods, rounded beads), not a heavy model file.
- Frame: deep navy wood-like material. Rods: brushed gold. **Beads: glossy gold** with one red bead
  as a "magic" accent on the active rod.
- Back panel: opaque warm ivory (`ivory-deep`), so the gold beads stand out and nothing behind the
  abacus shows through it.
- Soroban layout: 1 upper bead + 4 lower beads per rod.
- Beads **always move with purpose**: they show a real number or solve a real sum. Never random jiggle.

### Stars and the wand
- Five-point star, gold fill, optional red variant. Used for bullets, bursts, badges and the loader.
- The wand trail: a thin gold line that draws itself (`stroke-dashoffset`) with a sparkle at its tip.

### Level badges
- Eight circular badges, one per level, each with its own icon (§7). Gold rim, navy centre, level name in Outfit.

---

## 6. Motion system

**Principle:** motion explains or delights; it never blocks reading. If an animation does neither, remove it.

### Libraries and their jobs
| Library | Job |
|---|---|
| **GSAP + ScrollTrigger** | Scroll-driven scenes, pinning, the day→night journey, SVG path drawing |
| **GSAP SplitText** | Text reveals (mask rise, word stagger), loaded only by the scenes that use it. Text that must be in place at first paint is split on the server instead |
| **Lenis** | Smooth scroll (synced with ScrollTrigger) |
| **Motion** (`motion/react`) | Hover, tap, toggles, star bursts, layout transitions. The phone demo pill's press is CSS instead (§8), so the bar adds no JS before `load` |
| **CSS scroll-driven animations** (`animation-timeline: view()`) | The home sections' heading rise, the marker draw, the floating beads and the testimonial depth. No JS; the final pose is the default, and the animation exists only where motion is allowed and the browser supports it |
| **React Three Fiber + drei** | 3D abacus and journey vehicles |

### Timing tokens
| Token | Value | Use |
|---|---|---|
| `fast` | 150ms | Hover, press |
| `base` | 300ms | Small UI changes |
| `slow` | 600ms | Section reveals |
| `scene` | scroll-scrubbed | Journey scenes |

### Easing tokens
- `ease-out-expo`: `cubic-bezier(0.16, 1, 0.3, 1)`, the default for entrances
- `ease-in-out`: `cubic-bezier(0.65, 0, 0.35, 1)` for bead slides
- Spring (Motion): `{ type: "spring", stiffness: 300, damping: 22 }` for buttons and badges

### Approved effects (taken from our reference reels)
| Effect | Where |
|---|---|
| **Bead-count loader** (0→100) + text orbiting the logo + push reveal | The home page only, on the first visit of a session (sessionStorage), max 2.5s. A session that starts on an inner page, where search results and shared links land, never sees it (docs/PLAN.md, Phase 7, D29) |
| **Mask rise** headings | Every section heading, except the H1s: the home hero's is the page's LCP element, so it is in place at first paint (docs/PLAN.md, Phase 4, D2), and so is each inner page's H1 with the intro under it (Phase 7) |
| **Word stagger** | Hero sub-line |
| **Scramble decode** numbers | Sums, stats, answers; digits shuffle and land on the right answer |
| **Letter bounce** | Kid-facing words only ("Starters!", "You did it!") |
| **Star burst** micro-interaction | Primary buttons on click, badge unlocks |
| **Magnetic buttons** | Primary CTAs, desktop only |
| **Odometer stats** | Students, batches, years, competitions: the stat counts up from 0 as it scrolls into view, each digit that changes rolling up to the next. A column, and the comma on its right, stays blank until the count reaches it, so no leading zero ever shows. The final number is always in the HTML |
| **Infinite gallery** | Student photos and trophies. On the home page a CSS marquee that pauses on hover and focus and has a visible "Pause photos" switch; under reduced motion the photos sit still in wrapped rows. `/gallery` itself does not move: justified rows and a viewer (§9) |
| **Zero-gravity beads** | Gold beads floating in the night sky of the demo call to action (the end of the Journey), drifting and turning with the scroll |
| **Day/night toggle** (sun ↔ moon) | Navbar; switching to night jumps to the Stars |
| **SVG path draw** | The golden path connecting the 8 levels |
| **Flash Anzan mini-game** | "Why abacus": digits flash one at a time, the visitor types the total, and gets a friendly result with a scrambled answer and a star burst. Never more than 3 flashes a second |
| **Marker highlight** | A hand-drawn gold underline that draws in under a key phrase. Two phrases on the home page, no more: "in their heads" and "starts here". At most one on each inner page, under a phrase in an h2, never the H1, which is in place at first paint (docs/PLAN.md, Phase 7, D27) |
| **Carousel depth** | Testimonials: the active card rests at the heading's left edge; the cards beside it are smaller and fainter (and blurred on large screens) |

### Banned
- Scroll-jacking that removes user control (scrubbing is fine, hijacking is not)
- Parallax on body text
- Autoplaying sound
- Animations longer than 1s on UI elements
- Cursor replacement on touch devices

### Accessibility and performance
- **Anything that moves on its own for more than 5 seconds** (a marquee, an auto-advancing carousel) has a visible pause control (WCAG 2.2.2), and stops under reduced motion. **Nothing flashes more than 3 times a second** (WCAG 2.3.1): the Flash Anzan game enforces a minimum gap between numbers in code.
- **`prefers-reduced-motion`:** every scene has a static version. Beads appear in their final positions, text appears without movement, the 3D canvas becomes a still image.
- **Forced colours and larger text:** a control drawn with background colours (the Pause and Slower pace switches, the game's picked speed) names system colours under `forced-colors: active`, its focus ring included (`CanvasText`); cards and tiles keep a transparent outline that forced colours draw, and the testimonials' dimming and blur are off there. Layout that depends on the width of text (the marker phrase, the beads beside JourneyEnd's text) is measured in `rem` and wraps, so it holds when the visitor raises the root text size. A row that must stay one row (the flash card's number tiles) sizes its digits to the row (`cqi`); a text field sets no least width of its own; a twelve-column section's gap is in px, since eleven `rem` gaps outgrow the screen at twice the text size, and so are the carousel's icon buttons and their gaps, three in a row that must fit a phone's column.
- **Scroll scenes and large areas:** animate only `transform` and `opacity` (plus `stroke-dashoffset` for SVG). Scroll-scrubbed tweens use a linear ease.
- **Small UI states** (buttons, links, chips): may transition `color` and `background-color` for 300ms at most (150ms by default). Never transition `outline` or `box-shadow` on `:focus-visible`: the focus ring must appear instantly.
- 3D: `dpr={[1, 1.5]}`, pause rendering when off-screen, lazy-load the canvas after first paint.
- Phones: fewer particles, simpler shaders, no 3D on low-end devices (fallback image).
- Targets: **Lighthouse ≥ 90** on mobile for performance and accessibility, LCP < 2.5s, CLS < 0.1, a steady 60fps.

---

## 7. The Magical Minds Journey (home page centrepiece)

One long scroll, **from the ground to the stars.** Each level is a "station" with a scene, a badge, one
line of copy and the abacus solving a sum of that level's difficulty.

| # | Level | Scene | Sky | Sample sum on the abacus |
|---|---|---|---|---|
| 1 | **Starters** | Child at a starting line | Morning ivory | `3 + 4 = 7` |
| 2 | **Movers** | Running down a path | Light sky | `8 − 5 = 3` |
| 3 | **Riders** | Riding a bicycle | Bright sky | `27 + 15 = 42` |
| 4 | **Racers** | Race car zooming | Late afternoon | `348 + 279 = 627` |
| 5 | **Flyers** | Plane above the clouds | Dusk | `24 × 6 = 144` |
| 6 | **Endeavours** | Rocket launch | Twilight navy | `432 ÷ 8 = 54` |
| 7 | **Achievers** | Orbit, moon in view | Night | Mental sum, abacus fades: `7.5 + 2.75 = 10.25` |
| 8 | **Stars** | Child becomes a star, gold burst, logo forms | Deep night, full stars | `√1764 = 42` |

> ⚠️ The skills and sums per level are **placeholders**. Replace them with the academy's real syllabus.

**Desktop:** pinned scene, the vehicle travels along a golden SVG path that draws as you scroll; the badge pops
with a star burst when each level is reached.
**Phone:** vertical stack, one level per screen height, the vehicle sits above the text, swipe-friendly; the path becomes a vertical line on the left.

Ends with: **"Your child's journey starts here"** → `Book a free demo` + `Login`.

---

## 8. Components

### Buttons
| Variant | Light background | Dark background |
|---|---|---|
| Primary | navy-800 bg, white text | gold bg, navy-950 text |
| Secondary | navy-800 outline | gold outline, gold text |
| Ghost | navy text, underline on hover | white text |

Height 48px minimum (52px on phones). Always `rounded-full`. Visible focus ring: 2px gold on dark, 2px navy-500 on light.

### Navbar
Logo left; links (Home, About, Programs, Competitions, Gallery, Contact) centre; day/night toggle +
**Login** button right. Transparent over the hero, then turns into a blurred glass pill on scroll. On phones: a menu sheet with large tap targets.

**Login** always points to `process.env.NEXT_PUBLIC_PORTAL_URL` (e.g. `http://localhost:3000/login` in dev).

### Sticky demo bar (phones)
Below 768px the floating WhatsApp button becomes a row: a **"Book a free demo"** pill (gold, `rounded-full`, 56px tall) beside the round WhatsApp button, in the same place at the bottom of the screen, so the two never collide. It hides over every CTA zone (the hero, the end of the Journey, the footer, the booking form, and from 1024px the slot where the Journey's progress rail rises into place, so the two never overlap), while the menu is open and while the game's answer field has focus. From 768px only the WhatsApp button shows, and so it does on a screen under 30rem tall (a phone on its side, a page zoomed in): there the pill gives way, so the bar and the navbar never take much of what is left of the screen. The pill's press is CSS (`:active`, the same 0.95 dip as the WhatsApp button's spring), not Motion.

### Cards
Ivory or white, `rounded-2xl`, coloured soft shadow, a gold star accent in one corner. Lift 4px on hover.

### Forms (Book a demo / Contact)
Large inputs (52px), labels always visible (no placeholder-only labels), inline validation,
Cloudflare Turnstile, and a friendly success state with a star burst.

As built on `/contact` (Phase 8c), inside the navy booking slot: ivory inputs with navy text and white labels;
under each field one reserved line for its hint, or its error in gold, bold, in the same place (a red border
marks the field), so a short message never moves what is below it. An empty field says nothing until the form is
sent. While it sends, the button reads "Checking…" then "Sending…", dimmed but not disabled (so it keeps the
focus; a second press does nothing), and a polite live region says the same. A failed send opens a
gold-bordered summary at the top, which takes focus and links to each field; the thank-you ("Thank you,
{first name}!", gold) takes the form's place in the same room, its heading focused and the rest said in the
live region, and bursts the star unless the visitor asks for less motion. Turnstile is the Invisible widget
(no box). A parent outside India is pointed to WhatsApp in the phone's hint. Two columns from 768px.

---

## 9. Pages

| Route | Purpose |
|---|---|
| `/` | Hero (3D abacus), why abacus (a Flash Anzan mini-game), stats, gallery strip, testimonials, **the Journey**, ending in the demo CTA. In that order: the page rises from daylight to night once, and everything before the Journey is on ivory |
| `/about` | Latha's story, teaching approach, online classes twice a week, batches |
| `/programs` | The 8 levels in detail, age guidance, class format |
| `/competitions` | Institute-wide competitions, Sr/Jr categories, past winners |
| `/gallery` | Achievements, trophies, class moments: the intro, then the photos in justified rows (each photo keeps its own shape, every row one height, nothing cropped, no bento), then the demo call. A photo opens in a viewer (a native `<dialog>`: Previous and Next round the ends, the arrow keys, a swipe on a phone, "3 of 12", Escape and focus back to the photo; no slide under reduced motion). The viewer changes no URL and there are no filters (docs/PLAN.md, Phase 7, D28); without JS each photo links to its large picture |
| `/faq` | Parent questions in five groups (classes, levels, competitions, joining, online set-up), each question a native `<details>` with an id for deep links. Every answer is published on its own, only once the academy has signed off its wording (docs/PLAN.md, Phase 7, D31); the fees answer stays unpublished (D33) |
| `/contact` | The booking slot (`#book-demo`: every "Book a free demo" link on the site lands here), then the channels (WhatsApp, phone, email, social links, reply hours) and a way in for students. No map: the classes are online. The slot holds the booking form (Phase 8c) once `/privacy` is published and the form is set up; until then, a WhatsApp message to book, only when the academy has published a number, or an honest line |
| `/privacy`, `/terms` | Plain-language drafts for parents, marked "Draft, under review", needed before the demo form collects anyone's details. Production answers 404 until they are approved (docs/PLAN.md, Phase 7, D32) |

Stats, testimonials and gallery photos are only shown once the academy has supplied real ones, with written permission (docs/PLAN.md, Phase 6): until then production leaves those sections out. There is never an invented testimonial or number on the live site.

The same rule holds on every page (docs/PLAN.md, Phase 7). A page with nothing real on it yet (Gallery, FAQ) says so in a line and points to the demo; production leaves it out of the nav, the footer and the sitemap and asks search engines not to index it (D24). A contact channel (phone, email, WhatsApp, a social profile) shows only once the academy has confirmed it, so there is no WhatsApp button until there is a number (D25). The footer's own demo strip steps aside on `/contact`, where the booking slot is the call, and the footer's legal links (Privacy, Terms) appear only once those pages are approved (D32).

---

## 10. Imagery

- Real photos of students and trophies (with parents' permission). Warm, bright, never stock-looking.
- Illustrations and vehicles: low-poly 3D or flat SVG in the brand palette only.
- Images: `next/image`, AVIF/WebP, explicit sizes, blur placeholders.
- Never use a known character, mascot or copyrighted artwork.

---

## 11. Do / Don't

**Do**
- Make every number on the page "real maths" that the abacus could show
- Keep one focal point per screen
- Test every scene on a 375px-wide phone before calling it done
- Respect reduced motion

**Don't**
- Don't use generic template sections (three identical feature cards with icons)
- Don't put gold text on ivory
- Don't animate everything; leave quiet sections between big scenes
- Don't let a 3D scene be the only place important text lives
