import { useMemo, useState } from "react";
import { ArrowUpRight, Network, ShieldCheck } from "lucide-react";
import { Link } from "wouter";
import { MihrabPlate } from "@/visual-golden/components/mihrab/MihrabPlate";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import {
  RELATIONSHIP_GROUPS,
  RELATIONSHIP_PEOPLE,
  RELATIONSHIP_SOURCE_NOTE_AR,
  RELATIONSHIP_SOURCE_NOTE_EN,
  type RelationshipGroupId,
  type RelationshipPerson,
} from "@/visual-golden/data/relationships";
import styles from "./RelationshipsPage.module.css";

/** Short node labels; the full name lives in the detail panel and aria-label. */
const SHORT_AR: Record<string, string> = {
  khadijah: "خديجة",
  aishah: "عائشة",
  fatimah: "فاطمة",
  hasan: "الحسن",
  husayn: "الحسين",
  ibrahim: "إبراهيم",
  "abu-bakr": "أبو بكر",
  umar: "عمر",
  uthman: "عثمان",
  ali: "علي",
  hamzah: "حمزة",
  abbas: "العباس",
  "abu-talib": "أبو طالب",
  bilal: "بلال",
  zayd: "زيد",
  jafar: "جعفر",
};

const VIEW = 720;
const CENTER = VIEW / 2;
const RADIUS = 258;

interface NodeLayout {
  person: RelationshipPerson;
  x: number;
  y: number;
  angle: number;
}

function layoutNodes(people: RelationshipPerson[]): NodeLayout[] {
  return people.map((person, index) => {
    const angle = -90 + (index * 360) / people.length;
    const radians = (angle * Math.PI) / 180;
    return {
      person,
      angle,
      x: CENTER + RADIUS * Math.cos(radians),
      y: CENTER + RADIUS * Math.sin(radians),
    };
  });
}

