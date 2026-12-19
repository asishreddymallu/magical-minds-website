import type { Metadata } from "next";
import Image from "next/image";
import { MotionCheck } from "@/components/dev/MotionCheck";
import { Main } from "@/components/layout/Main";
import { publicEnv } from "@/lib/env/public-env";

/*
 * TEMPORARY Phase 1 page: a preview of the design foundations (tokens, fonts, motion).
 * Replaced by the real home page in Phase 4.
 */

export const metadata: Metadata = {
  title: "Design foundations (preview)",
  robots: { index: false, follow: false },
};

const SWATCH_GROUPS = [
  { name: "Navy", tokens: ["navy-950", "navy-900", "navy-800", "navy-700", "navy-500", "navy-200", "navy-50"] },
  { name: "Magic and accent", tokens: ["gold", "gold-soft", "red"] },
  { name: "Daylight and text", tokens: ["ivory", "white", "ink"] },
] as const;

const JOURNEY_STOPS = ["ivory", "sky", "dusk", "navy-800", "navy-950"] as const;

const TYPE_SCALE = [
  { token: "display", className: "font-display text-display font-extrabold text-navy-800", sample: "Magic" },
  { token: "h1", className: "font-display text-h1 font-bold text-navy-800", sample: "From the ground to the stars" },
  { token: "h2", className: "font-display text-h2 font-bold text-navy-800", sample: "Your child's journey" },
  { token: "h3", className: "font-display text-h3 font-semibold text-navy-800", sample: "Eight levels, one path" },
  { token: "body-lg", className: "text-body-lg", sample: "Short sentences. Warm, confident, simple English." },
  { token: "body", className: "text-body", sample: "Body text is 17px and never smaller than 16px on phones." },
  { token: "small", className: "text-small", sample: "Small print for captions and labels." },
] as const;

const swatchStyle = (token: string) => ({ backgroundColor: `var(--color-${token})` });

export default function FoundationsPreview() {
  return (
    <Main>
      <section className="page-container py-24 md:py-32">
        <Image src="/brand/logo.png" alt="Magical Minds Abacus Academy" width={96} height={96} preload />
        <p className="mt-8 text-small font-bold tracking-wide text-navy-500 uppercase">
          Phase 1 · Design foundations
        </p>
        <h1 className="mt-3 max-w-4xl text-display font-extrabold">Maths feels like magic.</h1>
        <p className="mt-6 max-w-2xl text-body-lg">
          Colours, fonts, spacing and motion from DESIGN.md, wired up and ready for the real pages.
        </p>
        <a
          href={publicEnv.NEXT_PUBLIC_PORTAL_URL}
          className="mt-10 inline-flex h-13 items-center rounded-full bg-navy-800 px-8 font-bold text-white ui-transition hover:bg-navy-700 md:h-12"
        >
          Login
        </a>
      </section>

      <section aria-labelledby="colour-heading" className="page-container py-24 md:py-32">
        <h2 id="colour-heading" className="text-h2">Colour</h2>
        <div className="mt-10 grid gap-10">
          {SWATCH_GROUPS.map((group) => (
            <div key={group.name}>
              <h3 className="text-h3">{group.name}</h3>
              <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
                {group.tokens.map((token) => (
                  <li key={token} className="rounded-2xl bg-white p-2 shadow-soft">
                    <span className="block h-16 rounded-xl" style={swatchStyle(token)} />
                    <code className="mt-2 block px-1 text-small">{token}</code>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <h3 className="mt-12 text-h3">Journey sky, day to night</h3>
        <div
          className="mt-4 h-20 rounded-3xl shadow-soft"
          style={{
            backgroundImage: `linear-gradient(to right, ${JOURNEY_STOPS.map((stop) => `var(--color-${stop})`).join(", ")})`,
          }}
        />
        <ol className="mt-3 flex justify-between text-small">
          {JOURNEY_STOPS.map((stop) => (
            <li key={stop}>{stop}</li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="type-heading" className="page-container py-24 md:py-32">
        <h2 id="type-heading" className="text-h2">Type</h2>
        <dl className="mt-10 grid gap-8">
          {TYPE_SCALE.map((row) => (
            <div key={row.token} className="grid gap-2 border-t border-navy-50 pt-6 md:grid-cols-[8rem_1fr]">
              <dt>
                <code className="text-small text-navy-500">{row.token}</code>
              </dt>
              <dd className={row.className}>{row.sample}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-10">
          Numbers in animations use Outfit with tabular digits:{" "}
          <span className="numerals text-h3 text-navy-800">348 + 279 = 627</span>
        </p>
      </section>

      <section aria-labelledby="motion-heading" className="page-container py-24 md:py-32">
        <h2 id="motion-heading" className="text-h2">Motion</h2>
        <div className="mt-10">
          <MotionCheck />
        </div>
      </section>

      <section
        data-surface="dark"
        data-cta-zone
        aria-labelledby="night-heading"
        className="bg-navy-950 py-24 md:py-32"
      >
        <div className="page-container">
          <h2 id="night-heading" className="text-h2">
            Night sky <span className="text-gold">and gold</span>
          </h2>
          <p className="mt-4 max-w-2xl text-navy-200">
            On dark backgrounds, gold is the magic colour and the focus ring turns gold.
          </p>
          <div className="mt-10 flex flex-wrap gap-4">
            <a
              href={publicEnv.NEXT_PUBLIC_PORTAL_URL}
              className="inline-flex h-13 items-center rounded-full bg-gold px-8 font-bold text-navy-950 shadow-glow md:h-12"
            >
              Login
            </a>
            <a
              href="#colour-heading"
              className="inline-flex h-13 items-center rounded-full border-2 border-gold px-8 font-bold text-gold md:h-12"
            >
              Back to colours
            </a>
          </div>
        </div>
      </section>
    </Main>
  );
}
