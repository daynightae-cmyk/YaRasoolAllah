import { Link } from "wouter";
import { SeerahRealismLayer } from "@/visual-golden/components/seerah/SeerahRealismLayer";
import {
  ArrowLeft,
  BookOpen,
  CalendarClock,
  Database,
  Landmark,
  Link2,
  ShieldAlert,
  Users,
} from "lucide-react";
import { PageHero } from "@/visual-golden/components/shared/PageHero";
import { worldPlateForWing } from "@/visual-golden/lib/institution/worlds";
import { SEERAH_DATABASE_STATUS } from "@/data/seerah/types";
import type { SeerahEvent, SeerahPerson, SeerahPlace, SeerahSource } from "@/data/seerah/types";
import {
  AWS_EVENTS,
  AWS_HONEST_LIMITS_AR,
  AWS_PEOPLE,
  AWS_PLACES,
  AWS_SOURCES,
  KHAZRAJ_PEOPLE,
} from "@/visual-golden/services/seerah-aws";
import styles from "./SeerahAwsPage.module.css";

function deathLabel(person: SeerahPerson): string {
  if (person.deathYearAH === null && person.deathYearCE === null) {
    return "سنة الوفاة غير مسجّلة في القاعدة";
  }
  const hijri = person.deathYearAH !== null ? `${person.deathYearAH} هـ` : null;
  const miladi = person.deathYearCE !== null ? `${person.deathYearCE} م` : null;
  return ["ت", hijri ?? miladi].filter(Boolean).join(" ");
}

function PersonCard({ person }: { person: SeerahPerson }) {
  return (
    <article className={styles.card} data-aws-person-id={person.id}>
      <header className={styles.cardHead}>
        <Users size={16} aria-hidden />
        <div>
          <h3>{person.nameAr}</h3>
          <p className={styles.relation}>{person.relationAr}</p>
        </div>
      </header>
      <p className={styles.note}>{person.noteAr}</p>
      <p className={styles.meta}>
        <CalendarClock size={14} aria-hidden /> {deathLabel(person)}
      </p>
      <ul className={styles.chips} aria-label="مصادر هذه الترجمة">
        {person.sourceIds.map((sourceId) => (
          <li key={sourceId} className={styles.chip}>{sourceId}</li>
        ))}
      </ul>
    </article>
  );
}

function EventCard({ event }: { event: SeerahEvent }) {
  return (
    <article className={styles.card} data-aws-event-id={event.id}>
      <header className={styles.cardHead}>
        <BookOpen size={16} aria-hidden />
        <div>
          <h3>{event.titleAr}</h3>
          <p className={styles.relation}>{event.dateTextAr}</p>
        </div>
      </header>
      <p className={styles.note}>{event.summaryAr}</p>
      {event.noteAr ? <p className={styles.caution}>{event.noteAr}</p> : null}
      <Link
        href={`/seerah/database?event=${encodeURIComponent(event.id)}`}
        className={styles.inlineLink}
      >
        <Link2 size={14} aria-hidden /> عرض الحدث في قاعدة السيرة الزمنية
      </Link>
    </article>
  );
}

function SourceCard({ source }: { source: SeerahSource }) {
  return (
    <article className={styles.sourceCard} data-aws-source-id={source.id}>
      <h3>{source.titleAr}</h3>
      <p className={styles.meta}>{source.authorAr}</p>
      <p className={styles.caution}>{source.authorityNoteAr}</p>
    </article>
  );
}

function PlaceCard({ place }: { place: SeerahPlace }) {
  return (
    <article className={styles.placeCard} data-aws-place-id={place.id}>
      <header className={styles.cardHead}>
        <Landmark size={16} aria-hidden />
        <div>
          <h3>{place.nameAr}</h3>
          <p className={styles.relation}>{place.regionAr}</p>
        </div>
      </header>
      <p className={styles.caution}>{place.noteAr}</p>
    </article>
  );
}

