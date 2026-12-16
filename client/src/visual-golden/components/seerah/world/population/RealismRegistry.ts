/**
 * RealismRegistry — lighting / shadows / fog / dust / wind / natural motion /
 * soundscape profile for each of the 15 living worlds (Document B §4, D §2.3),
 * plus the atmospheric profiles applied to every Seerah page and section.
 */
import type { SceneRealismProfile } from "./population-types";

export const SCENE_REALISM_PROFILES: Record<string, SceneRealismProfile> = {
  "desert-camp": {
    sceneId: "desert-camp",
    soundscape: ["bed:wind-desert", "human:murmur-camp", "feature:fire", "feature:cloth", "feature:palm", "animal:camel/sheep/goat", "steps:sand/gravel/soil"],
    lighting: "شمس عصر منخفضة (16.4) بلون ذهبي دافئ + ضباب غبار خفيف؛ نار المخيم مصدر ضوء محلي دافئ مرتجف.",
    shadows: "ظلال عصرية طويلة نحو الشرق من الخيام/النخيل/الناس/الحيوان؛ ناعمة منخفضة التباين بسبب الغبار.",
    fog: { color: "#c9a36b", densityNote: "ضباب غبار دافئ خفيف يزيد قرب الأفق الغربي" },
    dust: { color: "#d9b77f", densityNote: "رمل/غبار ذهبي معلّق خفيف ينجرف مع الرياح", windCoupling: 0.85 },
    wind: { directionDeg: 290, strengthNote: "غربية-شمالية غربية 12–18 كم/س", gustPattern: "هبّات كل 6–10 ث" },
    naturalMotion: ["تمايل خيام/مظلات (procedural-sway)", "تمايل نخيل", "نار تخفق", "غبار ينجرف", "بشر يعملون بلا فرد بارز"],
  },
  "badr-valley": {
    sceneId: "badr-valley",
    soundscape: ["bed:wind-wadi", "human:murmur-camp", "feature:water", "feature:palm", "animal:sheep/goat/camel", "gathering:far ≤0.25", "steps:gravel/rock/sand"],
    lighting: "صباح صافٍ (9.4) ضوء أبيض-ذهبي بزاوية متوسطة؛ ضباب وادي خفيف.",
    shadows: "ظلال متوسطة الطول نحو الغرب-الجنوب الغربي؛ كتلة الجموع البعيدة ظلال باهتة على الأفق.",
    fog: { color: "#d8c7a4", densityNote: "ضباب وادٍ رملي-ذهبي خفيف يخفّف تباين الأفق" },
    dust: { color: "#d2b98e", densityNote: "غبار خفيف قرب مسيل الماء والمروج", windCoupling: 0.7 },
    wind: { directionDeg: 70, strengthNote: "شرقية-شمالية شرقية 8–14 كم/س", gustPattern: "اندفاعات خفيفة كل 8–12 ث" },
    naturalMotion: ["حفيف نخيل", "ارتجاف سطح الماء", "غبار فوق الحصى", "طيور بعيدة", "جموع بعيدة شبه ثابتة في الغبار"],
  },
  "uhud-mountain": {
    sceneId: "uhud-mountain",
    soundscape: ["bed:wind-mountain", "human:quiet ≤0.2", "animal:goat/sheep", "feature:rock_wind", "animal:birds", "gathering:far ≤0.2", "steps:rock/gravel"],
    lighting: "صباح جبلي (8.3) ضوء مائل بارد على الصخر مع صمت واسع.",
    shadows: "صخرية حادة نحو الغرب؛ ظلال السفح طويلة.",
    fog: { color: "#aab4c2", densityNote: "ضباب جبلي رمادي-أزرق خفيف جداً" },
    dust: { color: "#c7c0b2", densityNote: "غبار صخري متقطع", windCoupling: 0.9 },
    wind: { directionDeg: 315, strengthNote: "شمالية غربية 14–22 كم/س", gustPattern: "اندفاعات 5–9 ث" },
    naturalMotion: ["اهتزاز نخيل المنخفض", "غبار فوق الصخر", "طيور بعيدة", "ماعز ساكنة", "جموع بعيدة ثابتة"],
  },
  "khandaq-trench": {
    sceneId: "khandaq-trench",
    soundscape: ["bed:wind-night", "human:quiet ≤0.3", "feature:fire", "feature:cloth", "animal:camel/sheep", "gathering:night ≤0.18", "steps:mud/sand"],
    lighting: "ليل بارد (22.4) ضوء قمري أزرق-فضي + نار مخيم دافئة قصيرة.",
    shadows: "ليلية باردة طويلة من القمر؛ نار المخيم دافئة قصيرة متراقصة.",
    fog: { color: "#3c4658", densityNote: "ضباب ليلي أزرق-رمادي داكن" },
    dust: { color: "#6c7890", densityNote: "غبار خفيف في الضوء القمري", windCoupling: 0.6 },
    wind: { directionDeg: 350, strengthNote: "شمالية ليلية 10–16 كم/س", gustPattern: "اندفاعات 7–12 ث" },
    naturalMotion: ["خفقان نار", "تمايل قماش الخيمتين", "غبار", "حيوانات ساكنة", "مخيم بعيد شبه ساكن"],
  },
  "madinah-walk": {
    sceneId: "madinah-walk",
    soundscape: ["bed:wind-town", "human:murmur-market", "human:mosque_presence", "feature:palm", "feature:quill", "animal:sheep/goat/camel", "steps:soil/stone/wood"],
    lighting: "صباح (7.4) ضوء ذهبي ناعم، ظلال أعمدة/مظلات/شجر؛ إضاءة منتشرة عند المسجد.",
    shadows: "صباحية طويلة ناعمة نحو الغرب-الجنوب الغربي؛ ظلال أعمدة ومظلات وخيام وشجر.",
    fog: { color: "#d9c9ae", densityNote: "ضباب صباحي شفاف + غبار ترابي في الأسواق" },
    dust: { color: "#d6c19c", densityNote: "غبار ترابي خفيف في الممرات", windCoupling: 0.65 },
    wind: { directionDeg: 45, strengthNote: "شمالية شرقية 6–12 كم/س بين الأزقة", gustPattern: "اندفاعات 10–15 ث" },
    naturalMotion: ["تمايل نخيل/مظلات/خيام", "غبار", "طيور بعيدة", "دخان خفيف", "بشر يمشون ويعملون ويدخلون المسجد ويخرجون طبيعياً بلا فرد بارز"],
  },
  "hira-cave": {
    sceneId: "hira-cave",
    soundscape: ["bed:wind-dawn -6dB", "feature:cave_echo ≤0.16", "animal:birds far 0.12", "silence:20m sacred quiet", "steps:muted within 5m"],
    lighting: "فجر (4.2) ضوء أزرق-رمادي بارد على الصخر؛ الفتحة ظل طبيعي داكن بلا ظل مركزي أو نور موجّه.",
    shadows: "فجرية طويلة باردة زرقاء-رمادية على الصخر؛ الفتحة ظل طبيعي داكن بلا ظل مركزي.",
    fog: { color: "#8a97ab", densityNote: "ضباب فجري أزرق-رمادي يلتف حول السفح" },
    dust: { color: "#aab3c2", densityNote: "غبار شبه ساكن", windCoupling: 0.35 },
    wind: { directionDeg: 320, strengthNote: "فجرية جبلية باردة 8–14 كم/س متقطعة بهدوء", gustPattern: "هبّات خفيفة متباعدة" },
    naturalMotion: ["لا شيء يتحرك داخل 20م", "اهتزاز أعشاب/حصى خارجها", "طيور صوتية بعيدة فقط"],
  },
  "hijrah-road": {
    sceneId: "hijrah-road",
    soundscape: ["bed:wind-night", "human:murmur-camp", "feature:fire", "feature:cloth", "feature:palm", "animal:camel/horse/sheep", "steps:sand/gravel"],
    lighting: "ليل قمري (1.6) ضوء أزرق-فضي بارد على الكثبان؛ نار الاستراحة دافئة قصيرة.",
    shadows: "ليلية قمرية باردة على الكثبان؛ ظلال خيام/قافلة داكنة ناعمة.",
    fog: { color: "#3f4a5e", densityNote: "ضباب غبار ليلي رمادي-أزرق داكن" },
    dust: { color: "#7a8598", densityNote: "رمل منجرف في ضوء القمر", windCoupling: 1.0 },
    wind: { directionDeg: 300, strengthNote: "شمالية غربية 12–20 كم/س", gustPattern: "اندفاعات 6–10 ث" },
    naturalMotion: ["انجراف رمل", "تمايل نخيل/خيام", "نار خفيفة عند الاستراحة", "مسافرون وإبل ببطء", "طيور ليلية نادرة"],
  },
  "khaybar-oasis": {
    sceneId: "khaybar-oasis",
    soundscape: ["bed:wind-desert", "feature:water@lm-khaybar-pool", "feature:palm", "human:murmur-oasis", "animal:donkey/sheep/goat", "animal:birds", "steps:soil/mud/gravel/stone"],
    lighting: "عصر (15.4) ضوء ذهبي دافئ مرشّح عبر النخيل؛ بريق ماء على البركة.",
    shadows: "نخيل كثيفة متمايلة على الماء/التراب الرطب/العشب؛ حصن صلب نحو الشرق.",
    fog: { color: "#cfc2a0", densityNote: "ضباب رطوبة فوق البركة والمروج + غبار دافئ خفيف" },
    dust: { color: "#d8c79e", densityNote: "غبار دافئ عام خفيف + رشح ماء", windCoupling: 0.55 },
    wind: { directionDeg: 310, strengthNote: "شمالية غربية 6–12 كم/س عبر النخيل", gustPattern: "اندفاعات ناعمة 10–15 ث" },
    naturalMotion: ["حفيف نخيل كثيف", "تموجات/بريق ماء", "رشح", "طيور ماء بعيدة", "بشر يعملون بلا فرد بارز"],
  },
  "hunayn-valley": {
    sceneId: "hunayn-valley",
    soundscape: ["bed:wind-wadi", "human:quiet ≤0.3", "animal:goat/sheep", "feature:rock_wind", "animal:birds", "steps:gravel/rock"],
    lighting: "عصر (15.4) ضوء دافئ بين جدارين صخريين؛ ظلال طويلة.",
    shadows: "جدران صخرية طويلة على أرض الوادي نحو الشرق؛ حادة نسبياً من عصر.",
    fog: { color: "#cbb58e", densityNote: "ضباب غبار دافئ خفيف بين الجدارين" },
    dust: { color: "#d4bd93", densityNote: "حصى وغبار متطاير", windCoupling: 0.85 },
    wind: { directionDeg: 60, strengthNote: "شمالية شرقية 10–16 كم/س تتضخم بين الجدارين", gustPattern: "اندفاعات 7–12 ث" },
    naturalMotion: ["انجراف حصى/غبار", "تمايل نخلة وحيدة", "طيور وادٍ بعيدة", "حيوانات وبشر قليلون بهدوء"],
  },
  "tabuk-plain": {
    sceneId: "tabuk-plain",
    soundscape: ["bed:wind-plain", "human:murmur-camp", "feature:palm", "feature:fire", "feature:cloth", "animal:camel/sheep/goat/horse", "steps:sand/gravel"],
    lighting: "عصر (15.4) ضوء ذهبي واسع على سهل مفتوح.",
    shadows: "رملية ناعمة طويلة نحو الشرق؛ ظل النتوء والنخيل ممتد على الكثبان.",
    fog: { color: "#d6bd8f", densityNote: "ضباب غبار أصفر-رملي يذوب في الأفق المفتوح" },
    dust: { color: "#dcc394", densityNote: "رمل منجرف واسع", windCoupling: 1.05 },
    wind: { directionDeg: 310, strengthNote: "شمالية غربية 12–20 كم/س مستمرة", gustPattern: "اندفاعات 6–10 ث" },
    naturalMotion: ["انجراف رمل", "تمايل نخيل/قماش خيمة", "نار خفيفة", "مسافرون وإبل ببطء"],
  },
  "makkah-fath": {
    sceneId: "makkah-fath",
    soundscape: ["bed:wind-town", "human:murmur-market", "feature:water", "feature:cloth", "animal:goat/sheep/camel", "gathering:far ≤0.22", "steps:soil/gravel"],
    lighting: "عصر (15.4) ضوء دافئ بين الجدران والسوق.",
    shadows: "خيام السوق والجدران طويلة نحو الشرق؛ ظلال بشرية/حيوانية ناعمة؛ جموع بعيدة ظلال ممتدة.",
    fog: { color: "#d3bd98", densityNote: "ضباب غبار دافئ فوق السوق والجدران" },
    dust: { color: "#d9c39b", densityNote: "غبار ودخان مواقد خفيف", windCoupling: 0.75 },
    wind: { directionDeg: 55, strengthNote: "شمالية شرقية 8–14 كم/س بين الجدران", gustPattern: "اندفاعات 8–12 ث" },
    naturalMotion: ["تمايل مظلات/خيام", "غبار", "دخان مواقد خفيف", "بشر يتاجرون بلا فرد بارز", "جموع بعيدة ثابتة"],
  },
  "makkah-dwellings": {
    sceneId: "makkah-dwellings",
    soundscape: ["bed:wind-town -3dB", "human:murmur-quiet", "feature:cloth", "animal:goat/sheep/donkey", "steps:soil"],
    lighting: "عصر (15.4) ضوء دافئ هادئ على أزقة سكنية.",
    shadows: "جدران ناعمة مائلة نحو الشرق؛ ظلال خفيفة للناس في الأزقة.",
    fog: { color: "#d2c2a6", densityNote: "ضباب غبار دافئ خفيف جداً" },
    dust: { color: "#d6c8ae", densityNote: "غبار خفيف", windCoupling: 0.55 },
    wind: { directionDeg: 60, strengthNote: "عصرية 6–12 كم/س بين الجدران", gustPattern: "اندفاعات هادئة" },
    naturalMotion: ["قماش/مظلات خفيفة", "غبار", "حياة سكنية يومية هادئة بلا فرد بارز"],
  },
  "makkah-lanes": {
    sceneId: "makkah-lanes",
    soundscape: ["bed:wind-town", "human:murmur-quiet", "feature:cloth", "animal:goat/sheep", "steps:soil/gravel"],
    lighting: "عصر (15.4) بقع ضوء دافئة ضيقة بين الأزقة بلا ظل/نور رمزي.",
    shadows: "رأسية طويلة للأزقة والجدران؛ بقع ضوء دافئة ضيقة بلا ظل/نور رمزي.",
    fog: { color: "#cdbfa8", densityNote: "ضباب غبار خفيف بين الأزقة" },
    dust: { color: "#d3c6ae", densityNote: "غبار خفيف", windCoupling: 0.5 },
    wind: { directionDeg: 70, strengthNote: "خفيفة 5–10 كم/س تنساب بين الأزقة", gustPattern: "اندفاعات قصيرة" },
    naturalMotion: ["تمايل خفيف لقماش/مظلات", "غبار", "مارة وسكان بهدوء بلا فرد بارز"],
  },
  "arafat-plain": {
    sceneId: "arafat-plain",
    soundscape: ["bed:wind-plain", "human:murmur-quiet ≤0.2", "feature:palm", "animal:sheep/goat/camel", "gathering:plain ≤0.18", "steps:sand/soil"],
    lighting: "عصر (15.4) ضوء ذهبي واسع على سهل عرفة.",
    shadows: "طويلة ناعمة نحو الشرق على الرمل؛ ظل النتوء والنخيل ممتد؛ جموع بعيدة ظلال باهتة.",
    fog: { color: "#d9c191", densityNote: "ضباب غبار واسع ذهبي-رملي يطمس تفاصيل الجموع البعيدة" },
    dust: { color: "#ddc797", densityNote: "رمل منجرف واسع", windCoupling: 1.0 },
    wind: { directionDeg: 310, strengthNote: "شمالية غربية 10–18 كم/س مستمرة هادئة", gustPattern: "اندفاعات 7–12 ث" },
    naturalMotion: ["انجراف رمل", "تمايل نخيل", "طيور بعيدة", "حركة بشرية قليلة هادئة", "جموع بعيدة ثابتة بلا شعائر"],
  },
  "madinah-closing": {
    sceneId: "madinah-closing",
    soundscape: ["bed:wind-soft -6dB", "human:murmur-quiet -6dB (background only)", "feature:palm far 0.15", "animal:birds far 0.1", "steps:soft muted", "no fire / no lament / no sermon"],
    lighting: "عصر (15.4) ضوء منتشر هادئ عبر الأعمدة؛ بلا ظل مميز لشخص أو نور موجّه.",
    shadows: "ناعمة طويلة منخفضة التباين نحو الشرق؛ بلا ظل مميز لشخص/نور موجّه.",
    fog: { color: "#c8c2b8", densityNote: "ضباب هادئ رمادي-دافئ خفيف إلى متوسط" },
    dust: { color: "#d0cabd", densityNote: "غبار شبه ساكن", windCoupling: 0.3 },
    wind: { directionDeg: 80, strengthNote: "خفيفة جداً 4–8 كم/س متقطعة بلطف", gustPattern: "هبّات نادرة لطيفة" },
    naturalMotion: ["تمايل بطيء جداً للنخيل البعيد", "غبار شبه ساكن", "مشي صامت هادئ في الخلفية فقط", "المهر static", "طيور بعيدة"],
  },
};

