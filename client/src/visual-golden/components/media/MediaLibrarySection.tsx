import { useMemo, useState } from "react";
import { CheckCircle2, ExternalLink, Play, Search, ShieldAlert, X, XCircle } from "lucide-react";
import { DISCOVERED_MEDIA_CATALOG } from "@/visual-golden/data/media-discovery.generated";
import { KIDS_EMBED_VERDICTS } from "@/visual-golden/data/kids-embed-verdicts.generated";
import {
  MEDIA_REVIEW_GATE_LABELS,
  isMediaGatePassed,
  isMediaRecordApproved,
  type MediaReviewGateKey,
} from "@/visual-golden/services/media/review-gates";
import type { MediaDiscoveryRecord } from "@/visual-golden/services/media/types";
import styles from "./MediaLibrarySection.module.css";

type Props = {
  kind: "kids" | "seerah";
  title: string;
  subtitle: string;
  /** Kids source shelves show publisher attribution instead of a review gate. */
  showReviewGates?: boolean;
  /**
   * In-platform playback hook (kids only). When provided, a card that the
   * provider confirmed embeddable opens on the in-app TV instead of leaving
   * the page. The external source stays as a visible attribution link.
   */
  onPlayInPlatform?: (videoId: string) => void;
};

/**
 * The live provider verdicts are the playback gate for in-platform embedding:
 * a video opens on the TV only when the provider confirmed it is public and
 * embeddable at the verdict timestamp.
 */
const EMBEDDABLE_KIDS_IDS = new Set(
  KIDS_EMBED_VERDICTS.filter((verdict) => verdict.embeddable).map((verdict) => verdict.videoId),
);

const isKidsEmbeddable = (record: MediaDiscoveryRecord) => {
  const videoId = record.video_id;
  return videoId !== null && videoId !== undefined && EMBEDDABLE_KIDS_IDS.has(videoId);
};

const GATE_ORDER = Object.keys(MEDIA_REVIEW_GATE_LABELS) as MediaReviewGateKey[];
const KIDS_CATEGORIES = new Set(["kids", "القرآن الكريم للأطفال"]);

const belongsToKind = (record: MediaDiscoveryRecord, kind: Props["kind"]) =>
  kind === "kids" ? KIDS_CATEGORIES.has(record.category ?? "") : !KIDS_CATEGORIES.has(record.category ?? "");

const displayTitle = (record: MediaDiscoveryRecord) =>
  record.title_ar?.trim() || record.title_original?.trim() || record.id;

const thumbnailFor = (record: MediaDiscoveryRecord) =>
  record.thumbnail_url ??
  (record.video_id ? `https://i.ytimg.com/vi/${record.video_id}/hqdefault.jpg` : null);

/**
 * Provider thumbnails are hot-linked from i.ytimg.com; when the network or the
 * provider blocks them, fall back to the styled plate instead of a broken-image
 * icon. The card keeps its title/channel attribution either way.
 */
function ThumbImage({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className={styles.thumbFallback} aria-hidden="true">
        <Play size={22} />
      </span>
    );
  }
  return <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} />;
}

const formatDuration = (seconds: number | null) => {
  if (!seconds || seconds <= 0) return null;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} دقيقة`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} ساعة و${rest} دقيقة` : `${hours} ساعة`;
};

const provenanceLabel = (record: MediaDiscoveryRecord) =>
  `${record.provenance.sourceFile} · سطر ${record.provenance.sourceRow}`;

