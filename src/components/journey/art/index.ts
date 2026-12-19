import type { ComponentType } from "react";
import type { BadgeIcon, Vehicle } from "@/content/levels";
import { BicycleIcon } from "./badges/Bicycle";
import { CarIcon } from "./badges/Car";
import { FlagIcon } from "./badges/Flag";
import { FootprintsIcon } from "./badges/Footprints";
import { MoonIcon } from "./badges/Moon";
import { PlaneIcon } from "./badges/Plane";
import { RocketIcon } from "./badges/Rocket";
import { StarIcon } from "./badges/Star";
import { BicycleScene } from "./scenes/Bicycle";
import { OrbitScene } from "./scenes/Orbit";
import { PlaneScene } from "./scenes/Plane";
import { RaceCarScene } from "./scenes/RaceCar";
import { RocketScene } from "./scenes/Rocket";
import { RunningScene } from "./scenes/Running";
import { StarScene } from "./scenes/Star";
import { StartLineScene } from "./scenes/StartLine";

/**
 * The Journey's art (docs/PLAN.md, D11), one file per scene and per badge icon so a designer can
 * replace any of them. A scene draws in a 320 × 240 box with no background (the level's sky shows
 * through); a badge icon draws in gold in a 24 box.
 */
export const SCENE_VIEW_BOX = "0 0 320 240";
export const BADGE_ICON_SIZE = 24;

export const SCENES: Record<Vehicle, ComponentType> = {
  "start-line": StartLineScene,
  running: RunningScene,
  bicycle: BicycleScene,
  "race-car": RaceCarScene,
  plane: PlaneScene,
  rocket: RocketScene,
  orbit: OrbitScene,
  star: StarScene,
};

export const BADGE_ICONS: Record<BadgeIcon, ComponentType> = {
  flag: FlagIcon,
  footprints: FootprintsIcon,
  bicycle: BicycleIcon,
  car: CarIcon,
  plane: PlaneIcon,
  rocket: RocketIcon,
  moon: MoonIcon,
  star: StarIcon,
};