export function getSceneRealismProfile(sceneId: string): SceneRealismProfile | null {
  return SCENE_REALISM_PROFILES[sceneId] ?? null;
}

/**
 * Seerah pages & sections realism (owner directive: realism applies to every
 * Seerah page and section, not only the 3D world). Rendered as an atmospheric
 * layer + data attributes by SeerahRealismLayer; no second audio engine.
 */
export interface SeerahPageRealismProfile {
  id: string;
  route: string;
  labelAr: string;
  lighting: string;
  palette: [string, string, string];
  fog: string;
  dust: number;
  windDeg: number;
  motion: string[];
  soundscape: string[];
}

export const SEERAH_PAGE_REALISM_PROFILES: Record<string, SeerahPageRealismProfile> = {
  hub: { id: "hub", route: "/seerah", labelAr: "صفحة السيرة", lighting: "صباح حجازي ذهبي ناعم", palette: ["#1a1410", "#3b2c1d", "#c9a25e"], fog: "ضباب صباحي شفاف", dust: 0.45, windDeg: 45, motion: ["غبار خفيف", "تمايل ظلال النخيل"], soundscape: ["bed:wind-town", "feature:palm"] },
  "chapter-birth-and-upbringing": { id: "chapter-birth-and-upbringing", route: "/seerah?chapter=birth-and-upbringing", labelAr: "فصل المولد والنشأة", lighting: "فجر مكة الهادئ", palette: ["#15110f", "#33261d", "#b99364"], fog: "ضباب فجري خفيف", dust: 0.3, windDeg: 60, motion: ["غبار بطيء"], soundscape: ["bed:wind-town -3dB", "human:quiet"] },
  "chapter-prophethood-beginning": { id: "chapter-prophethood-beginning", route: "/seerah?chapter=prophethood-beginning", labelAr: "فصل البعثة", lighting: "فجر جبلي بارد", palette: ["#0e1218", "#1f2a36", "#8fa0b8"], fog: "ضباب جبلي أزرق-رمادي", dust: 0.2, windDeg: 320, motion: ["غبار شبه ساكن", "اهتزاز أعشاب بعيدة"], soundscape: ["bed:wind-dawn -6dB", "feature:cave_echo"] },
  "chapter-secret-public-dawah": { id: "chapter-secret-public-dawah", route: "/seerah?chapter=secret-public-dawah", labelAr: "فصل الدعوة", lighting: "عصر أزقة دافئ", palette: ["#17120e", "#3a2b1f", "#c59b63"], fog: "غبار أزقة خفيف", dust: 0.5, windDeg: 70, motion: ["غبار بين الجدران"], soundscape: ["bed:wind-town", "human:murmur-quiet"] },
  "chapter-hijra-to-madinah": { id: "chapter-hijra-to-madinah", route: "/seerah?chapter=hijra-to-madinah", labelAr: "فصل الهجرة", lighting: "ليل قمري بارد على الكثبان", palette: ["#0d1118", "#1c2634", "#7f93ad"], fog: "ضباب غبار ليلي", dust: 0.6, windDeg: 300, motion: ["رمل منجرف", "نجوم ثابتة"], soundscape: ["bed:wind-night", "animal:camel"] },
  "chapter-establishing-state": { id: "chapter-establishing-state", route: "/seerah?chapter=establishing-state", labelAr: "فصل تأسيس الدولة", lighting: "صباح مدينة أولى ذهبي", palette: ["#191410", "#3c2e1f", "#cba566"], fog: "ضباب صباحي شفاف", dust: 0.4, windDeg: 45, motion: ["غبار ترابي", "تمايل مظلات"], soundscape: ["bed:wind-town", "human:murmur-market"] },
  "chapter-battles-conquests": { id: "chapter-battles-conquests", route: "/seerah?chapter=battles-conquests", labelAr: "فصل الغزوات والفتوح", lighting: "عصر وادٍ رملي-ذهبي", palette: ["#1a130d", "#3f2d1c", "#c79a5e"], fog: "ضباب غبار واسع", dust: 0.7, windDeg: 70, motion: ["غبار فوق الحصى", "كتل بعيدة باهتة"], soundscape: ["bed:wind-wadi", "gathering:far ≤0.25"] },
  "chapter-farewell-hajj": { id: "chapter-farewell-hajj", route: "/seerah?chapter=farewell-hajj", labelAr: "فصل حجة الوداع", lighting: "عصر سهل مفتوح", palette: ["#1b140d", "#402f1c", "#d0a463"], fog: "ضباب غبار ذهبي", dust: 0.65, windDeg: 310, motion: ["رمل منجرف", "طيور بعيدة"], soundscape: ["bed:wind-plain", "gathering:plain ≤0.18"] },
  "chapter-prophet-death": { id: "chapter-prophet-death", route: "/seerah?chapter=prophet-death", labelAr: "فصل المرض الأخير", lighting: "عصر هادئ منتشر", palette: ["#151412", "#2e2b27", "#a9a08f"], fog: "ضباب هادئ رمادي-دافئ", dust: 0.25, windDeg: 80, motion: ["غبار شبه ساكن"], soundscape: ["bed:wind-soft -6dB", "feature:palm far"] },
  database: { id: "database", route: "/seerah/database", labelAr: "قاعدة السيرة", lighting: "مكتبة صباحية هادئة", palette: ["#131210", "#2b2823", "#b3a284"], fog: "غبار ورق خفيف", dust: 0.25, windDeg: 90, motion: ["غبار بطيء"], soundscape: ["bed:wind-soft", "feature:quill"] },
  aws: { id: "aws", route: "/seerah/aws", labelAr: "مسارات السيرة", lighting: "عصر صحراوي واسع", palette: ["#17130f", "#382b1e", "#c19a63"], fog: "ضباب غبار خفيف", dust: 0.5, windDeg: 300, motion: ["رمل منجرف"], soundscape: ["bed:wind-plain"] },
  terrain: { id: "terrain", route: "/seerah/terrain", labelAr: "استوديو التضاريس", lighting: "إضاءة استوديو واقعية", palette: ["#121212", "#262626", "#b08e5a"], fog: "ضباب استوديو خفيف", dust: 0.2, windDeg: 0, motion: ["غبار خفيف"], soundscape: ["bed:wind-desert"] },
  world: { id: "world", route: "/seerah/world", labelAr: "العالم الحي", lighting: "حسب المشهد (15 بروفايل)", palette: ["#14100c", "#33261a", "#c9a25e"], fog: "حسب المشروع", dust: 0.5, windDeg: 300, motion: ["حسب المشهد"], soundscape: ["WorldAudio — 15 بروفايل مكاني"] },
};

export function getSeerahPageRealismProfile(id: string): SeerahPageRealismProfile {
  return SEERAH_PAGE_REALISM_PROFILES[id] ?? SEERAH_PAGE_REALISM_PROFILES.hub;
}
