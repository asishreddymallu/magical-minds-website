// @vitest-environment jsdom
/**
 * The booking form's island (docs/PLAN.md, Phase 8c), with scripts: what it draws, how it checks a field the
 * parent leaves, what a submission sends, and how it answers each outcome. The lazy chunk (Turnstile and the
 * schema) is a fake here that checks with the real schema; the chunk itself is form-live.test.ts. Without
 * JavaScript, and against the real action and widget: tests/e2e/demo-form.spec.ts.
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_FORM_COPY } from "@/content/demo-form";
import { parseDemoForm } from "@/lib/demo/schema";
import type { DemoAction, DemoFormState } from "@/lib/demo/state";
import type { FormLive } from "./live/form-live";
import { BookDemoForm } from "./BookDemoForm";

const live = vi.hoisted(() => ({ current: null as FormLive | null, setup: vi.fn() }));
const burst = vi.hoisted(() => vi.fn());

vi.mock("./live/form-live", () => ({
  setupFormLive: (options: unknown) => {
    live.setup(options);
    return live.current;
  },
}));
vi.mock("./live/thank-you-burst", () => ({ burstFrom: burst }));

const WHATSAPP = "https://wa.me/911234567890?text=Hi";

/** A lazy chunk that checks with the real schema and hands over `token`. */
function fakeLive(token: () => Promise<string | null> = async () => "test-token"): FormLive {
  return {
    validate: (input) => {
      const result = parseDemoForm(input);
      return result.ok ? {} : result.errors;
    },
    token: vi.fn(token),
    refresh: vi.fn(),
    undo: vi.fn(),
  };
}

function draw(action: DemoAction, { whatsApp = true } = {}) {
  const view = render(
    <BookDemoForm
      action={action}
      siteKey="site-key"
      whatsappUrl={whatsApp ? WHATSAPP : undefined}
      privacyHref="/privacy"
      copy={DEMO_FORM_COPY}
      star={<svg data-star="">{/* the page's Star */}</svg>}
    />,
  );
  const form = view.container.querySelector("form")!;
  return { ...view, form };
}

const field = (id: string) => document.getElementById(id) as HTMLInputElement;

/** Fills the form as a parent would, all of it valid. */
function fillValid() {
  fireEvent.change(field("demo-name"), { target: { value: "Asha Rao" } });
  fireEvent.change(field("demo-phone"), { target: { value: "98765 43210" } });
  fireEvent.change(field("demo-age"), { target: { value: "7-8" } });
  fireEvent.click(field("demo-time-evening"));
  fireEvent.click(field("demo-consent"));
}

/** Focus in the form (which brings the chunk), then submits it. */
async function submit(form: HTMLFormElement) {
  field("demo-name").focus();
  await act(async () => {
    fireEvent.submit(form);
  });
}

const sent = (firstName = "Asha", dryRun = false): DemoFormState => ({ status: "sent", firstName, dryRun });

