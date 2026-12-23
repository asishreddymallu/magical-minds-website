import { describe, expect, it } from "vitest";
import type { DemoConfig } from "@/lib/env/parse-demo-env";
import { demoFormGate } from "./form-state";

const CONFIG: DemoConfig = {
  deployment: "local",
  turnstile: { siteKey: "1x00000000000000000000BB", secretKey: "1x0000000000000000000000000000000AA", testKeys: true },
  supabase: null,
  email: null,
};

describe("demoFormGate", () => {
  it("opens the form, with the site key the page renders, when /privacy is served and the settings are there", () => {
    expect(demoFormGate(true, CONFIG)).toEqual({ open: true, siteKey: "1x00000000000000000000BB" });
  });

  it("stays closed without settings, whatever /privacy is", () => {
    expect(demoFormGate(true, null)).toEqual({ open: false, reason: "not-configured" });
    expect(demoFormGate(false, null)).toEqual({ open: false, reason: "not-configured" });
  });

  it("stays closed while /privacy is not published: no form without the notice", () => {
    expect(demoFormGate(false, CONFIG)).toEqual({ open: false, reason: "privacy-not-published" });
  });

  it("never hands the page the secret key", () => {
    expect(JSON.stringify(demoFormGate(true, CONFIG))).not.toContain(CONFIG.turnstile.secretKey);
  });
});
