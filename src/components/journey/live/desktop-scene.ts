/**
 * The desktop Journey's pinned scene (docs/PLAN.md, Phase 5c; D7: pin the scene, scroll the copy).
 * From 1024px the levels scroll past a backdrop that stays on the screen (CSS position: sticky,
 * globals.css): the sky crossfades from morning to night (lib/journey/sky.ts), and the scene panel
 * pans its map under the vehicle, draws the golden path behind it, lights each station it reaches
 * and changes the vehicle there (lib/journey/path.ts). The progress rail marks the level on the
 * screen.
 *
 * Scrolling reads no layout or style: the page is measured on a refresh (where each level settles on the
 * screen, and the stretch of the night beat with no text on it), the route was sampled once, and a frame
 * only maps the scroll through those numbers and writes transforms, opacities and the path's
 * dash offset (SCRUB_EASE "none": the scene moves exactly with the scroll).
 * The first frame is written before the backdrop shows (data-scene), and showing it moves nothing:
 * the backdrop and the night beat take their room from the first paint. The returned cleanup
 * undoes every write, so setting up again (back across 1024px, or motion back on) starts as the
 * first time did; the context reverts the ScrollTrigger.
 */
import {
  distanceAt,
  nearestStop,
  panTo,
  pointAt,
  stationsReached,
  vehicleAt,
  type RouteStop,
  type RouteTable,
} from "@/lib/journey/path";
import { FAST_SCROLL } from "@/lib/journey/progress";
import { SKIES, skyAt, skyFades, type Sky, type Span } from "@/lib/journey/sky";
import { ScrollTrigger } from "@/lib/motion/gsap";
import { springLinear, springSettleTime } from "@/lib/motion/spring";
import { SPRING } from "@/lib/motion/tokens";

/** Set on #journey while the scene runs: globals.css shows the backdrop and clears the levels' own skies and scenes. */
export const SCENE_ATTRIBUTE = "data-scene";

/** A vehicle springs in at its station (DESIGN.md §6: the brand spring), from this scale. */
const POP_FROM = "scale(0.6)";
const POP: KeyframeAnimationOptions = { duration: springSettleTime(SPRING) * 1000, easing: springLinear(SPRING) };

interface SceneParts {
  readonly stage: HTMLElement;
  readonly levels: readonly HTMLElement[];
  readonly layers: readonly HTMLElement[];
  readonly stars: HTMLElement;
  readonly map: SVGGElement;
  readonly drawn: SVGElement;
  readonly stations: readonly SVGGElement[];
  readonly vehicle: SVGGElement;
  readonly rides: readonly SVGGElement[];
  readonly links: readonly HTMLAnchorElement[];
}

function required<T extends Element>(element: T | null | undefined, what: string): T {
  if (!element) throw new Error(`The Journey's desktop scene has no ${what}`);
  return element;
}

/** Everything the scene moves, checked before anything is set up: a part missing leaves the Journey static. */
function findParts(journey: HTMLElement, stationCount: number): SceneParts {
  const all = <T extends Element>(selector: string) => [...journey.querySelectorAll<T>(selector)];
  const parts = {
    stage: required(journey.querySelector<HTMLElement>(".journey-stage"), "stage"),
    levels: all<HTMLElement>(".journey-level"),
    layers: SKIES.map((sky) => required(journey.querySelector<HTMLElement>(`.journey-sky > [data-sky="${sky}"]`), `${sky} sky`)),
    stars: required(journey.querySelector<HTMLElement>(".journey-sky-stars"), "stars"),
    map: required(journey.querySelector<SVGGElement>(".journey-map"), "map"),
    drawn: required(journey.querySelector<SVGElement>(".journey-route-drawn"), "drawn path"),
    stations: all<SVGGElement>(".journey-station"),
    vehicle: required(journey.querySelector<SVGGElement>(".journey-vehicle"), "vehicle"),
    rides: all<SVGGElement>(".journey-ride"),
    links: all<HTMLAnchorElement>(".journey-rail a"),
  };
  for (const [what, list] of [
    ["levels", parts.levels],
    ["stations", parts.stations],
    ["vehicles", parts.rides],
    ["rail links", parts.links],
  ] as const) {
    if (list.length !== stationCount) throw new Error(`The Journey's desktop scene has ${list.length} ${what} for ${stationCount} stations`);
  }
  return parts;
}

/** The page as the scene needs it, measured on a refresh. */
interface Measures {
  /** Each level settled on the screen, tied to its station. */
  readonly stops: readonly RouteStop[];
  readonly fades: readonly Span[];
  readonly firstNight: number;
}

/**
 * Measures the levels where they are now. A level settles centred on the screen, or, taller than
 * the screen (a short laptop's), with its top at the top: where a link to it lands, its heading
 * in view. The night stretch runs from the last day level's content leaving the top of the screen
 * to the first night level's entering at the bottom.
 */
