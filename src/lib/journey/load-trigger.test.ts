import { describe, expect, it } from "vitest";
import {
  isJourneyHash,
  shouldLoadHomeLive,
  shouldLoadJourney,
  type HomeLiveLoadSignals,
  type JourneyLoadSignals,
} from "./load-trigger";

const NORMAL: JourneyLoadSignals = {
  reducedMotion: false,
  loaderActive: false,
  pageLoaded: true,
  near: true,
  landedInJourney: false,
};

describe("shouldLoadJourney", () => {
  it.each<[string, Partial<JourneyLoadSignals>, boolean]>([
    ["after load, with the Journey within a screen", {}, true],
    ["not before load on a normal landing", { pageLoaded: false }, false],
    ["not while the Journey is further than a screen away", { near: false }, false],
    ["not before load and far away", { pageLoaded: false, near: false }, false],
    ["at once on a landing inside the Journey, before load", { landedInJourney: true, pageLoaded: false, near: false }, true],
    ["at once on a landing inside the Journey, after load", { landedInJourney: true }, true],
    ["never behind the first-visit loader", { loaderActive: true }, false],
    ["never behind the loader, even on a landing inside the Journey", { loaderActive: true, landedInJourney: true }, false],
    ["never with reduced motion", { reducedMotion: true }, false],
    ["never with reduced motion, even on a landing inside the Journey", { reducedMotion: true, landedInJourney: true }, false],
  ])("%s", (_name, signals, expected) => {
    expect(shouldLoadJourney({ ...NORMAL, ...signals })).toBe(expected);
  });
});

describe("shouldLoadHomeLive", () => {
  const NEAR_AFTER_LOAD: HomeLiveLoadSignals = { loaderActive: false, pageLoaded: true, near: true, engaged: false };

  it.each<[string, Partial<HomeLiveLoadSignals>, boolean]>([
    ["after load, with a section within a screen", {}, true],
    ["not before load on a normal landing", { pageLoaded: false }, false],
    ["not while every section is further than a screen away", { near: false }, false],
    ["at once on focus or a pointer inside a section, before load", { engaged: true, pageLoaded: false, near: false }, true],
    ["at once on focus or a pointer inside a section, after load", { engaged: true, near: false }, true],
    ["never behind the first-visit loader", { loaderActive: true }, false],
    ["never behind the loader, even with focus inside a section", { loaderActive: true, engaged: true }, false],
  ])("%s", (_name, signals, expected) => {
    expect(shouldLoadHomeLive({ ...NEAR_AFTER_LOAD, ...signals })).toBe(expected);
  });
});

describe("isJourneyHash", () => {
  const inJourney = (id: string) => ["journey", "riders", "stars", "journey-end", "ünïcode"].includes(id);

  it("is true for the Journey, a level and the Journey's end", () => {
    expect(isJourneyHash("#journey", inJourney)).toBe(true);
    expect(isJourneyHash("#riders", inJourney)).toBe(true);
    expect(isJourneyHash("#stars", inJourney)).toBe(true);
    expect(isJourneyHash("#journey-end", inJourney)).toBe(true);
  });

  it("is false for anything else, and for no hash at all", () => {
    expect(isJourneyHash("#main", inJourney)).toBe(false);
    expect(isJourneyHash("#", inJourney)).toBe(false);
    expect(isJourneyHash("", inJourney)).toBe(false);
  });

  it("reads an encoded id, and treats one that cannot be decoded as no id", () => {
    expect(isJourneyHash("#%C3%BCn%C3%AFcode", inJourney)).toBe(true);
    expect(isJourneyHash("#%E0%A4%A", inJourney)).toBe(false);
  });
});
