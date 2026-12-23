import type { ReactNode } from "react";
import { Main } from "@/components/layout/Main";
import { Button } from "@/components/ui/Button";
import { PAGES, type PageKey } from "@/content/pages";
import { DEMO_CTA } from "@/content/site";
import { showsStub } from "@/lib/content/site-content";
import { PageIntro } from "./PageIntro";

interface InnerPageProps {
  page: PageKey;
  /** The intro's actions; by default the demo call to action, and `null` for none (the contact page, whose booking slot is the call). */
  actions?: ReactNode;
  /** The page's sections, under the intro (Phase 7b–7d). */
  children?: ReactNode;
}

/**
 * An inner page: its intro from the registry (src/content/pages.ts), then its sections. A page with
 * nothing published shows its stub (D24) in production: the stub's own words and the demo call, nothing
 * else. Its metadata already says `noindex`, and the nav does not link to it.
 */
export function InnerPage({ page, actions, children }: InnerPageProps) {
  const copy: { eyebrow: string; headline: string; intro: string; stubIntro?: string } = PAGES[page];
  const stub = showsStub(page);
  const demo = <Button href={DEMO_CTA.href}>{DEMO_CTA.label}</Button>;
  return (
    <Main className="flex-1" data-page={page} data-stub={stub ? "" : undefined}>
      <PageIntro
        eyebrow={copy.eyebrow}
        headline={copy.headline}
        intro={stub && copy.stubIntro ? copy.stubIntro : copy.intro}
        actions={stub ? demo : actions === undefined ? demo : actions}
      />
      {stub ? null : children}
    </Main>
  );
}
