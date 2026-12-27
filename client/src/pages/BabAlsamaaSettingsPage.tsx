import { useEffect, useState } from "react";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLanguage } from "@/contexts/LanguageContext";
import { useProgress } from "@/contexts/ProgressContext";
import {
  useBabAlsamaa,
  useBabAlsamaaAnalytics,
  useEmotionalDetection,
} from "@/hooks/useBabAlsamaa";
import {
  useSpiritualNotifications,
  type NotificationSettings,
} from "@/services/spiritualNotifications";
import { cn } from "@/lib/utils";
import { LegacyIcon } from "@/components/common/LegacyIcon";
import { MihrabPlate } from "@/visual-golden/components/mihrab/MihrabPlate";
import styles from "@/visual-golden/pages/BabAlsamaaSettingsPage.module.css";

const NOTIFICATION_TYPES = [
  { key: "motivation", label: "تحفيزية", icon: "auto_awesome" },
  { key: "reminder", label: "تذكيرية", icon: "schedule" },
  { key: "comfort", label: "مواساة", icon: "favorite" },
  { key: "gratitude", label: "شكر وامتنان", icon: "star" },
  { key: "night", label: "ليلية", icon: "dark_mode" },
] as const;

const TYPE_LABELS: Record<string, string> = {
  motivation: "تحفيزية",
  reminder: "تذكيرية",
  comfort: "مواساة",
  gratitude: "شكر وامتنان",
  night: "ليلية",
  dawn: "فجرية",
};

const MOOD_ICONS: Record<string, string> = {
  happy: "auto_awesome",
  sad: "favorite",
  fear: "shield",
  anger: "priority_high",
  confused: "help",
  hopeful: "star",
  neutral: "circle",
};

const DEFAULT_SETTINGS: NotificationSettings = {
  enabled: true,
  frequency: "moderate",
  quietHours: { start: "23:00", end: "06:00" },
  enabledTypes: ["motivation", "reminder", "comfort"],
  randomMode: true,
  emotionalDetection: true,
  nightMode: true,
};

interface BabHistoryEntry {
  id?: number | string;
  message?: string;
  timestamp: string;
}

interface NotificationHistoryEntry {
  title?: string;
  message?: string;
  type?: string;
  timestamp: string;
}

