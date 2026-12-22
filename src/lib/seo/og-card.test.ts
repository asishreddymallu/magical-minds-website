import { describe, expect, it } from "vitest";
import { escapeHtml, fingerprint, OG_SIZE, ogAlt, ogCardHtml, ogImageUrl } from "./og-card";

const ASSETS = { outfitSemiBold: "U0VNSQ==", outfitExtraBold: "RVhUUkE=", logo: "TE9HTw==" };
const ABOUT = { eyebrow: "About us", headline: "Every class, taught by Latha" };

describe("fingerprint", () => {
  it("is FNV-1a over the text, 8 hex digits", () => {
    expect(fingerprint("")).toBe("811c9dc5");
    expect(fingerprint("a")).toBe("e40c292c");
    expect(fingerprint("foobar")).toBe("bf9cf968");
  });
});

describe("ogImageUrl", () => {
  it("names the card for its page, under /og, with the fingerprint of its eyebrow and headline", () => {
    expect(ogImageUrl("/about", ABOUT)).toBe(`/og/about-${fingerprint("About us\nEvery class, taught by Latha")}.png`);
    expect(ogImageUrl("/", ABOUT)).toMatch(/^\/og\/home-[0-9a-f]{8}\.png$/);
    expect(ogImageUrl("/legal/privacy", ABOUT)).toMatch(/^\/og\/legal-privacy-[0-9a-f]{8}\.png$/);
  });

  it("changes when either the eyebrow or the headline does, so a stale card is a missing file", () => {
    const url = ogImageUrl("/about", ABOUT);
    expect(ogImageUrl("/about", { ...ABOUT, eyebrow: "About" })).not.toBe(url);
    expect(ogImageUrl("/about", { ...ABOUT, headline: "Every class, by Latha" })).not.toBe(url);
  });
});

describe("ogAlt", () => {
  it("says what the card shows, with its eyebrow and headline word for word", () => {
    expect(ogAlt(ABOUT)).toBe(
      'About us: "Every class, taught by Latha", with the Magical Minds Abacus Academy logo, on a starry night sky',
    );
  });
});

describe("escapeHtml", () => {
  it("escapes the five characters HTML treats specially", () => {
    expect(escapeHtml(`Tom & Jerry's <b>"best"</b>`)).toBe("Tom &amp; Jerry&#39;s &lt;b&gt;&quot;best&quot;&lt;/b&gt;");
  });

  it("leaves plain words alone", () => {
    expect(escapeHtml("Say hello")).toBe("Say hello");
  });
});

describe("ogCardHtml", () => {
  it("is a whole document at the preview's size, with the copy, the academy's name, both fonts and the logo", () => {
    const html = ogCardHtml(ABOUT, ASSETS);

    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain(`width: ${OG_SIZE.width}px; height: ${OG_SIZE.height}px`);
    expect(html).toContain('<div class="eyebrow">About us</div>');
    expect(html).toContain('<div class="headline">Every class, taught by Latha</div>');
    expect(html).toContain('<div class="site">Magical Minds Abacus Academy</div>');
    expect(html).toContain("font-weight: 600; src: url(data:font/woff;base64,U0VNSQ==)");
    expect(html).toContain("font-weight: 800; src: url(data:font/woff;base64,RVhUUkE=)");
    expect(html).toContain('src="data:image/png;base64,TE9HTw==" alt=""');
  });

  it("draws the five stars of the night sky, one of them red", () => {
    const html = ogCardHtml(ABOUT, ASSETS);

    expect(html.match(/<svg /g)).toHaveLength(5);
    expect(html.match(/fill="#e5231b"/g)).toHaveLength(1);
  });

  it("escapes the copy, so a headline is shown as written and never read as markup", () => {
    const html = ogCardHtml({ eyebrow: "Q&A", headline: "<script>1 < 2</script>" }, ASSETS);

    expect(html).toContain('<div class="eyebrow">Q&amp;A</div>');
    expect(html).toContain('<div class="headline">&lt;script&gt;1 &lt; 2&lt;/script&gt;</div>');
    expect(html).not.toContain("<script>");
  });
});