beforeEach(() => {
  live.current = fakeLive();
  live.setup.mockClear();
  burst.mockClear();
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query }));
  vi.stubGlobal("reportError", vi.fn());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("BookDemoForm, as drawn", () => {
  it("labels every field, links each control to the line under it, and asks the browser for what it can check", () => {
    draw(vi.fn());

    for (const [id, label] of [
      ["demo-name", DEMO_FORM_COPY.fields.name.label],
      ["demo-phone", DEMO_FORM_COPY.fields.phone.label],
      ["demo-age", DEMO_FORM_COPY.fields.age.label],
    ] as const) {
      const control = screen.getByLabelText(label);
      expect(control.id).toBe(id);
      expect(control.hasAttribute("required")).toBe(true);
      expect(document.getElementById(control.getAttribute("aria-describedby")!)).not.toBeNull();
    }
    expect(field("demo-phone").getAttribute("pattern")).toBeTruthy();
    expect(field("demo-phone").getAttribute("type")).toBe("tel");
    expect(field("demo-name").getAttribute("autocomplete")).toBe("name");
    expect(screen.getByRole("group", { name: /Best time to reach you/ })).toBeTruthy();
    expect(screen.getAllByRole("radio")).toHaveLength(DEMO_FORM_COPY.times.length);
    expect(field("demo-consent").getAttribute("aria-describedby")).toBe("demo-consent-message");
  });

  it("links the consent box to the privacy notice, in a new tab that says so", () => {
    draw(vi.fn());
    const link = screen.getByRole("link", { name: /privacy notice/ });

    expect(link.getAttribute("href")).toBe("/privacy");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.textContent).toContain("opens in a new tab");
  });

  it("points a parent outside India to WhatsApp in the phone's hint, only once WhatsApp is published (D35)", () => {
    draw(vi.fn());
    const hint = document.getElementById("demo-phone-message")!;
    expect(within(hint).getByRole("link", { name: /Message us on WhatsApp/ }).getAttribute("href")).toBe(WHATSAPP);
    cleanup();

    draw(vi.fn(), { whatsApp: false });
    expect(within(document.getElementById("demo-phone-message")!).queryByRole("link")).toBeNull();
  });

  it("hides the honeypot from people: off screen, inert (out of reach and of screen readers), out of the tab order", () => {
    draw(vi.fn());
    const trap = field("demo-extra");

    expect(trap.getAttribute("name")).toBe("mm_extra");
    expect(trap.tabIndex).toBe(-1);
    expect(trap.closest("[inert]")).not.toBeNull();
  });

  it("turns the browser's own messages off once scripts run, and brings the chunk only on the first focus", async () => {
    const { form } = draw(vi.fn());

    expect(form.noValidate).toBe(true);
    expect(live.setup).not.toHaveBeenCalled();
    field("demo-phone").focus();
    await waitFor(() => expect(live.setup).toHaveBeenCalledTimes(1));
    expect(live.setup.mock.calls[0][0]).toMatchObject({ siteKey: "site-key" });
  });
});

describe("BookDemoForm, checking as the parent goes", () => {
  it("says nothing about an empty field the parent only passed through", async () => {
    draw(vi.fn());
    field("demo-name").focus();
    await waitFor(() => expect(live.setup).toHaveBeenCalled());
    field("demo-phone").focus();

    expect(field("demo-name").getAttribute("aria-invalid")).toBeNull();
    expect(document.getElementById("demo-name-message")!.textContent).toBe("");
  });

  it("says what is wrong as the parent leaves a field, and clears it as they fix it", async () => {
    draw(vi.fn());
    field("demo-name").focus();
    await waitFor(() => expect(live.setup).toHaveBeenCalled());
    fireEvent.change(field("demo-name"), { target: { value: "A" } });
    // Typing alone says nothing new.
    expect(field("demo-name").getAttribute("aria-invalid")).toBeNull();
    field("demo-phone").focus();

    await waitFor(() => expect(field("demo-name").getAttribute("aria-invalid")).toBe("true"));
    expect(document.getElementById("demo-name-message")!.textContent).toBe(DEMO_FORM_COPY.errors.name["too-short"]);
    expect(document.getElementById("demo-name-message")!.hasAttribute("data-error")).toBe(true);

    fireEvent.change(field("demo-name"), { target: { value: "Asha" } });
    await waitFor(() => expect(field("demo-name").getAttribute("aria-invalid")).toBeNull());
  });
});

