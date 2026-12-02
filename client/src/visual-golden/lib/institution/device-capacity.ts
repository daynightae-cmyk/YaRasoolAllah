/**
 * Lightweight device-capacity signals.
 *
 * This module deliberately has no Three.js import: the Library route uses it
 * to choose the complete DOM shelves on a weak device without pulling the 3D
 * engine into the route chunk.
 */
export interface DeviceCapacitySignals {
  hardwareConcurrency?: number;
  deviceMemory?: number;
  saveData?: boolean;
  /** Touch-first device (the primary pointer is coarse). */
  coarsePointer?: boolean;
}

/**
 * A conservative low-capacity decision. Missing browser signals default to a
 * normal device, but an explicit Save-Data request or a genuinely small
 * CPU/memory footprint always selects the lighter path.
 *
 * A coarse pointer alone is NOT treated as low capacity here: a tablet, a
 * convertible and a touchscreen laptop are all coarse-pointer devices with
 * real graphics power. Scenes that need a phone-specific profile resolve it
 * from the viewport as well (see the world graphics profile).
 */
export function isLowCapacityDevice(
  signals: DeviceCapacitySignals = {},
): boolean {
  const cores = signals.hardwareConcurrency ?? 4;
  const memory = signals.deviceMemory ?? 4;
  return signals.saveData === true || cores <= 2 || memory <= 2;
}

/** Read the live browser signals once, without subscribing to changes. */
export function readDeviceCapacitySignals(): DeviceCapacitySignals {
  if (typeof navigator === "undefined") return {};
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  const coarsePointer =
    typeof matchMedia === "function"
      ? matchMedia("(pointer: coarse)").matches
      : false;
  return {
    hardwareConcurrency: nav.hardwareConcurrency,
    deviceMemory: nav.deviceMemory,
    saveData: nav.connection?.saveData,
    coarsePointer,
  };
}