function measure(levels: readonly HTMLElement[], stations: readonly number[]): Measures {
  const scroll = window.scrollY;
  const screen = window.innerHeight;
  const settled = (box: DOMRect) => scroll + box.top + Math.min(0, box.height / 2 - screen / 2);
  const stops = levels.map((level, index) => ({ scroll: settled(level.getBoundingClientRect()), distance: stations[index] }));
  const skies = levels.map((level, index) => ({ sky: SKIES.indexOf(level.dataset.sky as Sky), centre: stops[index].scroll }));
  const night = levels.findIndex((level) => level.dataset.tone === "dark");
  const content = (level: HTMLElement | undefined) => level?.querySelector(".journey-level-grid")?.getBoundingClientRect();
  const lastDay = content(levels[night - 1]);
  const firstNight = content(levels[night]);
  const span = lastDay && firstNight ? { from: scroll + lastDay.bottom, to: scroll + firstNight.top - screen } : { from: 0, to: 0 };
  return { stops, fades: skyFades(skies, span, skies[night]?.sky ?? SKIES.length), firstNight: skies[night]?.sky ?? SKIES.length };
}

const fixed = (value: number) => Math.round(value * 100) / 100;

/** Sets up the scene on #journey; `table` is the route sampled once. Returns the cleanup. */
export function setupScene(journey: HTMLElement, table: RouteTable): () => void {
  const parts = findParts(journey, table.stations.length);
  const { stage, levels, layers, stars, map, drawn, stations, vehicle, rides, links } = parts;
  const facing = rides.map((ride) => (ride.dataset.facing === undefined ? null : Number(ride.dataset.facing)));
  const anchor = vehicle.getAttribute("transform") ?? "";
  const opacities = new Map<HTMLElement | SVGElement, number>();
  let measures = measure(levels, table.stations);
  let ride = -1;
  let lit = -1;
  let current = -1;
  let armed = false;

  const setOpacity = (element: HTMLElement | SVGElement, opacity: number) => {
    const value = fixed(opacity);
    if (opacities.get(element) === value) return;
    opacities.set(element, value);
    element.style.opacity = String(value);
  };

  // The pop playing, kept: asking a vehicle for its animations would make the page work out its style.
  let pop: Animation | null = null;
  const showRide = (next: number, fast: boolean) => {
    pop?.cancel();
    pop = null;
    const last = rides[ride];
    if (last) setOpacity(last, 0);
    setOpacity(rides[next], 1);
    if (armed && !fast) pop = rides[next].animate([{ transform: POP_FROM }, { transform: "none" }], POP);
    ride = next;
  };

  const render = (scroll: number, fast = false) => {
    const distance = distanceAt(scroll, measures.stops);
    const point = pointAt(table, distance);
    const [x, y] = panTo(point);
    map.setAttribute("transform", `translate(${fixed(x)} ${fixed(y)})`);
    drawn.style.strokeDashoffset = String(fixed((1 - distance / table.length) * 1e4) / 1e4);

    const next = vehicleAt(distance, table.stations);
    if (next !== ride) showRide(next, fast);
    const turn = facing[next];
    vehicle.setAttribute("transform", turn === null ? anchor : `${anchor} rotate(${fixed(point.angle)})`);

    const reached = stationsReached(distance, table.stations);
    if (reached !== lit) {
      stations.forEach((station, index) => station.toggleAttribute("data-lit", index < reached));
      lit = reached;
    }

    const sky = skyAt(scroll, measures.fades, measures.firstNight);
    layers.forEach((layer, index) => setOpacity(layer, sky.layers[index]));
    setOpacity(stars, sky.stars);

    const nearest = nearestStop(scroll, measures.stops);
    if (nearest !== current) {
      links.forEach((link, index) => {
        if (index === nearest) link.setAttribute("aria-current", "step");
        else link.removeAttribute("aria-current");
        link.toggleAttribute("data-passed", index < nearest);
      });
      current = nearest;
    }
  };

  /** The scroll a trigger stands for, from its own numbers: reading the page's would flush layout mid-frame. */
  const scrollOf = (trigger: ScrollTrigger) => trigger.start + trigger.progress * (trigger.end - trigger.start);

  render(window.scrollY);
  ScrollTrigger.create({
    trigger: stage,
    start: "top bottom",
    end: "bottom top",
    onUpdate: (trigger) => render(scrollOf(trigger), Math.abs(trigger.getVelocity()) > FAST_SCROLL),
    onRefresh: () => {
      measures = measure(levels, table.stations);
      render(window.scrollY);
    },
  });
  journey.setAttribute(SCENE_ATTRIBUTE, "");
  armed = true;

  return () => {
    journey.removeAttribute(SCENE_ATTRIBUTE);
    pop?.cancel();
    for (const element of opacities.keys()) element.style.removeProperty("opacity");
    map.removeAttribute("transform");
    drawn.style.removeProperty("stroke-dashoffset");
    vehicle.setAttribute("transform", anchor);
    for (const station of stations) station.removeAttribute("data-lit");
    for (const link of links) {
      link.removeAttribute("aria-current");
      link.removeAttribute("data-passed");
    }
  };
}
