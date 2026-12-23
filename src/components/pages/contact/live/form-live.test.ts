// @vitest-environment jsdom
/**
 * The booking form's lazy chunk (docs/PLAN.md, Phase 8c, D44): Turnstile's script added once and only when
 * asked for, the widget rendered Invisible with the action the server checks, and the token: handed over,
 * waited for, given up on (D39), spent, and taken away with the widget. Cloudflare's API is a fake here.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TurnstileApi } from "./form-live";

type Options = Record<string, unknown> & {
  callback: (token: string) => void;
  "expired-callback": () => void;
  "error-callback": (code: string) => boolean;
};

/** A Turnstile that records what it is asked, and lets the test play Cloudflare's part. */
function fakeTurnstile() {
  const rendered: Options[] = [];
  const api: TurnstileApi = {
    render: vi.fn((_container: HTMLElement, options: Record<string, unknown>) => {
      rendered.push(options as Options);
      return "widget-1";
    }),
    reset: vi.fn(),
    remove: vi.fn(),
  };
  return { api, rendered, options: () => rendered[0] };
}

type Page = Window & { turnstile?: TurnstileApi; mmTurnstileReady?: () => void };
const page = () => window as Page;
const scripts = () => [...document.head.querySelectorAll("script")];

/** The module afresh each time: it keeps the script's promise for the page. */
const load = () => import("./form-live");

