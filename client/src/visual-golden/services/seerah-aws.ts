import {
  SEERAH_DATABASE,
  getSeerahPlace,
  getSeerahSource,
} from "@/data/seerah";
import type {
  SeerahEvent,
  SeerahPerson,
  SeerahPlace,
  SeerahSource,
} from "@/data/seerah/types";

/**
 * Al-Aws (قبيلة الأوس) — a *derived* view over the governed Seerah records.
 *
 * This module introduces no fact of its own. It only selects and groups records
 * that already exist in `client/src/data/seerah`: the tribe is identified
 * through the people whose recorded relation/note names it, and through the
 * events that name the tribe (or its brother tribe الخزرج) or list one of those
 * recorded people. Where the database is silent — it keeps no reconstructed
 * tribal genealogy, no invented lineage and no invented dates — the page states
 * that silence explicitly instead of filling it in.
 */

const TRIBE_AWS = "الأوس";
const TRIBE_KHAZRAJ = "الخزرج";
const ANSAR = "الأنصار";

function namesTribe(text: string, tribe: string): boolean {
  return text.includes(tribe);
}

/** People whose recorded relation or note names the tribe. */
export function selectTribePeople(tribe: string): SeerahPerson[] {
  return SEERAH_DATABASE.people.filter(
    (person) =>
      namesTribe(person.relationAr, tribe) || namesTribe(person.noteAr, tribe),
  );
}

export const AWS_PEOPLE = selectTribePeople(TRIBE_AWS);
export const KHAZRAJ_PEOPLE = selectTribePeople(TRIBE_KHAZRAJ);

const TRIBE_PERSON_IDS = new Set(
  [...AWS_PEOPLE, ...KHAZRAJ_PEOPLE].map((person) => person.id),
);

/**
 * Events connected to the tribe: those that name either tribe in the record,
 * that carry the tribe/Ansar tag, or that list one of the recorded people. The
 * chronicle pairs الأوس and الخزرج in the same events, so the brother tribe's
 * people are included only to reach those shared records.
 */
export function selectTribeEvents(): SeerahEvent[] {
  return SEERAH_DATABASE.events.filter((event) => {
    const names = namesTribe(event.summaryAr, TRIBE_AWS)
      || namesTribe(event.summaryAr, TRIBE_KHAZRAJ)
      || event.tags.some(
        (tag) =>
          namesTribe(tag, TRIBE_AWS)
          || namesTribe(tag, TRIBE_KHAZRAJ)
          || tag === ANSAR,
      );
    const hasPerson = event.peopleIds.some((id) => TRIBE_PERSON_IDS.has(id));
    return names || hasPerson;
  });
}

export const AWS_EVENTS = selectTribeEvents();

/** The governed source ids the tribe's people and events actually cite. */
export function tribeSourceIds(): string[] {
  return [
    ...new Set([
      ...AWS_PEOPLE.flatMap((person) => person.sourceIds),
      ...KHAZRAJ_PEOPLE.flatMap((person) => person.sourceIds),
      ...AWS_EVENTS.flatMap((event) => event.sources.map((citation) => citation.sourceId)),
    ]),
  ];
}

export const AWS_SOURCES: SeerahSource[] = tribeSourceIds()
  .map((id) => getSeerahSource(id))
  .filter((source): source is SeerahSource => Boolean(source));

export const AWS_PLACES: SeerahPlace[] = [
  ...new Set(
    AWS_EVENTS.map((event) => event.placeId).filter((id): id is string => Boolean(id)),
  ),
]
  .map((id) => getSeerahPlace(id))
  .filter((place): place is SeerahPlace => Boolean(place));

/**
 * Fail-closed audit: every selected record must resolve to a real record and
 * must genuinely carry the tribe link, so the view can never drift into an
 * invented connection.
 */
export function auditSeerahAws(): string[] {
  const issues: string[] = [];
  if (AWS_PEOPLE.length === 0) issues.push("no recorded person names الأوس");
  for (const person of AWS_PEOPLE) {
    if (!SEERAH_DATABASE.people.some((record) => record.id === person.id)) {
      issues.push(`unknown person ${person.id}`);
    }
    if (!namesTribe(person.relationAr, TRIBE_AWS) && !namesTribe(person.noteAr, TRIBE_AWS)) {
      issues.push(`person ${person.id} does not name الأوس in its record`);
    }
  }
  for (const event of AWS_EVENTS) {
    if (!SEERAH_DATABASE.events.some((record) => record.id === event.id)) {
      issues.push(`unknown event ${event.id}`);
    }
    const linked = namesTribe(event.summaryAr, TRIBE_AWS)
      || namesTribe(event.summaryAr, TRIBE_KHAZRAJ)
      || event.tags.some(
        (tag) => tag.includes(ANSAR) || tag.includes(TRIBE_AWS) || tag.includes(TRIBE_KHAZRAJ),
      )
      || event.peopleIds.some((id) => TRIBE_PERSON_IDS.has(id));
    if (!linked) issues.push(`event ${event.id} has no recorded tribe link`);
  }
  for (const source of AWS_SOURCES) {
    if (!SEERAH_DATABASE.sources.some((record) => record.id === source.id)) {
      issues.push(`unknown source ${source.id}`);
    }
  }
  return issues;
}

/**
 * The honest limits of the record. Each line states what the database does
 * *not* hold, so a reader never leaves with an invented lineage or an invented
 * date. None of this is a historical claim.
 */
export const AWS_HONEST_LIMITS_AR = [
  "لا تسجّل هذه القاعدة نسبًا قبليًا مُعاد بناؤه، ولا سلسلة أجداد، ولا تواريخ ميلاد أو وفاة غير مسجّلة في مصدر.",
  "تُعرَّف القبيلة هنا من خلال أعلامها وأحداثها ومصادرها المسجّلة فقط؛ وما سكتت عنه القاعدة يُعرض سكوتًا صريحًا لا يُملأ بالتخمين.",
  "كل السجلات معلّقة للمراجعة العلمية البشرية ولم تُوقَّع بعد؛ ولا يُعدّ هذا العرض نشرًا نهائيًا.",
] as const;