export function SeerahAwsPage() {
  return (
    <div
      className={styles.page}
      data-visual="seerah-aws"
      data-aws-people-count={AWS_PEOPLE.length}
      data-aws-brother-tribe-count={KHAZRAJ_PEOPLE.length}
      data-aws-event-count={AWS_EVENTS.length}
      data-aws-source-count={AWS_SOURCES.length}
      data-aws-place-count={AWS_PLACES.length}
      data-aws-honest-limits={AWS_HONEST_LIMITS_AR.length}
    >
      <SeerahRealismLayer profileId="aws" />
      <PageHero
        title="قبيلة الأوس"
        subtitle="من الأنصار في المدينة"
        desc="تُجمع هذه الصفحة من السجلات المحكومة في قاعدة السيرة نفسها: أعلامُ القبيلة وأحداثُها ومواضعُها ومصادرُها كما هي مسجّلة — بلا نسب مُختلق ولا تاريخ مُخمَّن."
        image={worldPlateForWing("seerah").plate}
        compact
        wing="seerah"
      >
        <div className={styles.heroButtons}>
          <Link href="/seerah" className="btn-outline">
            <ArrowLeft size={14} /> الرحلة السردية
          </Link>
          <Link href="/seerah/database" className="btn-outline">
            <Database size={14} /> قاعدة السيرة الزمنية
          </Link>
        </div>
      </PageHero>

      <section className={styles.notice} aria-label="حدود المادة العلمية" data-visual="seerah-aws-limits">
        <ShieldAlert size={20} aria-hidden />
        <div>
          <p>{SEERAH_DATABASE_STATUS.noticeAr}</p>
          <ul>
            {AWS_HONEST_LIMITS_AR.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="aws-leaders-title" data-visual="seerah-aws-leaders">
        <header className={styles.sectionHead}>
          <h2 id="aws-leaders-title">أعلام الأوس المسجّلون</h2>
          <span>{AWS_PEOPLE.length} ترجمة تسجّل اسم القبيلة</span>
        </header>
        {AWS_PEOPLE.length ? (
          <div className={styles.grid}>
            {AWS_PEOPLE.map((person) => <PersonCard key={person.id} person={person} />)}
          </div>
        ) : (
          <p className={styles.nullState}>لا تسجّل القاعدة أي ترجمة تسمّي الأوس صريحًا بعد؛ وهذا سكوت مسجّل، لا يُملأ بالتخمين.</p>
        )}
      </section>

      <section className={styles.section} aria-labelledby="aws-brother-title" data-visual="seerah-aws-brother">
        <header className={styles.sectionHead}>
          <h2 id="aws-brother-title">القبيلة الشقيقة: الخزرج</h2>
          <span>كما تقرنها القاعدة في أحداثها</span>
        </header>
        <p className={styles.lead}>
          تقرن القاعدة الأوس بالخزرج في الأحداث المشتركة (كالبيعة)، وتفرد لكلٍّ منها سيدًا مسجّلًا. تُعرض هنا تراجم الخزرج كما وردت، للسياق فقط، لا للخلط بين القبيلتين.
        </p>
        {KHAZRAJ_PEOPLE.length ? (
          <div className={styles.grid}>
            {KHAZRAJ_PEOPLE.map((person) => <PersonCard key={person.id} person={person} />)}
          </div>
        ) : (
          <p className={styles.nullState}>لا تسجّل القاعدة ترجمة تسمّي الخزرج صريحًا بعد.</p>
        )}
      </section>

      <section className={styles.section} aria-labelledby="aws-events-title" data-visual="seerah-aws-events">
        <header className={styles.sectionHead}>
          <h2 id="aws-events-title">أحداث ترتبط بالقبيلة أو بالأنصار</h2>
          <span>{AWS_EVENTS.length} حدثًا من السجل</span>
        </header>
        {AWS_EVENTS.length ? (
          <div className={styles.grid}>
            {AWS_EVENTS.map((event) => <EventCard key={event.id} event={event} />)}
          </div>
        ) : (
          <p className={styles.nullState}>لا حدث مسجّل يذكر القبيلة أو أحد أعلامها بعد.</p>
        )}
      </section>

      {AWS_PLACES.length ? (
        <section className={styles.section} aria-labelledby="aws-places-title" data-visual="seerah-aws-places">
          <header className={styles.sectionHead}>
            <h2 id="aws-places-title">المواضع المرتبطة بالأحداث</h2>
            <span>{AWS_PLACES.length} موضعًا</span>
          </header>
          <div className={styles.grid}>
            {AWS_PLACES.map((place) => <PlaceCard key={place.id} place={place} />)}
          </div>
        </section>
      ) : null}

      <section className={styles.section} aria-labelledby="aws-sources-title" data-visual="seerah-aws-sources">
        <header className={styles.sectionHead}>
          <h2 id="aws-sources-title">المصادر التي تستند إليها الترجمة</h2>
          <span>{AWS_SOURCES.length} مصدرًا محكومًا</span>
        </header>
        {AWS_SOURCES.length ? (
          <div className={styles.sourceGrid}>
            {AWS_SOURCES.map((source) => <SourceCard key={source.id} source={source} />)}
          </div>
        ) : (
          <p className={styles.nullState}>لا مصدر محكوم مرتبط بهذه السجلات بعد.</p>
        )}
      </section>
    </div>
  );
}