/** Plays the script arriving: the API appears and the onload callback runs. */
function scriptArrives(api: TurnstileApi) {
  page().turnstile = api;
  page().mmTurnstileReady?.();
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  vi.resetModules();
  delete page().turnstile;
  delete page().mmTurnstileReady;
  document.head.replaceChildren();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("loadTurnstile", () => {
  it("adds Cloudflare's script once, rendered by hand, and resolves when it calls back", async () => {
    const { loadTurnstile, TURNSTILE_SCRIPT } = await load();
    const { api } = fakeTurnstile();
    const first = loadTurnstile();
    const second = loadTurnstile();

    expect(scripts()).toHaveLength(1);
    expect(scripts()[0].src).toBe(`${TURNSTILE_SCRIPT}?render=explicit&onload=mmTurnstileReady`);
    expect(scripts()[0].async).toBe(true);
    scriptArrives(api);
    await expect(first).resolves.toBe(api);
    await expect(second).resolves.toBe(api);
  });

  it("reuses an API already on the page", async () => {
    const { loadTurnstile } = await load();
    const { api } = fakeTurnstile();
    page().turnstile = api;

    await expect(loadTurnstile()).resolves.toBe(api);
    expect(scripts()).toHaveLength(0);
  });

  it("fails when the script calls back without its API", async () => {
    const { loadTurnstile } = await load();
    const loading = loadTurnstile();
    page().mmTurnstileReady?.();

    await expect(loading).rejects.toThrow("without its API");
  });

  it("fails when the script does not load, takes it away, and tries afresh next time", async () => {
    const { loadTurnstile } = await load();
    const loading = loadTurnstile();
    scripts()[0].dispatchEvent(new Event("error"));

    await expect(loading).rejects.toThrow("did not load");
    expect(scripts()).toHaveLength(0);
    void loadTurnstile().catch(() => undefined);
    expect(scripts()).toHaveLength(1);
  });
});

describe("setupFormLive", () => {
  async function setUp(wait?: number) {
    const { setupFormLive } = await load();
    const turnstile = fakeTurnstile();
    const report = vi.fn();
    const widget = document.createElement("div");
    const live = setupFormLive({ widget, siteKey: "site-key", report, wait });
    return { live, turnstile, report, widget };
  }

  it("renders the Invisible widget with the action the server checks, and no hidden input of its own", async () => {
    const { turnstile, widget } = await setUp();
    scriptArrives(turnstile.api);
    await flush();

    expect(turnstile.api.render).toHaveBeenCalledWith(widget, expect.objectContaining({ sitekey: "site-key", action: "book_demo" }));
    expect(turnstile.options()).toMatchObject({ "response-field": false, "refresh-expired": "auto" });
  });

  it("checks with the schema: nothing for a good form, each field's code for a bad one", async () => {
    const { live } = await setUp();

    expect(live.validate({ name: "Asha Rao", phone: "98765 43210", age: "7-8", time: "", consent: "yes" })).toEqual({});
    expect(live.validate({ name: "", phone: "12345", age: "", time: "", consent: "" })).toMatchObject({
      name: "missing",
      phone: "not-indian-mobile",
      age: "missing",
      consent: "missing",
    });
  });

  it("hands over the token once Turnstile gives it, to a request already waiting and to the next", async () => {
    const { live, turnstile } = await setUp();
    scriptArrives(turnstile.api);
    await flush();
    const waiting = live.token();
    turnstile.options().callback("token-1");

    await expect(waiting).resolves.toBe("token-1");
    await expect(live.token()).resolves.toBe("token-1");
  });

  it("gives up waiting after its time, and the request goes without a token (D39)", async () => {
    vi.useFakeTimers();
    const { live, turnstile } = await setUp(1000);
    scriptArrives(turnstile.api);
    const waiting = live.token();
    let settled = false;
    void waiting.then(() => (settled = true));
    await vi.advanceTimersByTimeAsync(999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    await expect(waiting).resolves.toBeNull();
  });

  it("spends the token: the next request waits for a fresh one, and the widget is reset", async () => {
    const { live, turnstile } = await setUp();
    scriptArrives(turnstile.api);
    await flush();
    turnstile.options().callback("token-1");
    live.refresh();
    await flush();

    expect(turnstile.api.reset).toHaveBeenCalledWith("widget-1");
    const next = live.token();
    turnstile.options().callback("token-2");
    await expect(next).resolves.toBe("token-2");
  });

  it("forgets an expired token", async () => {
    vi.useFakeTimers();
    const { live, turnstile } = await setUp(50);
    scriptArrives(turnstile.api);
    await vi.advanceTimersByTimeAsync(0);
    turnstile.options().callback("token-1");
    turnstile.options()["expired-callback"]();
    const next = live.token();
    await vi.advanceTimersByTimeAsync(50);

    await expect(next).resolves.toBeNull();
  });

  it("reports a widget error, answers waiting requests at once, and claims the error as handled", async () => {
    const { live, turnstile, report } = await setUp();
    scriptArrives(turnstile.api);
    await flush();
    const waiting = live.token();

    expect(turnstile.options()["error-callback"]("300030")).toBe(true);
    await expect(waiting).resolves.toBeNull();
    await expect(live.token()).resolves.toBeNull();
    expect(report).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining("300030") }));

    // Turnstile retried and passed: tokens flow again.
    turnstile.options().callback("token-3");
    await expect(live.token()).resolves.toBe("token-3");
  });

  it("goes without a token at once, and reports it, when the script cannot load", async () => {
    const { live, report } = await setUp();
    const waiting = live.token();
    scripts()[0].dispatchEvent(new Event("error"));

    await expect(waiting).resolves.toBeNull();
    await expect(live.token()).resolves.toBeNull();
    expect(report).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining("did not load") }));
  });

  it("takes the widget away, and answers anyone waiting", async () => {
    const { live, turnstile } = await setUp();
    scriptArrives(turnstile.api);
    await flush();
    const waiting = live.token();
    live.undo();
    await flush();

    await expect(waiting).resolves.toBeNull();
    expect(turnstile.api.remove).toHaveBeenCalledWith("widget-1");
  });

  it("leaves no timer behind when the token comes before the wait is up", async () => {
    vi.useFakeTimers();
    const { live, turnstile } = await setUp(1000);
    scriptArrives(turnstile.api);
    await vi.advanceTimersByTimeAsync(0);
    const waiting = live.token();
    turnstile.options().callback("token-1");

    await expect(waiting).resolves.toBe("token-1");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("resets no widget once it was taken away", async () => {
    const { live, turnstile } = await setUp();
    scriptArrives(turnstile.api);
    await flush();
    live.undo();
    live.refresh();
    await flush();

    expect(turnstile.api.remove).toHaveBeenCalledWith("widget-1");
    expect(turnstile.api.reset).not.toHaveBeenCalled();
  });

  it("resets and removes nothing when Turnstile rendered no widget", async () => {
    const { live, turnstile } = await setUp();
    turnstile.api.render = vi.fn(() => undefined);
    scriptArrives(turnstile.api);
    await flush();
    live.refresh();
    live.undo();
    await flush();

    expect(turnstile.api.reset).not.toHaveBeenCalled();
    expect(turnstile.api.remove).not.toHaveBeenCalled();
  });

  it("renders nothing when it was taken away before the script came", async () => {
    const { live, turnstile } = await setUp();
    live.undo();
    scriptArrives(turnstile.api);
    await flush();

    expect(turnstile.api.render).not.toHaveBeenCalled();
    await expect(live.token()).resolves.toBeNull();
  });
});
