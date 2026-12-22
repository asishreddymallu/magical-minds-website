import { describe, expect, it } from "vitest";
import { documentTitle, OG_LOCALE, ogImages, pageMetadata } from "./metadata";
import { ogAlt, ogImageUrl } from "./og-card";

const SITE = "Magical Minds Abacus Academy";
const ABOUT = {
  path: "/about",
  title: "About",
  description: "Run by Latha, who teaches every class herself.",
  eyebrow: "About us",
  headline: "Every class, taught by Latha",
};
const HOME = {
  path: "/",
  title: "Online abacus classes for kids",
  description: "Maths feels like magic.",
  eyebrow: "Magical Minds Abacus Academy",
  headline: "Maths feels like magic.",
};

describe("documentTitle", () => {
  it("puts the page first and the academy after, as the layout's template does", () => {
    expect(documentTitle(ABOUT, SITE)).toBe("About | Magical Minds Abacus Academy");
  });

  it("puts the academy first on the home page", () => {
    expect(documentTitle(HOME, SITE)).toBe("Magical Minds Abacus Academy: online abacus classes for kids");
  });
});

describe("ogImages", () => {
  it("names the page's own card, fingerprinted with its words, with its size, type and alt text", () => {
    expect(ogImages(ABOUT)).toEqual([
      { url: ogImageUrl("/about", ABOUT), width: 1200, height: 630, type: "image/png", alt: ogAlt(ABOUT) },
    ]);
  });
});

describe("pageMetadata", () => {
  it("gives an inner page its title for the template, description, canonical link and previews", () => {
    const metadata = pageMetadata(ABOUT, "full", SITE);

    expect(metadata.title).toBe("About");
    expect(metadata.description).toBe(ABOUT.description);
    expect(metadata.alternates).toEqual({ canonical: "/about" });
    expect(metadata.openGraph).toEqual({
      type: "website",
      siteName: SITE,
      locale: OG_LOCALE,
      url: "/about",
      title: "About | Magical Minds Abacus Academy",
      description: ABOUT.description,
      images: ogImages(ABOUT),
    });
    expect(metadata.twitter).toEqual({
      card: "summary_large_image",
      title: "About | Magical Minds Abacus Academy",
      description: ABOUT.description,
    });
    expect(metadata.robots).toBeUndefined();
  });

  it("gives the home page an absolute title", () => {
    expect(pageMetadata(HOME, "partial", SITE).title).toEqual({ absolute: documentTitle(HOME, SITE) });
  });

  it("asks search engines not to index a stub, while its links may be followed (D24)", () => {
    expect(pageMetadata(ABOUT, "stub", SITE).robots).toEqual({ index: false, follow: true });
  });
});