describe("BookDemoForm, on submit", () => {
  it("opens a focused summary of what needs a look, linking to each field, and sends nothing", async () => {
    const action = vi.fn();
    const { form } = draw(action);
    await submit(form);

    const summary = await screen.findByRole("link", { name: DEMO_FORM_COPY.errors.name.missing });
    expect(document.activeElement?.id).toBe("demo-summary");
    expect(document.getElementById("demo-summary")!.getAttribute("role")).toBe("group");
    expect(document.getElementById("demo-summary")!.getAttribute("aria-labelledby")).toBe("demo-summary-title");
    expect(within(document.getElementById("demo-summary")!).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "#demo-name",
      "#demo-phone",
      "#demo-age",
      "#demo-consent",
    ]);
    for (const id of ["demo-name", "demo-phone", "demo-age", "demo-consent"]) expect(field(id).getAttribute("aria-invalid")).toBe("true");
    expect(action).not.toHaveBeenCalled();

    fireEvent.click(summary);
    expect(document.activeElement?.id).toBe("demo-name");
  });

  it("sends the fields with the spam check's token, then thanks the parent: focused, said aloud, with a burst", async () => {
    const action = vi.fn<DemoAction>(async () => sent());
    const { form } = draw(action);
    fillValid();
    await submit(form);

    const heading = await screen.findByRole("heading", { name: "Thank you, Asha!" });
    const data = action.mock.calls[0][1];
    expect(Object.fromEntries(data)).toEqual({
      name: "Asha Rao",
      phone: "98765 43210",
      age: "7-8",
      time: "evening",
      consent: "yes",
      mm_extra: "",
      "cf-turnstile-response": "test-token",
    });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    // The heading is read as it takes the focus; the live region says the rest, once.
    expect(screen.getByRole("status").textContent).toBe(DEMO_FORM_COPY.outcomes.sentBody);
    expect(form.hasAttribute("inert")).toBe(true);
    expect(live.current!.refresh).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(burst).toHaveBeenCalledTimes(1));
    // From the page's star, which the thank-you holds.
    expect(burst.mock.calls[0][0].querySelector("[data-star]")).not.toBeNull();
  });

  it("bursts no star for a visitor who asks for less motion", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce"), media: query }));
    const { form } = draw(vi.fn<DemoAction>(async () => sent()));
    fillValid();
    await submit(form);

    await screen.findByRole("heading", { name: "Thank you, Asha!" });
    expect(burst).not.toHaveBeenCalled();
  });

  it("goes without a token when the spam check gives none (D39)", async () => {
    live.current = fakeLive(async () => null);
    const action = vi.fn<DemoAction>(async () => sent());
    const { form } = draw(action);
    fillValid();
    await submit(form);

    await screen.findByRole("heading", { name: "Thank you, Asha!" });
    expect(action.mock.calls[0][1].has("cf-turnstile-response")).toBe(false);
  });

  it("says Checking… while it waits for the token, then Sending…, aloud too, keeps the button's focus, and sends once", async () => {
    let giveToken: (token: string) => void = () => {};
    live.current = fakeLive(() => new Promise((resolve) => (giveToken = resolve)));
    let answer: (state: DemoFormState) => void = () => {};
    const action = vi.fn<DemoAction>(() => new Promise((resolve) => (answer = resolve)));
    const { form } = draw(action);
    fillValid();
    await submit(form);
    const button = screen.getByRole("button");

    await waitFor(() => expect(button.textContent).toBe(DEMO_FORM_COPY.fields.checking));
    // Enabled, so a focused button keeps the focus; the form marks it busy, and a second press does nothing.
    expect(button).toHaveProperty("disabled", false);
    expect(form.hasAttribute("data-busy")).toBe(true);
    expect(screen.getByRole("status").textContent).toBe(DEMO_FORM_COPY.fields.checking);
    await act(async () => {
      fireEvent.submit(form);
    });
    await act(async () => giveToken("test-token"));
    await waitFor(() => expect(button.textContent).toBe(DEMO_FORM_COPY.fields.sending));
    expect(screen.getByRole("status").textContent).toBe(DEMO_FORM_COPY.fields.sending);
    await act(async () => answer(sent()));

    await screen.findByRole("heading", { name: "Thank you, Asha!" });
    expect(action).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["check-failed", DEMO_FORM_COPY.outcomes["check-failed"]],
    ["try-again", DEMO_FORM_COPY.outcomes["try-again"]],
  ] as const)("answers %s with a focused summary, and keeps what the parent typed", async (status, words) => {
    const { form } = draw(vi.fn<DemoAction>(async () => ({ status, values: { name: "Asha Rao", phone: "98765 43210", age: "7-8", time: "evening", consent: true } })));
    fillValid();
    await submit(form);

    await waitFor(() => expect(document.getElementById("demo-summary")?.textContent).toContain(words));
    expect(document.activeElement?.id).toBe("demo-summary");
    expect(field("demo-name").value).toBe("Asha Rao");
    expect(field("demo-consent").checked).toBe(true);
    const whatsApp = within(document.getElementById("demo-summary")!).queryByRole("link", { name: /message us on WhatsApp/ });
    expect(Boolean(whatsApp), "WhatsApp is offered after a failure on our side only").toBe(status === "try-again");
  });

  it("says booking is not open when the form closed after the page was built", async () => {
    const { form } = draw(vi.fn<DemoAction>(async () => ({ status: "closed" })));
    fillValid();
    await submit(form);

    await waitFor(() => expect(document.getElementById("demo-summary")?.textContent).toContain(DEMO_FORM_COPY.outcomes.closed));
  });

  it("answers try-again, and reports it, when the request itself fails: values kept", async () => {
    const failure = new Error("offline");
    const { form } = draw(vi.fn<DemoAction>(async () => Promise.reject(failure)));
    fillValid();
    await submit(form);

    await waitFor(() => expect(document.getElementById("demo-summary")?.textContent).toContain(DEMO_FORM_COPY.outcomes["try-again"]));
    expect(globalThis.reportError).toHaveBeenCalledWith(failure);
    expect(field("demo-phone").value).toBe("98765 43210");
  });

  it("answers try-again, and reports it, when something fails before the request leaves: values kept, nothing sent", async () => {
    const failure = new Error("broken check");
    const working = fakeLive();
    // The submission's check is the first; the field checks after it work again.
    const validate = vi.fn(working.validate).mockImplementationOnce(() => {
      throw failure;
    });
    live.current = { ...working, validate };
    const action = vi.fn<DemoAction>();
    const { form } = draw(action);
    fillValid();
    await submit(form);

    await waitFor(() => expect(document.getElementById("demo-summary")?.textContent).toContain(DEMO_FORM_COPY.outcomes["try-again"]));
    expect(globalThis.reportError).toHaveBeenCalledWith(failure);
    expect(action).not.toHaveBeenCalled();
    expect(field("demo-name").value).toBe("Asha Rao");
    expect(screen.getByRole("button").textContent).toBe(DEMO_FORM_COPY.fields.submit);
  });

  it("tries the chunk again on the next focus when it failed, and sends meanwhile for the server to check", async () => {
    const failure = new Error("chunk failed");
    live.setup.mockImplementationOnce(() => {
      throw failure;
    });
    const action = vi.fn<DemoAction>(async () => ({ status: "invalid", errors: { phone: "not-indian-mobile" }, values: { name: "Asha Rao", phone: "12345", age: "7-8", time: "", consent: true } }));
    const { form } = draw(action);
    fillValid();
    await submit(form);

    await waitFor(() => expect(globalThis.reportError).toHaveBeenCalledWith(failure));
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(action.mock.calls[0][1].has("cf-turnstile-response")).toBe(false);
    field("demo-phone").focus();
    await waitFor(() => expect(live.setup).toHaveBeenCalledTimes(2));
  });

  it("puts the first name in the heading as it is, dollar signs and all", async () => {
    const { form } = draw(vi.fn<DemoAction>(async () => sent("Ra$'")));
    fillValid();
    await submit(form);

    await screen.findByRole("heading", { name: "Thank you, Ra$'!" });
  });

  it("marks a preview's dry run, and thanks a parent whose name gave no first name", async () => {
    const { form } = draw(vi.fn<DemoAction>(async () => sent("", true)));
    fillValid();
    await submit(form);

    await screen.findByRole("heading", { name: DEMO_FORM_COPY.outcomes.sentHeadingNoName });
    expect(screen.getByText(DEMO_FORM_COPY.outcomes.dryRun)).toBeTruthy();
  });

  it("shows the server's field errors as its own: summary, messages and the phone's WhatsApp pointer", async () => {
    const values = { name: "Asha Rao", phone: "12345", age: "7-8", time: "", consent: true };
    const { form } = draw(vi.fn<DemoAction>(async () => ({ status: "invalid", errors: { phone: "not-indian-mobile" }, values })));
    fillValid();
    await submit(form);

    await waitFor(() => expect(field("demo-phone").getAttribute("aria-invalid")).toBe("true"));
    const message = document.getElementById("demo-phone-message")!;
    expect(message.textContent).toContain(DEMO_FORM_COPY.errors.phone["not-indian-mobile"]);
    expect(within(message).getByRole("link", { name: /Message us on WhatsApp/ })).toBeTruthy();
  });

  it("takes the widget away when the form leaves the page", async () => {
    const { unmount } = draw(vi.fn());
    field("demo-name").focus();
    await waitFor(() => expect(live.setup).toHaveBeenCalled());
    unmount();

    expect(live.current!.undo).toHaveBeenCalledTimes(1);
  });
});
