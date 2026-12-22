"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { NewTabHint } from "@/components/ui/NewTabHint";
import { DEMO_CTA } from "@/content/site";
import { DURATION, SPRING } from "@/lib/motion/tokens";
import { useLoaderActive } from "@/components/loader/loader-state";
import { useMenuState } from "./menu-state";

/**
 * Sections the floating actions must never cover: demo CTAs, the end of the Journey, the booking
 * form, and the footer (which has its own WhatsApp link). Mark them with this attribute.
 */
const CTA_ZONE_SELECTOR = "[data-cta-zone]";

/** The WhatsApp button's press: a quick spring dip. The pill's is the same dip in CSS (globals.css). */
const PRESS = { whileTap: { scale: 0.95 }, transition: SPRING } as const;

interface ZoneState {
  /** The first check has run. Until then the actions stay hidden, so they never flash over a CTA. */
  ready: boolean;
  inZone: boolean;
}

/**
 * Whether any `[data-cta-zone]` element is on screen. Zones come and go with page changes and
 * lazy content, so a MutationObserver (batched to one check per frame) keeps the watched set current.
 */
function useCtaZoneInView(): ZoneState {
  const [state, setState] = useState<ZoneState>({ ready: false, inZone: false });

  useEffect(() => {
    const watched = new Set<Element>();
    const onScreen = new Set<Element>();

    const report = () => {
      const inZone = onScreen.size > 0;
      setState((previous) => (previous.ready && previous.inZone === inZone ? previous : { ready: true, inZone }));
    };

    const intersections = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) onScreen.add(entry.target);
        else onScreen.delete(entry.target);
      }
      report();
    });

    const syncZones = () => {
      const zones = new Set(document.querySelectorAll(CTA_ZONE_SELECTOR));
      for (const zone of zones) {
        if (watched.has(zone)) continue;
        watched.add(zone);
        intersections.observe(zone);
      }
      for (const zone of watched) {
        if (zones.has(zone)) continue;
        watched.delete(zone);
        onScreen.delete(zone);
        intersections.unobserve(zone);
      }
      report();
    };

    let frame = requestAnimationFrame(syncZones);
    const mutations = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(syncZones);
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(frame);
      mutations.disconnect();
      intersections.disconnect();
    };
  }, []);

  return state;
}

function ChatIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="size-7 shrink-0">
      <path d="M12 2.5a9.5 9.5 0 0 0-8.1 14.4L2.5 21.5l4.8-1.3A9.5 9.5 0 1 0 12 2.5Z" className="fill-navy-950" />
      <path
        d="M8.6 7.6c-.6.9-.2 2.5 1.5 4.5s3.6 2.7 4.8 2.2l.9-1.2-2-1.6-.8.7c-.7-.3-1.5-1-1.9-1.8l.7-.8-1.5-2.1Z"
        className="fill-gold"
      />
    </svg>
  );
}

/**
 * The floating actions, bottom-right (DESIGN.md §8, docs/PLAN.md D15; styles in globals.css). On
 * phones a "Book a free demo" pill beside the round WhatsApp button; from 768px, and on a screen under
 * 30rem tall, the WhatsApp button alone (with its label from 768px). The pill is a plain Link: its
 * press is CSS, so it adds no JS before `load`. Brand colours only (DESIGN.md §2). They hide while the
 * mobile menu is open, while a CTA zone is on screen, while the first-visit loader shows (they then
 * appear as the loader slides away) and while the flash game's answer field has focus (flash-game.css).
 * Without a confirmed WhatsApp number (docs/PLAN.md, Phase 7, D25) only the pill is drawn, so from 768px
 * nothing shows.
 */
export function FloatingActions({ whatsappUrl }: { whatsappUrl?: string }) {
  const { open: menuOpen } = useMenuState();
  const { ready, inZone } = useCtaZoneInView();
  const loaderActive = useLoaderActive();
  const visible = ready && !inZone && !menuOpen && !loaderActive;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="floating"
          data-floating-actions
          initial={{ opacity: 0, scale: 0.8, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.8, transition: { duration: DURATION.fast } }}
          transition={SPRING}
          className="floating-actions"
        >
          <Link href={DEMO_CTA.href} className="floating-action floating-demo">
            {DEMO_CTA.label}
          </Link>
          {whatsappUrl ? (
            <motion.a
              {...PRESS}
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-whatsapp-button
              className="floating-action"
            >
              <ChatIcon />
              {/* Icon only on phones; the link's name is still this text, plus the new-tab hint. */}
              <span className="sr-only md:not-sr-only">Chat on WhatsApp</span>
              <NewTabHint />
            </motion.a>
          ) : null}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
