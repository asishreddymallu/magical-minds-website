"use client";

/**
 * The booking form (docs/PLAN.md, Phase 8c): the one island on /contact, in the slot every "Book a free
 * demo" link lands on.
 *
 * Without JavaScript it is a plain form that posts to the Server Action (`action`, through
 * `useActionState`), and the page comes back with the answer: the thank-you, or the error summary
 * (which the browser focuses, `autofocus`) over the fields with what the parent typed. The browser's own
 * `required` and `pattern` checks stand in for the form's.
 *
 * With JavaScript the form checks itself and sends the request itself:
 * - on the first focus or tap inside it, the lazy chunk (live/form-live.ts) brings the schema and
 *   Cloudflare's Turnstile (Invisible), and never before;
 * - a field is checked as the parent leaves it, and again as they fix it;
 * - on submit: the form's check, then the spam check's token (waited for up to 15 s, or none: D39), then
 *   the action, called directly so that any failure, even a dropped connection or an action that a new
 *   deploy removed, answers "try again" with every value still in place;
 * - meanwhile the button says "Checking…" then "Sending…", and so does a polite live region; the button
 *   stays enabled (disabled, it would drop the focus) and a second press is ignored;
 * - an answer that is not "sent" opens the summary and focuses it; "sent" swaps the thank-you in, in the
 *   same room (the form stays under it, hidden), focuses its heading, says the rest in the live region and
 *   bursts the star, unless the visitor asks for less motion.
 * The words come from the page as a prop (content/demo-form.ts), so they are not in this script.
 */
import { useActionState, useEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { NewTabHint } from "@/components/ui/NewTabHint";
import type { DemoFormCopy } from "@/content/demo-form";
import {
  CONSENT_VALUE,
  DEMO_FIELD_ORDER,
  DEMO_FIELDS,
  INDIAN_MOBILE_PATTERN,
  NAME_LIMITS,
  PHONE_MAX_LENGTH,
  type DemoField,
  type DemoFormErrors,
  type DemoFormInput,
} from "@/lib/demo/fields";
import { INITIAL_DEMO_FORM_STATE, type DemoAction, type DemoFormState } from "@/lib/demo/state";
import type { FormLive } from "./live/form-live";

interface BookDemoFormProps {
  /**
   * The Server Action, handed down by the page as a prop rather than imported here: imported, it brings
   * Next's action client into this island, and the bundler then splits a chunk that every page loads.
   */
  action: DemoAction;
  /** Turnstile's site key for this deployment (the form's gate, src/lib/demo/form-gate.ts). */
  siteKey: string;
  /** WhatsApp, once published: the way in for a parent outside India, and after a failure (D35). */
  whatsappUrl?: string;
  /** The privacy notice the consent box links to. */
  privacyHref: string;
  copy: DemoFormCopy;
  /**
   * The thank-you's star, drawn by the page: imported here, Star would cost every inner page a script (the
   * bundler splits the layout's chunk around it). The burst copies its outline.
   */
  star: ReactNode;
}

type Sent = Extract<DemoFormState, { status: "sent" }>;
type Outcome = "check-failed" | "try-again" | "closed";
type Summary = { errors: DemoFormErrors } | { outcome: Outcome } | null;
type LinkWords = { before: string; link: string; after: string };

const SUMMARY_ID = "demo-summary";
const THANKS_ID = "demo-thanks";
const idOf = (field: DemoField) => `demo-${field}`;
const messageIdOf = (field: DemoField) => `demo-${field}-message`;

const report = (error: unknown) => globalThis.reportError?.(error);

const textOf = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
};

/** Each field's text, as the form would post it. */
const inputOf = (formData: FormData) =>
  Object.fromEntries(DEMO_FIELD_ORDER.map((field) => [field, textOf(formData, DEMO_FIELDS[field])])) as DemoFormInput;

/** The name of the control an event came from, if it has one. */
const nameOf = (target: EventTarget) => (target as Partial<HTMLInputElement>).name;