export default function BabAlsamaaSettingsPage() {
  const { isRTL } = useLanguage();
  const { updateLastVisited } = useProgress();
  const {
    isNotificationsEnabled,
    enableNotifications,
    disableNotifications,
    openBab,
  } = useBabAlsamaa();

  const {
    settings,
    updateSettings,
    testNotification,
    getHistory,
    clearHistory,
  } = useSpiritualNotifications();

  const {
    totalOpens,
    autoOpens,
    manualOpens,
    notificationOpens,
    lastOpened,
    getHistory: getBabHistory,
    clearHistory: clearBabHistory,
  } = useBabAlsamaaAnalytics();

  const { getMoodAnalytics } = useEmotionalDetection();

  const [activeTab, setActiveTab] = useState("notifications");
  const [customQuietStart, setCustomQuietStart] = useState(settings.quietHours.start);
  const [customQuietEnd, setCustomQuietEnd] = useState(settings.quietHours.end);
  const [quietSaved, setQuietSaved] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [backupNote, setBackupNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [resetNote, setResetNote] = useState<string | null>(null);

  useEffect(() => {
    updateLastVisited("/bab-alsamaa-settings");
  }, [updateLastVisited]);

  const handleNotificationToggle = async (enabled: boolean) => {
    if (enabled) {
      const success = await enableNotifications();
      setPermissionDenied(!success);
    } else {
      setPermissionDenied(false);
      disableNotifications();
    }
  };

  const handleQuietHoursUpdate = () => {
    updateSettings({
      quietHours: {
        start: customQuietStart,
        end: customQuietEnd,
      },
    });
    setQuietSaved(true);
    window.setTimeout(() => setQuietSaved(false), 2400);
  };

  const moodAnalytics = getMoodAnalytics();
  const moodDistribution = Object.entries(moodAnalytics.last7Days as Record<string, number>).map(
    ([mood, count]) => {
      const total = Object.values(moodAnalytics.last7Days as Record<string, number>).reduce(
        (sum, value) => sum + value,
        0,
      );
      return {
        mood,
        count,
        percentage: total > 0 ? Math.round((count / total) * 100) : 0,
      };
    },
  );

  const getMoodLabel = (mood: string) => {
    const labels: Record<string, string> = {
      happy: "سعيد",
      sad: "حزين",
      fear: "خائف",
      anger: "غاضب",
      confused: "محتار",
      hopeful: "متفائل",
      neutral: "عادي",
    };
    return labels[mood] || mood;
  };
  const moodIcon = (mood: string) => MOOD_ICONS[mood] ?? "circle";
  const typeLabel = (type?: string) => (type ? TYPE_LABELS[type] ?? type : "عامة");

  const babHistory = getBabHistory() as BabHistoryEntry[];
  const notificationHistory = getHistory() as NotificationHistoryEntry[];

  const handleExport = () => {
    const data = {
      settings,
      history: babHistory,
      moodHistory: moodAnalytics,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "bab-alsamaa-backup.json";
    a.click();
    URL.revokeObjectURL(url);
    setBackupNote({ ok: true, text: "تم تنزيل نسخة احتياطية بصيغة JSON." });
  };

  const handleImport = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const data = JSON.parse(String(event.target?.result ?? ""));
          if (data && data.settings) {
            updateSettings(data.settings);
            setBackupNote({ ok: true, text: "تم استيراد الإعدادات من النسخة الاحتياطية." });
          } else {
            setBackupNote({ ok: false, text: "ملف البيانات لا يحتوي إعدادات صالحة." });
          }
        } catch {
          setBackupNote({ ok: false, text: "خطأ في قراءة ملف البيانات — تأكد أنه JSON صالح." });
        }
      };
      reader.readAsText(file);
    };
    input.click();
  };

  const handleResetAll = () => {
    clearBabHistory();
    clearHistory();
    try {
      localStorage.removeItem("user-mood-history");
      updateSettings(DEFAULT_SETTINGS);
    } catch {
      // Storage unavailable: nothing else to clear.
    }
    setResetNote("تم مسح سجل الزيارات والإشعارات والمزاج.");
  };

  const handleResetSettings = () => {
    updateSettings(DEFAULT_SETTINGS);
    setCustomQuietStart(DEFAULT_SETTINGS.quietHours.start);
    setCustomQuietEnd(DEFAULT_SETTINGS.quietHours.end);
    setResetNote("تمت إعادة الإعدادات إلى الوضع الافتراضي.");
  };

  return (
    <main className={styles.page} dir={isRTL ? "rtl" : "ltr"} lang="ar" data-visual="bab-alsamaa-settings">
      <div className={styles.inner}>
        {/* ---- Hero: heavens-gate plate + title + live status ---- */}
        <header className={styles.hero}>
          <MihrabPlate name="heavens-gate" position="50% 42%" scrim="strong" />
          <span className={styles.heroFrame} aria-hidden="true" />
          <p className={styles.eyebrow}>
            <LegacyIcon name="door_open" />
            باب السماء · إعدادات التجربة الروحانية
          </p>
          <h1>إعدادات باب السماء</h1>
          <p className={styles.tagline}>تخصيص تجربتك الروحانية الشخصية</p>

          <ul className={styles.heroStats}>
            <li>
              <strong>{totalOpens}</strong>
              <span>إجمالي الزيارات</span>
            </li>
            <li>
              <strong>{autoOpens}</strong>
              <span>إشعارات تلقائية</span>
            </li>
            <li>
              <strong>{manualOpens}</strong>
              <span>زيارات يدوية</span>
            </li>
            <li>
              <span
                className={cn(styles.heroStatus, lastOpened && styles.heroStatusOn)}
                aria-label={lastOpened ? "الباب نشط" : "الباب غير نشط"}
              >
                <i aria-hidden="true" />
                {lastOpened ? "نشط" : "غير نشط"}
              </span>
              <span>{lastOpened ? "آخر زيارة مسجّلة" : "لم تُسجّل زيارة بعد"}</span>
            </li>
          </ul>
        </header>

        <Tabs value={activeTab} onValueChange={setActiveTab} className={styles.tabs}>
          <TabsList className={styles.tabList}>
            <TabsTrigger value="notifications" className={styles.tabTrigger}>
              <LegacyIcon name="notifications" />
              الإشعارات
            </TabsTrigger>
            <TabsTrigger value="analytics" className={styles.tabTrigger}>
              <LegacyIcon name="analytics" />
              الإحصائيات
            </TabsTrigger>
            <TabsTrigger value="mood" className={styles.tabTrigger}>
              <LegacyIcon name="psychology" />
              المزاج
            </TabsTrigger>
            <TabsTrigger value="advanced" className={styles.tabTrigger}>
              <LegacyIcon name="tune" />
              متقدم
            </TabsTrigger>
          </TabsList>

          {/* ---- Notifications ---- */}
          <TabsContent value="notifications" className={styles.tabBody}>
            <div className={styles.twoCol}>
              <section className={styles.card}>
                <h3 className={styles.cardTitle}>
                  <LegacyIcon name="notifications" />
                  إعدادات الإشعارات
                </h3>

                <div className={styles.toggleBox}>
                  <div>
                    <strong>تفعيل الإشعارات الروحانية</strong>
                    <span>اسمح لباب السماء بمناداتك في أوقات مناسبة</span>
                  </div>
                  <Switch
                    aria-label="تفعيل الإشعارات الروحانية"
                    checked={isNotificationsEnabled}
                    onCheckedChange={handleNotificationToggle}
                  />
                </div>

                {permissionDenied && (
                  <p className={styles.notice} role="alert">
                    الإشعارات غير مسموح بها في هذا المتصفح. فعّل السماح للإشعارات من إعدادات الموقع ثم
                    أعد المحاولة.
                  </p>
                )}

                <div className={styles.fieldRow}>
                  <label htmlFor="notif-frequency">تكرار الإشعارات</label>
                  <Select
                    value={settings.frequency}
                    onValueChange={(value: NotificationSettings["frequency"]) =>
                      updateSettings({ frequency: value })
                    }
                  >
                    <SelectTrigger id="notif-frequency" className={styles.select}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="minimal">أقل ما يمكن (كل 3 ساعات)</SelectItem>
                      <SelectItem value="moderate">متوسط (كل ساعتين)</SelectItem>
                      <SelectItem value="frequent">كثير (كل ساعة)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className={styles.fieldRow}>
                  <span className={styles.fieldLabel}>ساعات الهدوء</span>
                  <div className={styles.quietGrid}>
                    <div>
                      <label htmlFor="quiet-start">من</label>
                      <input
                        id="quiet-start"
                        type="time"
                        className={styles.timeBox}
                        value={customQuietStart}
                        onChange={(e) => setCustomQuietStart(e.target.value)}
                      />
                    </div>
                    <div>
                      <label htmlFor="quiet-end">إلى</label>
                      <input
                        id="quiet-end"
                        type="time"
                        className={styles.timeBox}
                        value={customQuietEnd}
                        onChange={(e) => setCustomQuietEnd(e.target.value)}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    className={cn(styles.btn, styles.btnGold, styles.btnFull)}
                    onClick={handleQuietHoursUpdate}
                    data-quiet-saved={quietSaved ? "true" : undefined}
                  >
                    <LegacyIcon name={quietSaved ? "check_circle" : "schedule"} />
                    {quietSaved ? "تم حفظ ساعات الهدوء" : "حفظ ساعات الهدوء"}
                  </button>
                </div>

                <hr className={styles.rule} />

                <h4 className={styles.sectionTitle}>أنواع الإشعارات المفعلة</h4>
                <div className={styles.logList} style={{ maxHeight: "none" }}>
                  {NOTIFICATION_TYPES.map((type) => (
                    <div key={type.key} className={styles.typeRow}>
                      <span>
                        <LegacyIcon name={type.icon} />
                        {type.label}
                      </span>
                      <Switch
                        aria-label={type.label}
                        checked={settings.enabledTypes.includes(type.key)}
                        onCheckedChange={(checked) => {
                          const types = checked
                            ? [...settings.enabledTypes, type.key]
                            : settings.enabledTypes.filter((t) => t !== type.key);
                          updateSettings({ enabledTypes: types });
                        }}
                      />
                    </div>
                  ))}
                </div>
              </section>

              <section className={styles.card}>
                <h3 className={styles.cardTitle}>
                  <LegacyIcon name="psychology" />
                  الذكاء العاطفي
                </h3>

                <div className={styles.typeRow} style={{ alignItems: "flex-start" }}>
                  <div>
                    <strong style={{ color: "var(--gold-200)", fontFamily: "var(--font-display)", fontSize: 15 }}>
                      الوضع العشوائي
                    </strong>
                    <p style={{ margin: "2px 0 0", fontSize: 12.5, color: "var(--ink-mute)" }}>
                      إشعارات مفاجئة في أوقات عشوائية
                    </p>
                  </div>
                  <Switch
                    aria-label="الوضع العشوائي"
                    checked={settings.randomMode}
                    onCheckedChange={(checked) => updateSettings({ randomMode: checked })}
                  />
                </div>

                <div className={styles.typeRow} style={{ alignItems: "flex-start" }}>
                  <div>
                    <strong style={{ color: "var(--gold-200)", fontFamily: "var(--font-display)", fontSize: 15 }}>
                      كشف الحالة العاطفية
                    </strong>
                    <p style={{ margin: "2px 0 0", fontSize: 12.5, color: "var(--ink-mute)" }}>
                      تحليل نشاطك لإرسال إشعارات مناسبة
                    </p>
                  </div>
                  <Switch
                    aria-label="كشف الحالة العاطفية"
                    checked={settings.emotionalDetection}
                    onCheckedChange={(checked) => updateSettings({ emotionalDetection: checked })}
                  />
                </div>

                <div className={styles.typeRow} style={{ alignItems: "flex-start" }}>
                  <div>
                    <strong style={{ color: "var(--gold-200)", fontFamily: "var(--font-display)", fontSize: 15 }}>
                      الوضع الليلي
                    </strong>
                    <p style={{ margin: "2px 0 0", fontSize: 12.5, color: "var(--ink-mute)" }}>
                      إشعارات خاصة بالليل بعد منتصف الليل
                    </p>
                  </div>
                  <Switch
                    aria-label="الوضع الليلي"
                    checked={settings.nightMode}
                    onCheckedChange={(checked) => updateSettings({ nightMode: checked })}
                  />
                </div>

                <hr className={styles.rule} />

                <h4 className={styles.sectionTitle}>اختبار النظام</h4>
                <div className={styles.btnRow}>
                  <button type="button" className={styles.btn} onClick={testNotification}>
                    <LegacyIcon name="science" />
                    اختبار إشعار
                  </button>
                  <button type="button" className={styles.btn} onClick={() => openBab("manual")}>
                    <LegacyIcon name="door_open" />
                    فتح الباب
                  </button>
                </div>
              </section>
            </div>
          </TabsContent>

          {/* ---- Analytics ---- */}
          <TabsContent value="analytics" className={styles.tabBody}>
            <div className={styles.twoCol}>
              <section className={styles.card}>
                <h3 className={styles.cardTitle}>
                  <LegacyIcon name="trending_up" />
                  إحصائيات الاستخدام
                </h3>

                <div className={styles.statGrid}>
                  <div className={styles.statBox}>
                    <strong>{totalOpens}</strong>
                    <span>إجمالي الزيارات</span>
                  </div>
                  <div className={styles.statBox}>
                    <strong>{autoOpens}</strong>
                    <span>إشعارات تلقائية</span>
                  </div>
                </div>

                <div>
                  <div className={styles.statRow}>
                    <span>الزيارات اليدوية</span>
                    <span className={styles.badge}>{manualOpens}</span>
                  </div>
                  <div className={styles.statRow}>
                    <span>عبر الإشعارات</span>
                    <span className={styles.badge}>{notificationOpens}</span>
                  </div>
                  <div className={styles.statRow}>
                    <span>آخر زيارة</span>
                    <span className={styles.badge}>
                      {lastOpened ? lastOpened.toLocaleDateString("ar-SA") : "لم تزر بعد"}
                    </span>
                  </div>
                </div>

                <hr className={styles.rule} />

                <h4 className={styles.sectionTitle}>تاريخ الاستخدام</h4>
                {babHistory.length > 0 ? (
                  <div className={styles.logList}>
                    {babHistory.slice(0, 10).map((entry, index) => (
                      <div key={`${entry.timestamp}-${index}`} className={styles.logItem}>
                        <div className={styles.logItemMain}>
                          <strong>
                            <LegacyIcon name="format_quote" />
                            <span className="truncate">{entry.message || "زيارة للباب"}</span>
                          </strong>
                        </div>
                        <time dateTime={entry.timestamp}>
                          {new Date(entry.timestamp).toLocaleDateString("ar-SA")}
                        </time>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className={styles.emptyLog}>لا توجد زيارات مسجّلة بعد — افتح الباب لتبدأ.</div>
                )}
              </section>

              <section className={styles.card}>
                <h3 className={styles.cardTitle}>
                  <LegacyIcon name="notifications" />
                  تاريخ الإشعارات
                </h3>

                {notificationHistory.length > 0 ? (
                  <div className={styles.logList}>
                    {notificationHistory.slice(0, 15).map((notification, index) => (
                      <div key={`${notification.timestamp}-${index}`} className={styles.logItem}>
                        <div className={styles.logItemMain}>
                          <strong>
                            <LegacyIcon name="notifications_active" />
                            {notification.title}
                          </strong>
                          <p>{notification.message}</p>
                          <time dateTime={notification.timestamp}>
                            {new Date(notification.timestamp).toLocaleDateString("ar-SA")}
                          </time>
                        </div>
                        <div className={styles.logMeta}>
                          <span className={styles.badge}>{typeLabel(notification.type)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className={styles.emptyLog}>لم تُرسل إشعارات بعد — جرّب «اختبار إشعار».</div>
                )}

                <button
                  type="button"
                  className={cn(styles.btn, styles.btnDanger, styles.btnFull)}
                  onClick={clearHistory}
                  disabled={notificationHistory.length === 0}
                >
                  <LegacyIcon name="delete" />
                  مسح تاريخ الإشعارات
                </button>
              </section>
            </div>
          </TabsContent>

          {/* ---- Mood ---- */}
          <TabsContent value="mood" className={styles.tabBody}>
            <div className={styles.twoCol}>
              <section className={styles.card}>
                <h3 className={styles.cardTitle}>
                  <LegacyIcon name="favorite" />
                  تحليل حالتك العاطفية
                </h3>

                <h4 className={styles.sectionTitle}>توزيع المشاعر — آخر 7 أيام</h4>
                {moodDistribution.length > 0 ? (
                  <div>
                    {moodDistribution.map((item) => (
                      <div key={item.mood} className={styles.moodRow}>
                        <span className={styles.moodName}>
                          <LegacyIcon name={moodIcon(item.mood)} />
                          {getMoodLabel(item.mood)}
                        </span>
                        <div className={styles.moodTrack} role="presentation">
                          <div className={styles.moodFill} style={{ width: `${item.percentage}%` }} />
                        </div>
                        <span className={styles.moodPct}>{item.percentage}%</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className={styles.emptyLog}>
                    لا توجد قراءات مزاج في آخر 7 أيام — تُسجَّل تلقائيًا من تفاعلك مع باب السماء.
                  </div>
                )}

                <hr className={styles.rule} />

                <div className={styles.dominant}>
                  <h4>مزاجك السائد</h4>
                  <strong>{getMoodLabel(moodAnalytics.dominantMood)}</strong>
                  <p>محسوب من قراءات الأيام السبعة الماضية</p>
                </div>
              </section>

              <section className={styles.card}>
                <h3 className={styles.cardTitle}>
                  <LegacyIcon name="lightbulb" />
                  نصائح شخصية
                </h3>

                {moodAnalytics.dominantMood === "sad" && (
                  <div className={styles.tip}>
                    <h5>
                      <LegacyIcon name="favorite" />
                      نصائح للحزن
                    </h5>
                    <ul>
                      <li>• أكثر من الاستغفار والذكر</li>
                      <li>• اقرأ سورة الضحى</li>
                      <li>• تذكّر أن الله معك</li>
                    </ul>
                  </div>
                )}

                {moodAnalytics.dominantMood === "happy" && (
                  <div className={styles.tip}>
                    <h5>
                      <LegacyIcon name="star" />
                      نصائح للسعادة
                    </h5>
                    <ul>
                      <li>• احمد الله على نعمه</li>
                      <li>• شارك السعادة مع الآخرين</li>
                      <li>• ادعُ لمن تحب</li>
                    </ul>
                  </div>
                )}

                <div className={styles.tip}>
                  <h5>
                    <LegacyIcon name="auto_awesome" />
                    توصية
                  </h5>
                  <p>
                    بناءً على حالتك العاطفية، ننصحك بزيارة باب السماء
                    {moodAnalytics.dominantMood === "sad"
                      ? " للحصول على دعاء مواساة"
                      : moodAnalytics.dominantMood === "happy"
                        ? " لشكر الله على نعمه"
                        : " للحصول على دعاء مناسب لحالتك"}
                    .
                  </p>
                </div>

                <button
                  type="button"
                  className={cn(styles.btn, styles.btnGold, styles.btnFull)}
                  onClick={() => openBab("manual")}
                >
                  <LegacyIcon name="door_open" />
                  ادخل باب السماء الآن
                </button>
              </section>
            </div>
          </TabsContent>

          {/* ---- Advanced ---- */}
          <TabsContent value="advanced" className={styles.tabBody}>
            <div className={styles.twoCol}>
              <section className={styles.card}>
                <h3 className={styles.cardTitle}>
                  <LegacyIcon name="download" />
                  النسخ الاحتياطي
                </h3>
                <p className={styles.tagline} style={{ margin: 0, fontSize: 14, fontFamily: "var(--font-ui)", color: "var(--ink-soft)" }}>
                  صدِّر إعداداتك وسجلّك في ملف JSON، أو استعده من نسخة سابقة.
                </p>
                <div className={styles.btnRow}>
                  <button type="button" className={styles.btn} onClick={handleExport}>
                    <LegacyIcon name="download" />
                    تصدير البيانات
                  </button>
                  <button type="button" className={styles.btn} onClick={handleImport}>
                    <LegacyIcon name="upload" />
                    استيراد البيانات
                  </button>
                </div>
                {backupNote && (
                  <p className={styles.notice} role="status" style={backupNote.ok ? { borderColor: "rgba(127,224,168,0.4)", color: "#c9f2da", background: "rgba(10,50,34,0.5)" } : undefined}>
                    {backupNote.text}
                  </p>
                )}
              </section>

              <section className={styles.card}>
                <h3 className={styles.cardTitle}>
                  <LegacyIcon name="restart_alt" />
                  إعادة التعيين
                </h3>
                <p className={styles.tagline} style={{ margin: 0, fontSize: 14, fontFamily: "var(--font-ui)", color: "var(--ink-soft)" }}>
                  مسح سجل الزيارات والإشعارات والمزاج، أو إعادة الإعدادات إلى الوضع الافتراضي.
                </p>
                <div className={styles.btnRow}>
                  <button type="button" className={cn(styles.btn, styles.btnGold)} onClick={handleResetSettings}>
                    <LegacyIcon name="restart_alt" />
                    إعادة تعيين الإعدادات
                  </button>
                  <button type="button" className={cn(styles.btn, styles.btnDanger)} onClick={handleResetAll}>
                    <LegacyIcon name="delete_forever" />
                    مسح جميع البيانات
                  </button>
                </div>
                {resetNote && (
                  <p className={styles.notice} role="status" style={{ borderColor: "rgba(127,224,168,0.4)", color: "#c9f2da", background: "rgba(10,50,34,0.5)" }}>
                    {resetNote}
                  </p>
                )}
              </section>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
