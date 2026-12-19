import { vi } from "vitest";

/** What a test says about one entry; the rest of the IntersectionObserverEntry is filled in. */
export interface FakeEntry {
  isIntersecting: boolean;
  /** `boundingClientRect.top` of the target, in px. Defaults to 0. */
  top?: number;
  /** How much of the target is in view, 0 to 1. Defaults to all of it while intersecting. */
  ratio?: number;
}

/**
 * A stand-in for IntersectionObserver (jsdom has none) that a test drives by hand. Real browsers
 * queue entries and hand them over oldest first, so `deliver` takes them in that order too.
 */
export class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];

  readonly observed = new Set<Element>();
  disconnected = false;

  constructor(
    private readonly callback: IntersectionObserverCallback,
    readonly options?: IntersectionObserverInit,
  ) {
    FakeIntersectionObserver.instances.push(this);
  }

  observe(target: Element): void {
    this.observed.add(target);
  }

  unobserve(target: Element): void {
    this.observed.delete(target);
  }

  disconnect(): void {
    this.observed.clear();
    this.disconnected = true;
  }

  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }

  /** Hands the callback these entries in one batch, oldest first. Wrap the call in `act()`. */
  deliver(entries: readonly FakeEntry[]): void {
    const [target] = this.observed;
    const delivered = entries.map(
      ({ isIntersecting, top = 0, ratio }) =>
        ({
          isIntersecting,
          intersectionRatio: isIntersecting ? (ratio ?? 1) : 0,
          boundingClientRect: { top } as DOMRectReadOnly,
          target,
          time: 0,
        }) as IntersectionObserverEntry,
    );
    this.callback(delivered, this as unknown as IntersectionObserver);
  }
}

/** Replaces the global IntersectionObserver and forgets earlier instances. Undo with vi.unstubAllGlobals(). */
export function installFakeIntersectionObserver(): typeof FakeIntersectionObserver {
  FakeIntersectionObserver.instances = [];
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
  return FakeIntersectionObserver;
}