const isField = (name?: string): name is DemoField => (DEMO_FIELD_ORDER as readonly (string | undefined)[]).includes(name);

/** What the summary opens with, from an answer. */
function summaryOf(state: DemoFormState): Summary {
  if (state.status === "invalid") return { errors: state.errors };
  return state.status === "idle" || state.status === "sent" ? null : { outcome: state.status };
}

/** A link in the summary: its field, focused, where without JavaScript it is only scrolled to. */
function focusLinked(event: MouseEvent<HTMLAnchorElement>) {
  const target = document.getElementById(event.currentTarget.hash.slice(1));
  if (!target) return;
  event.preventDefault();
  target.focus();
}

export function BookDemoForm({ action, siteKey, whatsappUrl, privacyHref, copy, star }: BookDemoFormProps) {
  // Only a post without JavaScript changes `first`: the page then comes back rendered with the answer.
  const [first, formAction] = useActionState(action, INITIAL_DEMO_FORM_STATE);
  /** What the parent typed, when the page came back with an answer to fix. */
  const values = "values" in first ? first.values : undefined;
  const [sent, setSent] = useState<Sent | null>(first.status === "sent" ? first : null);
  const [summary, setSummary] = useState<Summary>(() => summaryOf(first));
  const [errors, setErrors] = useState<DemoFormErrors>(first.status === "invalid" ? first.errors : {});
  /** While a submission is under way: waiting for the spam check's token, then for the answer. */
  const [phase, setPhase] = useState<"checking" | "sending" | null>(null);
  /** Where focus goes once React has drawn the change: a new object each time, so the same place twice works. */
  const [focus, setFocus] = useState<{ id: string } | null>(null);
  /** Sent from this page, with scripts: the thank-you is said aloud and the star bursts. */
  const [celebrate, setCelebrate] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const widgetRef = useRef<HTMLDivElement>(null);
  const starRef = useRef<HTMLSpanElement>(null);
  /** Brings the lazy chunk (once) and sets it up: the schema and Turnstile. */
  const loadLive = useRef<(() => Promise<FormLive | null>) | null>(null);
  /** The chunk, once it has come: a field's check on blur reads it without waiting. */
  const liveNow = useRef<FormLive | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    const form = formRef.current!;
    const widget = widgetRef.current!;
    // Scripts run: the form's own messages replace the browser's.
    form.noValidate = true;
    let loading: Promise<FormLive | null> | undefined;
    let gone = false;
    const load = () =>
      (loading ??= import("./live/form-live")
        .then(({ setupFormLive }) => {
          if (gone) return null;
          liveNow.current = setupFormLive({ widget, siteKey, report });
          return liveNow.current;
        })
        .catch((error: unknown) => {
          // Tried again on the next focus: a chunk lost on a weak connection should not cost the page its
          // checks. Meanwhile a submission goes as it is, and the server checks it.
          loading = undefined;
          report(error);
          return null;
        }));
    loadLive.current = load;
    const start = () => void load();
    if (form.contains(document.activeElement)) start();
    form.addEventListener("focusin", start);
    form.addEventListener("pointerdown", start);
    return () => {
      gone = true;
      form.removeEventListener("focusin", start);
      form.removeEventListener("pointerdown", start);
      liveNow.current?.undo();
      liveNow.current = null;
      loadLive.current = null;
    };
  }, [siteKey]);

  useEffect(() => {
    if (focus) document.getElementById(focus.id)?.focus();
  }, [focus]);

  useEffect(() => {
    const star = starRef.current;
    if (!celebrate || !star || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    import("./live/thank-you-burst")
      .then(({ burstFrom }) => burstFrom(star))
      .catch(report);
  }, [celebrate]);

  /** A field the parent has left, or is fixing: say what is wrong with it now, or clear what was. */
  const check = (name: string | undefined, fixing: boolean) => {
    const form = formRef.current;
    if (!liveNow.current || !form || !isField(name)) return;
    const found = liveNow.current.validate(inputOf(new FormData(form)))[name];
    setErrors((shown) => {
      // Typing only clears or updates a message already there; leaving an empty field says nothing yet.
      if (shown[name] === found || (!shown[name] && (fixing || found === "missing"))) return shown;
      return { ...shown, [name]: found };
    });
  };

  /** An answer that is not "sent" (or the form's own check): the summary, focused. */
  const explain = (next: Summary, shown: DemoFormErrors) => {
    setErrors(shown);
    setSummary(next);
    setFocus({ id: SUMMARY_ID });
  };

  const answer = (next: DemoFormState) => {
    if (next.status !== "sent") return explain(summaryOf(next), next.status === "invalid" ? next.errors : {});
    setSent(next);
    setSummary(null);
    setCelebrate(true);
    setFocus({ id: THANKS_ID });
  };

  const send = async (form: HTMLFormElement) => {
    const formData = new FormData(form);
    const input = inputOf(formData);
    const ready = (await loadLive.current?.()) ?? null;
    const found = ready?.validate(input) ?? {};
    if (DEMO_FIELD_ORDER.some((field) => found[field])) return explain({ errors: found }, found);
    const token = (await ready?.token()) ?? null;
    if (token) formData.set(DEMO_FIELDS.token, token);
    else formData.delete(DEMO_FIELDS.token);
    setPhase("sending");
    const next = await action(INITIAL_DEMO_FORM_STATE, formData).catch((error: unknown): DemoFormState => {
      report(error);
      return { status: "try-again", values: { ...input, consent: input.consent === CONSENT_VALUE } };
    });
    // A token is good for one request: the next submission needs a fresh one.
    ready?.refresh();
    answer(next);
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy.current) return;
    busy.current = true;
    setPhase("checking");
    void send(event.currentTarget)
      .catch((error: unknown) => {
        // Whatever failed before an answer came, the parent hears "try again", with every value still there.
        report(error);
        explain({ outcome: "try-again" }, {});
      })
      .finally(() => {
        busy.current = false;
        setPhase(null);
      });
  };

  const thanksHeading = sent?.firstName ? copy.outcomes.sentHeading.replace("{firstName}", () => sent.firstName) : copy.outcomes.sentHeadingNoName;

  const errorText = (field: DemoField, code = errors[field]) =>
    code ? (copy.errors[field] as Readonly<Record<string, string>>)[code] : undefined;

  /** The control a summary link goes to: the field, or the first of the times. */
  const anchorOf = (field: DemoField) => (field === "time" ? `${idOf(field)}-${copy.times[0].value}` : idOf(field));

  const whatsAppLink = (words: LinkWords) =>
    whatsappUrl ? (
      <>
        {" "}
        {words.before}
        <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
          {words.link}
          <NewTabHint />
        </a>
        {words.after}
      </>
    ) : null;

  /** What every field's control carries: its id, its posted name, whether it is wrong and its message. */
  const control = (field: DemoField) => ({
    id: idOf(field),
    name: DEMO_FIELDS[field],
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": messageIdOf(field),
  });

  /** The line under a field: its hint, or what is wrong, in the same room. */
  const message = (field: DemoField, hint?: string) => {
    const error = errorText(field);
    return (
      <p id={messageIdOf(field)} data-error={error ? "" : undefined}>
        {error ?? hint}
        {field === "phone" && (!error || errors.phone === "not-indian-mobile") ? whatsAppLink(copy.whatsapp.abroad) : null}
      </p>
    );
  };

  /** A field: its label, its control and the line under it. */
  const field = (name: DemoField, text: string, control: ReactNode, hint?: string) => (
    <div className="demo-field">
      <label htmlFor={idOf(name)}>
        {text}
      </label>
      {control}
      {message(name, hint)}
    </div>
  );

  const { fields } = copy;

  return (
    <div className="demo-stack">
      <form
        ref={formRef}
        action={formAction}
        onSubmit={onSubmit}
        onBlur={(event) => check(nameOf(event.target), false)}
        onChange={(event) => check(nameOf(event.target), true)}
        className="demo-form"
        // Once sent, the form stays under the thank-you, inert and (contact-css.ts) hidden.
        inert={sent ? true : undefined}
        data-busy={phase ? "" : undefined}
      >
        {summary ? (
          <div id={SUMMARY_ID} role="group" tabIndex={-1} autoFocus aria-labelledby={`${SUMMARY_ID}-title`} className="demo-summary demo-wide">
            {"errors" in summary ? (
              <>
                <p id={`${SUMMARY_ID}-title`}>
                  {copy.summary.heading}
                </p>
                <ul>
                  {DEMO_FIELD_ORDER.filter((field) => summary.errors[field]).map((field) => (
                    <li key={field}>
                      <a href={`#${anchorOf(field)}`} onClick={focusLinked}>
                        {errorText(field, summary.errors[field])}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p id={`${SUMMARY_ID}-title`}>
                {copy.outcomes[summary.outcome]}
                {summary.outcome === "try-again" ? whatsAppLink(copy.whatsapp.tryAgain) : null}
              </p>
            )}
          </div>
        ) : null}

        {field(
          "name",
          fields.name.label,
          <input
            {...control("name")}
            type="text"
            autoComplete="name"
            required
            minLength={NAME_LIMITS.min}
            maxLength={NAME_LIMITS.max}
            defaultValue={values?.name}
          />,
        )}
        {field(
          "phone",
          fields.phone.label,
          <input
            {...control("phone")}
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            required
            pattern={INDIAN_MOBILE_PATTERN}
            maxLength={PHONE_MAX_LENGTH}
            defaultValue={values?.phone}
          />,
          fields.phone.hint,
        )}
        {field(
          "age",
          fields.age.label,
          <select {...control("age")} required defaultValue={values?.age}>
            <option value="">{fields.age.choose}</option>
            {copy.ages.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>,
        )}

        <fieldset className="demo-field" aria-describedby={messageIdOf("time")}>
          <legend>
            {fields.time.legend} <span>({fields.time.optional})</span>
          </legend>
          <div>
            {copy.times.map(({ value, label }) => (
              <label key={value}>
                <input
                  id={`${idOf("time")}-${value}`}
                  type="radio"
                  name={DEMO_FIELDS.time}
                  value={value}
                  defaultChecked={values?.time === value}
                />
                {label}
              </label>
            ))}
          </div>
          {message("time")}
        </fieldset>

        <div className="demo-field demo-wide">
          <div className="demo-consent">
            <input
              {...control("consent")}
              type="checkbox"
              value={CONSENT_VALUE}
              required
              defaultChecked={values?.consent}
            />
            <label htmlFor={idOf("consent")}>
              {copy.consent.before}
              <a href={privacyHref} target="_blank" rel="noopener">
                {copy.consent.link}
                <NewTabHint />
              </a>
              {copy.consent.after}
            </label>
          </div>
          {message("consent")}
        </div>

        <div className="demo-honeypot" inert>
          <label htmlFor="demo-extra">{fields.honeypot}</label>
          <input id="demo-extra" name={DEMO_FIELDS.honeypot} type="text" tabIndex={-1} autoComplete="off" />
        </div>

        <div ref={widgetRef} className="demo-widget" />

        <div className="demo-wide">
          <Button type="submit" tone="dark" className="button-wraps">
            {phase ? fields[phase] : fields.submit}
          </Button>
        </div>
      </form>

      {sent ? (
        <div className="demo-thanks">
          <span ref={starRef}>{star}</span>
          <h3 id={THANKS_ID} tabIndex={-1} autoFocus>
            {thanksHeading}
          </h3>
          <p>{copy.outcomes.sentBody}</p>
          {sent.dryRun ? <p>{copy.outcomes.dryRun}</p> : null}
        </div>
      ) : null}

      <p role="status" className="sr-only">
        {phase ? fields[phase] : sent && celebrate ? copy.outcomes.sentBody : ""}
      </p>
    </div>
  );
}