export function RelationshipsPage() {
  const lang = useInstitution((state) => state.lang);
  const isAr = lang === "ar";
  const [selectedId, setSelectedId] = useState(RELATIONSHIP_PEOPLE[0].id);
  const [focusGroup, setFocusGroup] = useState<RelationshipGroupId | "all">("all");

  const nodes = useMemo(() => layoutNodes(RELATIONSHIP_PEOPLE), []);
  const groupsById = useMemo(
    () => new Map(RELATIONSHIP_GROUPS.map((group) => [group.id, group])),
    [],
  );
  const selected =
    RELATIONSHIP_PEOPLE.find((person) => person.id === selectedId) ?? RELATIONSHIP_PEOPLE[0];
  const selectedGroup = groupsById.get(selected.group);

  const isDimmed = (person: RelationshipPerson) =>
    focusGroup !== "all" && person.group !== focusGroup;

  const groupMembers = (groupId: RelationshipGroupId) =>
    RELATIONSHIP_PEOPLE.filter((person) => person.group === groupId);

  return (
    <article className={styles.page} dir={isAr ? "rtl" : "ltr"}>
      <header className={styles.head}>
        <MihrabPlate name="family-camp" position="50% 58%" scrim="strong" />
        <p className={styles.eyebrow}>
          <Network size={15} aria-hidden="true" />
          {isAr ? "السيرة النبوية · خريطة العلاقات" : "The Seerah · Relationship map"}
        </p>
        <h1 className={styles.title}>{isAr ? "الشخصيات والعلاقات" : "Personalities & Relationships"}</h1>
        <p className={styles.lede}>
          {isAr
            ? "من دارت حوله الرسالة، ومن حمله معه: خريطة علاقات ثابتة تربط النبي ﷺ بأهل بيته وأزواجه والخلفاء وأعمامه وأصحابه، مع رابط لكل شخصية إلى موضعها في التطبيق."
            : "The people closest to the message: an established relationship map linking the Prophet ﷺ to his household, his wives, the caliphs, his uncles and his companions — each with a route into the wider product."}
        </p>
        <ul className={styles.stats}>
          <li>
            <strong>{RELATIONSHIP_PEOPLE.length}</strong>
            <span>{isAr ? "شخصية" : "people"}</span>
          </li>
          <li>
            <strong>{RELATIONSHIP_GROUPS.length}</strong>
            <span>{isAr ? "مجموعات" : "groups"}</span>
          </li>
          <li>
            <ShieldCheck size={16} aria-hidden="true" />
            <span>{isAr ? "أسماء نصّية بلا تصوير" : "Text only, no depiction"}</span>
          </li>
        </ul>
      </header>

      <div className={styles.body}>
        <section className={styles.graphPane} data-visual="relationships-graph" aria-label={isAr ? "خريطة العلاقات" : "Relationship map"}>
          <div className={styles.filters} role="group" aria-label={isAr ? "تصفية المجموعات" : "Filter groups"}>
            <button
              type="button"
              className={styles.filter}
              aria-pressed={focusGroup === "all"}
              onClick={() => setFocusGroup("all")}
            >
              {isAr ? "الكل" : "All"}
            </button>
            {RELATIONSHIP_GROUPS.map((group) => (
              <button
                key={group.id}
                type="button"
                className={styles.filter}
                aria-pressed={focusGroup === group.id}
                style={{ "--group": group.color } as React.CSSProperties}
                onClick={() => setFocusGroup(group.id)}
              >
                <span className={styles.filterDot} aria-hidden="true" />
                {isAr ? group.titleAr : group.titleEn}
              </button>
            ))}
          </div>

          <div className={styles.graph} data-relationship-graph="true">
            <svg viewBox={`0 0 ${VIEW} ${VIEW}`} className={styles.svg} aria-hidden="true">
              <defs>
                <radialGradient id="rel-core" cx="50%" cy="42%" r="65%">
                  <stop offset="0%" stopColor="#1c5a44" />
                  <stop offset="70%" stopColor="#0a2a22" />
                  <stop offset="100%" stopColor="#061a16" />
                </radialGradient>
              </defs>
              <circle cx={CENTER} cy={CENTER} r={RADIUS} className={styles.ringOuter} />
              <circle cx={CENTER} cy={CENTER} r={RADIUS * 0.62} className={styles.ringInner} />
              {nodes.map(({ person, x, y }) => (
                <line
                  key={person.id}
                  x1={CENTER}
                  y1={CENTER}
                  x2={x}
                  y2={y}
                  className={styles.spoke}
                  stroke={groupsById.get(person.group)?.color}
                  opacity={isDimmed(person) ? 0.08 : selected.id === person.id ? 0.95 : 0.32}
                  strokeWidth={selected.id === person.id ? 3 : 1.4}
                />
              ))}
              <circle cx={CENTER} cy={CENTER} r={78} fill="url(#rel-core)" className={styles.core} />
              <circle cx={CENTER} cy={CENTER} r={78} className={styles.coreRing} />
            </svg>

            <div className={styles.coreLabel} aria-hidden="true">
              <span>{isAr ? "النبي ﷺ" : "The Prophet ﷺ"}</span>
              <strong>{isAr ? "محمد ﷺ" : "Muhammad ﷺ"}</strong>
            </div>

            {nodes.map(({ person, x, y }) => {
              const group = groupsById.get(person.group);
              const dimmed = isDimmed(person);
              const active = selected.id === person.id;
              return (
                <button
                  key={person.id}
                  type="button"
                  className={`${styles.node} ${active ? styles.nodeActive : ""} ${dimmed ? styles.nodeDimmed : ""}`}
                  style={
                    {
                      left: `${(x / VIEW) * 100}%`,
                      top: `${(y / VIEW) * 100}%`,
                      "--group": group?.color ?? "#e8c547",
                    } as React.CSSProperties
                  }
                  aria-pressed={active}
                  aria-label={`${person.nameAr} — ${person.relationAr}`}
                  onClick={() => setSelectedId(person.id)}
                >
                  <span className={styles.nodeLabel}>{isAr ? SHORT_AR[person.id] ?? person.nameAr : person.nameEn.split(" ")[0]}</span>
                </button>
              );
            })}
          </div>

          <ul className={styles.listView} data-visual="relationships-list" aria-label={isAr ? "الشخصيات حسب المجموعة" : "People by group"}>
            {RELATIONSHIP_GROUPS.map((group) => (
              <li key={group.id}>
                <h2 style={{ "--group": group.color } as React.CSSProperties}>
                  <span className={styles.filterDot} aria-hidden="true" />
                  {isAr ? group.titleAr : group.titleEn}
                </h2>
                <div className={styles.chips}>
                  {groupMembers(group.id).map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      className={styles.chip}
                      aria-pressed={selected.id === person.id}
                      onClick={() => setSelectedId(person.id)}
                    >
                      {isAr ? person.nameAr : person.nameEn}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <aside className={styles.detail} data-visual="relationships-detail" aria-live="polite">
          <p className={styles.detailGroup} style={{ "--group": selectedGroup?.color } as React.CSSProperties}>
            <span className={styles.filterDot} aria-hidden="true" />
            {isAr ? selectedGroup?.titleAr : selectedGroup?.titleEn}
          </p>
          <h2 className={styles.detailName}>{isAr ? selected.nameAr : selected.nameEn}</h2>
          <p className={styles.detailRelation}>{isAr ? selected.relationAr : selected.relationEn}</p>
          <p className={styles.detailNote}>{isAr ? selected.noteAr : selected.noteEn}</p>

          <div className={styles.links}>
            <p className={styles.linksTitle}>{isAr ? "امتداد في التطبيق" : "Continue in the product"}</p>
            {selected.links.map((link) => (
              <Link key={link.href} href={link.href} className={styles.link}>
                <span>{isAr ? link.labelAr : link.labelEn}</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            ))}
          </div>

          <p className={styles.detailSource}>
            {isAr
              ? "المصدر: كتب السيرة والتراجم المعتمدة. هذه بطاقة تعريفية لا سيرة كاملة."
              : "Source: the established biographical works. This is an identification card, not a full biography."}
          </p>
        </aside>
      </div>

      <footer className={styles.foot}>
        <ShieldCheck size={17} aria-hidden="true" />
        <p>{isAr ? RELATIONSHIP_SOURCE_NOTE_AR : RELATIONSHIP_SOURCE_NOTE_EN}</p>
      </footer>
    </article>
  );
}
