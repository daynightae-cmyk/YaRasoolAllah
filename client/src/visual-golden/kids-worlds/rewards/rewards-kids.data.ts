/**
 * Kids Worlds — Rewards («درب الإنجاز») data layer (K10).
 *
 * The trail has one station per children's world, in the registry order. Every
 * station's state is READ from the real local ledger (`yra-kids-worlds-progress-v1`):
 * a station is visited when the ledger holds events for that world, and its
 * summary (recorded activities, distinct feats, last visit) is derived from
 * those events - nothing is painted ahead. The little camel stands at the last
 * visited station (identity signature), and the hidden golden station appears
 * only when every world on the trail is really visited (identity surprise).
 *
 * Dates are never recomputed per station: the total is the ledger's own exact
 * `dates` field (the append-only event log may be trimmed, so per-station
 * date sums could only be lower bounds - we show counts instead).
 */
import { WORLDS, type WorldId } from "../core/worlds.config";
import type { KidsProgress, ProgressEvent } from "../core/progress-core";

/** The trail order: the seven playable worlds, then the golden station. */
export const TRAIL_WORLDS: readonly WorldId[] = [
  "quran",
  "prophets",
  "seerah",
  "games",
  "creative",
  "values",
  "sounds",
];

export const GOLDEN_STATION_REF = "golden-station";

export interface StationSummary {
  world: WorldId;
  titleAr: string;
  titleEn: string;
  /** Recorded events for this world in the ledger log. */
  activities: number;
  /** Distinct feat refs (uniq across kinds), from the events. */
  feats: string[];
  lastAt: number | null;
  visited: boolean;
}

export interface TrailSummary {
  stations: StationSummary[];
  /** How many trail stations are visited (the camel's position). */
  camelAt: number;
  goldenUnlocked: boolean;
  goldenLogged: boolean;
  totalDates: number;
  totalFeats: number;
  daysRecorded: number;
}

/** Day keys are local calendar days (YYYY-MM-DD), per progress-core D22. */
function dayKey(t: number): string {
  return new Date(t).toLocaleDateString("sv");
}

export function summarizeTrail(progress: KidsProgress): TrailSummary {
  const events: ProgressEvent[] = progress.events;
  const stations = TRAIL_WORLDS.map((world) => {
    const mine = events.filter((event) => event.world === world);
    const feats = [...new Set(mine.map((event) => `${event.kind}:${event.ref}`))];
    const lastAt = mine.length > 0 ? mine[mine.length - 1]!.t : null;
    const config = WORLDS[world];
    return {
      world,
      titleAr: config.titleAr,
      titleEn: config.titleEn,
      activities: mine.length,
      feats,
      lastAt,
      visited: mine.length > 0,
    } satisfies StationSummary;
  });
  const camelAt = stations.filter((station) => station.visited).length;
  const goldenUnlocked = stations.every((station) => station.visited);
  const goldenLogged = (progress.uniq["map.completed"] ?? []).includes(GOLDEN_STATION_REF);
  const allFeats = new Set<string>();
  for (const [kind, refs] of Object.entries(progress.uniq)) {
    for (const ref of refs) allFeats.add(`${kind}:${ref}`);
  }
  const days = new Set(events.map((event) => dayKey(event.t)));
  return {
    stations,
    camelAt,
    goldenUnlocked,
    goldenLogged,
    totalDates: progress.dates,
    totalFeats: allFeats.size,
    daysRecorded: days.size,
  };
}

/**
 * A calm relative day label for a last-visit timestamp, in Arabic-Indic
 * digits. Pure and testable: `now` is passed in.
 */
export function relativeDayLabel(lastAt: number | null, now: number): string | null {
  if (lastAt === null) return null;
  const days = Math.max(
    0,
    Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(lastAt).setHours(0, 0, 0, 0)) / 86400000),
  );
  const digits = (value: number) =>
    String(value).replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
  if (days === 0) return "اليوم";
  if (days === 1) return "أمس";
  return `قبل ${digits(days)} أيام`;
}
