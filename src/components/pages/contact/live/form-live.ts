/**
 * The booking form's lazy chunk (docs/PLAN.md, Phase 8c, D44, D47), brought by BookDemoForm on the first
 * focus or tap inside the form, never before: the schema, so the form checks itself as the server will
 * (the server's check is the only one that counts), and Cloudflare's Turnstile, rendered Invisible
 * (no box, so nothing moves) with the action the server checks.
 *
 * The token: Turnstile's callback hands it over and its `refresh-expired` setting renews it before its
 * five minutes are up. A submission that finds none waits for it, up to TOKEN_WAIT_MS. If none comes
 * (the script blocked, Cloudflare unreachable or undecided), the form goes without one and the server
 * stores the request as unverified, as without JavaScript (D39): refusing it would gain nothing, since
 * the server takes a tokenless request anyway, and would lose a parent. Turnstile's hidden input is
 * turned off: the form puts the token in itself, so a reset form can never send a spent one.
 */
import { TURNSTILE_ACTION, type DemoFormErrors, type DemoFormInput } from "@/lib/demo/fields";
import { parseDemoForm } from "@/lib/demo/schema";

/** Turnstile's script, rendered by hand (`render=explicit`); it calls ONLOAD once it is ready. */
export const TURNSTILE_SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js";
/** The global function the script calls when it has loaded. */
export const TURNSTILE_ONLOAD = "mmTurnstileReady";
/** How long a submission waits for a token before it goes without one (docs/PLAN.md, Phase 8, Risks). */
export const TOKEN_WAIT_MS = 15_000;

/** The part of Turnstile's API the form uses (developers.cloudflare.com/turnstile/get-started/client-side-rendering). */
export interface TurnstileApi {
  render(container: HTMLElement, options: Record<string, unknown>): string | undefined;
  reset(widgetId?: string): void;
  remove(widgetId?: string): void;
}

type TurnstileWindow = Window & { turnstile?: TurnstileApi } & Partial<Record<typeof TURNSTILE_ONLOAD, () => void>>;

export interface FormLive {
  /** The fields that need a look, each with its first code; empty when the form is ready to go. */
  validate(input: DemoFormInput): DemoFormErrors;
  /** The token for one request: at once when there is one, after waiting when there is not yet, or null. */
  token(): Promise<string | null>;
  /** Spends the token: the next request gets a fresh one. */
  refresh(): void;
  /** Takes the widget away (the form is leaving the page). */
  undo(): void;
}

export interface FormLiveOptions {
  /** Where Turnstile renders its (invisible) widget, inside the form. */
  widget: HTMLElement;
  siteKey: string;
  report: (error: unknown) => void;
  /** For tests. */
  wait?: number;
}

let loading: Promise<TurnstileApi> | undefined;

/** Turnstile's script, added once per page; a second form, or a second visit to /contact, reuses it. */
export function loadTurnstile(): Promise<TurnstileApi> {
  const page = window as TurnstileWindow;
  if (page.turnstile) return Promise.resolve(page.turnstile);
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    page[TURNSTILE_ONLOAD] = () => (page.turnstile ? resolve(page.turnstile) : reject(new Error("Turnstile loaded without its API")));
    const script = document.createElement("script");
    script.src = `${TURNSTILE_SCRIPT}?render=explicit&onload=${TURNSTILE_ONLOAD}`;
    script.async = true;
    script.onerror = () => {
      loading = undefined;
      script.remove();
      reject(new Error("Turnstile's script did not load"));
    };
    document.head.append(script);
  });
  return loading;
}

const validate = (input: DemoFormInput): DemoFormErrors => {
  const result = parseDemoForm(input);
  return result.ok ? {} : result.errors;
};

export function setupFormLive({ widget, siteKey, report, wait = TOKEN_WAIT_MS }: FormLiveOptions): FormLive {
  let token: string | null = null;
  /** Turnstile cannot give a token now: a submission goes without one rather than wait. */
  let unavailable = false;
  let gone = false;
  let widgetId: string | undefined;
  let waiting: Array<(token: string | null) => void> = [];

  const answerWaiting = () => {
    const due = waiting;
    waiting = [];
    for (const resolve of due) resolve(token);
  };

  const api = loadTurnstile().then(
    (turnstile) => {
      if (gone) return undefined;
      widgetId = turnstile.render(widget, {
        sitekey: siteKey,
        action: TURNSTILE_ACTION,
        "response-field": false,
        "refresh-expired": "auto",
        callback: (fresh: string) => {
          token = fresh;
          unavailable = false;
          answerWaiting();
        },
        "expired-callback": () => {
          token = null;
        },
        "error-callback": (code: string) => {
          token = null;
          unavailable = true;
          report(new Error(`Turnstile could not check this visitor (${code})`));
          answerWaiting();
          // Handled: Turnstile retries on its own, and the form goes without a token meanwhile.
          return true;
        },
      });
      return turnstile;
    },
    (error: unknown) => {
      unavailable = true;
      report(error);
      answerWaiting();
      return undefined;
    },
  );

  return {
    validate,
    token: () =>
      token !== null || unavailable || gone
        ? Promise.resolve(token)
        : new Promise((resolve) => {
            const answer = (value: string | null) => {
              clearTimeout(timer);
              resolve(value);
            };
            const timer = setTimeout(() => {
              waiting = waiting.filter((waiter) => waiter !== answer);
              resolve(token);
            }, wait);
            waiting.push(answer);
          }),
    refresh: () => {
      token = null;
      void api.then((turnstile) => {
        if (!gone && widgetId !== undefined) turnstile?.reset(widgetId);
      });
    },
    undo: () => {
      gone = true;
      answerWaiting();
      void api.then((turnstile) => {
        if (widgetId !== undefined) turnstile?.remove(widgetId);
      });
    },
  };
}
