import { describe, expect, it } from "vitest";
import { robotsRules, sitemapEntries } from "./crawl";

const SITE = "https://magicalminds.example";

describe("robotsRules", () => {
  it("lets crawlers in on the live site, keeps them out of /dev/ and names the sitemap", () => {
    expect(robotsRules(true, SITE)).toEqual({
      rules: [{ userAgent: "*", allow: "/", disallow: "/dev/" }],
      sitemap: "https://magicalminds.example/sitemap.xml",
    });
  });

  it("keeps every crawler out of a preview or local build", () => {
    expect(robotsRules(false, SITE)).toEqual({ rules: [{ userAgent: "*", disallow: "/" }] });
  });
});

describe("sitemapEntries (D24)", () => {
  it("lists the full and partial pages as absolute URLs, in order, and leaves out the stubs", () => {
    const entries = sitemapEntries(
      [
        { path: "/", status: "partial" },
        { path: "/gallery", status: "stub" },
        { path: "/about", status: "full" },
      ],
      SITE,
    );

    expect(entries).toEqual([{ url: "https://magicalminds.example/" }, { url: "https://magicalminds.example/about" }]);
  });
});