export function MediaLibrarySection({ kind, title, subtitle, showReviewGates = true, onPlayInPlatform }: Props) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [channel, setChannel] = useState("all");
  const [speaker, setSpeaker] = useState("all");
  const [selected, setSelected] = useState<MediaDiscoveryRecord | null>(null);
  const [visibleCount, setVisibleCount] = useState(12);

  const inPlatform = kind === "kids" && onPlayInPlatform !== undefined;

  const records = useMemo(() => {
    const base = DISCOVERED_MEDIA_CATALOG.filter((record) => belongsToKind(record, kind));
    // In-platform kids library: only offer the videos the provider confirmed
    // embeddable. The handful the provider refused are not shown as playable —
    // they remain in the governed discovery ledger with their real status.
    return inPlatform ? base.filter(isKidsEmbeddable) : base;
  }, [inPlatform, kind]);
  const approvedCount = useMemo(
    () => records.filter((record) => isMediaRecordApproved(record)).length,
    [records],
  );
  const categories = useMemo(
    () => ["all", ...new Set(records.map((record) => record.category).filter((item): item is string => Boolean(item)))],
    [records],
  );
  const channels = useMemo(
    () => ["all", ...new Set(records.map((record) => record.channel_name).filter((item): item is string => Boolean(item)))],
    [records],
  );
  const speakers = useMemo(
    () => ["all", ...new Set(records.map((record) => record.speaker).filter((item): item is string => Boolean(item)))],
    [records],
  );
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("ar");
    return records.filter((record) => {
      if (category !== "all" && record.category !== category) return false;
      if (channel !== "all" && record.channel_name !== channel) return false;
      if (speaker !== "all" && record.speaker !== speaker) return false;
      if (!normalized) return true;
      return [
        record.title_ar,
        record.title_original,
        record.channel_name,
        record.category,
        record.subcategory,
        record.series_name,
        record.speaker,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("ar")
        .includes(normalized);
    });
  }, [category, channel, query, records, speaker]);
  const visible = filtered.slice(0, visibleCount);

  const resetPaging = () => setVisibleCount(12);

  const canPlayInPlatform = kind === "kids" && onPlayInPlatform !== undefined;

  return (
    <section className={styles.section} aria-labelledby={`${kind}-media-title`} data-visual="media-library" data-media-kind={kind}>
      <div className={styles.heading}>
        <div>
          <span className={styles.eyebrow}>
            <ShieldAlert size={15} /> {showReviewGates ? "كتالوج استحواذ موثّق المصدر" : "فيديوهات من قنواتها الأصلية"}
          </span>
          <h2 id={`${kind}-media-title`}>{title}</h2>
          <p>{subtitle}</p>
        </div>
        <div className={styles.count} aria-label={showReviewGates ? `عدد السجلات ${records.length}، المعتمد للنشر ${approvedCount}` : `عدد المواد ${records.length}، القنوات ${Math.max(0, channels.length - 1)}`}>
          <strong>{records.length}</strong>
          <span>{showReviewGates ? "سجلًا في الكتالوج الموحّد" : "مادة من مصادرها الأصلية"}</span>
          <span>{showReviewGates ? `${approvedCount} معتمد للنشر` : `${Math.max(0, channels.length - 1)} قناة`}</span>
        </div>
      </div>

      {showReviewGates ? (
        <div className={styles.notice} role="note">
          <ShieldAlert size={17} />
          <span>
            كل مادة هنا مسجّلة في كتالوج الاستحواذ الموحّد بوصفها <b>قيد المراجعة</b>: الحقوق غير محسومة،
            والتضمين غير مختبر، والمراجعة التحريرية والدينية لم تكتمل. لا يوجد تشغيل داخلي قبل اجتياز كل
            بوابات الاعتماد؛ زر «فتح المصدر» ينقلك إلى الصفحة الرسمية على YouTube فقط.
          </span>
        </div>
      ) : (
        <div className={styles.notice} role="note">
          <Play size={17} />
          <span>
            الحلقات تُشغَّل داخل المنصة عبر مشغّل يوتيوب الرسمي باسم قناتها الأصلية، ولا تُستضاف
            ملفاتها على المنصة. رابط «المصدر» أسفل كل مادة هو نسبة القناة، يفتح صفحة الفيديو الرسمية
            فقط عند الرغبة في مراجعتها.
          </span>
        </div>
      )}

      <div className={styles.toolbar}>
        <label className={styles.search}>
          <Search size={17} aria-hidden="true" />
          <span className="sr-only">ابحث في الكتالوج</span>
          <input
            value={query}
            onChange={(event) => { setQuery(event.target.value); resetPaging(); }}
            placeholder="ابحث بالعنوان أو القناة أو السلسلة"
          />
        </label>
        <div className={styles.chips} aria-label="تصنيف المواد">
          {categories.map((item) => (
            <button key={item} type="button" data-active={category === item} onClick={() => { setCategory(item); resetPaging(); }}>
              {item === "all" ? "الكل" : item}
            </button>
          ))}
        </div>
        {kind === "seerah" ? (
          <>
            <div className={styles.filterLabel}>حسب القناة</div>
            <div className={styles.chips} aria-label="تصفية حسب القناة">
              {channels.map((item) => (
                <button key={item} type="button" data-active={channel === item} onClick={() => { setChannel(item); resetPaging(); }}>
                  {item === "all" ? "كل القنوات" : item}
                </button>
              ))}
            </div>
            <div className={styles.filterLabel}>حسب الشيخ</div>
            <div className={styles.chips} aria-label="تصفية حسب الشيخ">
              {speakers.map((item) => (
                <button key={item} type="button" data-active={speaker === item} onClick={() => { setSpeaker(item); resetPaging(); }}>
                  {item === "all" ? "كل الشيوخ" : item}
                </button>
              ))}
            </div>
          </>
        ) : null}
      </div>

      <div className={styles.grid}>
        {visible.map((record) => {
          const thumbnail = thumbnailFor(record);
          const duration = formatDuration(record.duration_seconds);
          const title = displayTitle(record);
          const channelName = record.channel_name ?? "قناة غير موثقة";
          const opensPlatform = inPlatform && isKidsEmbeddable(record);
          return (
            <article className={styles.card} key={record.id}>
              <button
                className={styles.cardButton}
                type="button"
                onClick={() => (opensPlatform && record.video_id ? onPlayInPlatform?.(record.video_id) : setSelected(record))}
                aria-label={
                  opensPlatform
                    ? `تشغيل ${title} داخل المنصة من قناة ${channelName}`
                    : showReviewGates
                      ? `عرض تفاصيل المراجعة لـ ${title}`
                      : `عرض تفاصيل ${title}`
                }
              >
                <span className={styles.thumb}>
                  {thumbnail ? <ThumbImage src={thumbnail} /> : <span className={styles.thumbFallback} aria-hidden="true" />}
                  <span className={styles.play}>
                    {opensPlatform ? <Play size={16} fill="currentColor" /> : showReviewGates ? <ShieldAlert size={16} /> : <ExternalLink size={16} />}
                  </span>
                  <b>
                    {opensPlatform ? "مشغّل داخلي" : showReviewGates ? (isMediaRecordApproved(record) ? "معتمد" : "قيد المراجعة") : "يوتيوب"}
                  </b>
                </span>
                <span className={styles.body}>
                  <strong>{title}</strong>
                  <small>{channelName}{record.series_name ? ` · ${record.series_name}` : ""}</small>
                  <em>{record.category ?? "غير مصنّف"}{record.episode_number ? ` · حلقة ${record.episode_number}` : ""}{duration ? ` · ${duration}` : ""}</em>
                </span>
              </button>
              <div className={styles.source}>
                {opensPlatform ? (
                  <>
                    <span>اسم القناة: {channelName}</span>
                    {record.official_url ? (
                      <a href={record.official_url} target="_blank" rel="noopener noreferrer" aria-label={`فتح المصدر الرسمي لـ ${title} (موقع خارجي)`}>
                        المصدر <ExternalLink size={13} />
                      </a>
                    ) : null}
                    <button type="button" className={styles.sourceDetails} onClick={() => setSelected(record)}>
                      تفاصيل المصدر
                    </button>
                  </>
                ) : (
                  <>
                    <span>المصدر: صفحة الفيديو على YouTube</span>
                    {record.official_url ? (
                      <a href={record.official_url} target="_blank" rel="noopener noreferrer">فتح المصدر <ExternalLink size={13} /></a>
                    ) : null}
                    <span>القناة/الناشر: {channelName}</span>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {!visible.length && <p className={styles.empty}>لا توجد نتائج مطابقة. جرّب كلمة بحث أو تصنيفًا آخر.</p>}
      {visible.length < filtered.length && (
        <button className={styles.more} type="button" onClick={() => setVisibleCount((count) => count + 12)}>
          عرض المزيد من المواد ({filtered.length - visible.length} متبقية)
        </button>
      )}

      {selected ? (
        <div className={styles.modalBackdrop} role="presentation" onClick={() => setSelected(null)}>
          <div
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="media-dialog-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button className={styles.close} type="button" onClick={() => setSelected(null)} aria-label="إغلاق">
              <X size={20} />
            </button>
            <h3 id="media-dialog-title">{displayTitle(selected)}</h3>
            <p className={styles.modalMeta}>
              {selected.channel_name ?? "قناة غير موثقة"} · {selected.category ?? "غير مصنّف"}
              {selected.series_name ? ` · ${selected.series_name}` : ""}
            </p>

            {showReviewGates ? (
              <div className={styles.gateGrid} aria-label="بوابات المراجعة">
                {GATE_ORDER.map((gate) => {
                  const passed = isMediaGatePassed(gate, selected[gate]);
                  return (
                    <div key={gate} className={styles.gate} data-passed={passed}>
                      {passed ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                      <span>{MEDIA_REVIEW_GATE_LABELS[gate]}</span>
                      <b>{selected[gate] ?? "UNKNOWN"}</b>
                    </div>
                  );
                })}
              </div>
            ) : null}

            <div className={styles.modalSource}>
              <strong>المصدر والناشر</strong>
              {selected.official_url ? (
                <span>المصدر: <a href={selected.official_url} target="_blank" rel="noopener noreferrer">صفحة الفيديو الأصلية</a></span>
              ) : null}
              {selected.channel_url ? (
                <span>القناة/الناشر: <a href={selected.channel_url} target="_blank" rel="noopener noreferrer">{selected.channel_name ?? selected.channel_url}</a></span>
              ) : null}
              <span>سجل الاستحواذ: {provenanceLabel(selected)}</span>
              <span>بصمة الإدخال: <code className={styles.hash}>{selected.provenance.inputSha256.slice(0, 16)}…</code></span>
              {showReviewGates && selected.review_next_action ? <span>الخطوة التالية: {selected.review_next_action}</span> : null}
              {showReviewGates && selected.notes ? <small>{selected.notes}</small> : null}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
