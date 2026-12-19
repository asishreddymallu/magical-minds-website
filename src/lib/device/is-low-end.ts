/** What the browser tells us about the device. Every field is optional: Safari and Firefox expose none of the first two. */
export interface DeviceSignals {
  /** Approximate RAM in GB, rounded down to a power of two and capped at 8 (`navigator.deviceMemory`). */
  deviceMemory?: number;
  hardwareConcurrency?: number;
  /** The visitor turned on "data saver" (`navigator.connection.saveData`). */
  saveData?: boolean;
}

/** At or below these values a device counts as low-end. Tune here, not at the call sites. */
export const LOW_END_LIMITS = {
  memoryGb: 2,
  cpuCores: 2,
} as const;

/**
 * True for devices where costly effects (backdrop blur, 3D) should fall back to something simple.
 * When the browser reports nothing we assume a capable device: the fallback is for known-weak ones.
 */
export function isLowEndDevice({ deviceMemory, hardwareConcurrency, saveData }: DeviceSignals): boolean {
  if (saveData) return true;
  if (deviceMemory !== undefined && deviceMemory <= LOW_END_LIMITS.memoryGb) return true;
  return hardwareConcurrency !== undefined && hardwareConcurrency <= LOW_END_LIMITS.cpuCores;
}

/** The parts of `navigator` we read; `deviceMemory` and `connection` are not in the standard DOM typings. */
export interface NavigatorSignals {
  deviceMemory?: number;
  hardwareConcurrency?: number;
  connection?: { saveData?: boolean };
}

export function readDeviceSignals(nav: NavigatorSignals): DeviceSignals {
  return {
    deviceMemory: nav.deviceMemory,
    hardwareConcurrency: nav.hardwareConcurrency,
    saveData: nav.connection?.saveData ?? false,
  };
}
