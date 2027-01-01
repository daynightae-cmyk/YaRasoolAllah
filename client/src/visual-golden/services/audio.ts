import { providerPolicyRegistry } from "@shared/knowledge-registry";

export interface AudioProvider {
  providerId: string;
  provider: string;
  canonicalUrl: string;
  rightsState: string;
  contentAvailability: string;
  productionUse: string;
  attribution: string | null;
  /** Arabic display name for the provider (the registry stores the canonical
   *  Latin name; the UI shows an Arabic label so the record reads natively). */
  providerAr: string;
  /** Arabic rendering of the governed production-use policy. */
  productionUseAr: string;
}

const AUDIO_PROVIDER_IDS = [
  "provider-mp3quran",
  "provider-quranic-audio",
  "provider-everyayah",
  "provider-quran-foundation",
];

/** Arabic labels for the audio providers, keyed by providerId. */
const AUDIO_PROVIDER_AR: Record<string, string> = {
  "provider-mp3quran": "إم ثري قرآن نت",
  "provider-quranic-audio": "قرآنيك أوديو",
  "provider-everyayah": "إيفري آية",
  "provider-quran-foundation": "مؤسسة القرآن",
};

/** Arabic renderings of the governed production-use policy per provider. */
const AUDIO_PROVIDER_USE_AR: Record<string, string> = {
  "provider-mp3quran":
    "بث مباشر داخل المنصة من خوادم المزوّد بحسب سياسته المنشورة؛ لا إعادة استضافة ولا تلاعبًا بالتسجيلات.",
  "provider-quranic-audio":
    "رابط استكشاف خارجي فقط بانتظار إذن على مستوى التسجيل.",
  "provider-everyayah":
    "لا تسجيلات مضمّنة؛ يلزم مراجعة الترخيص لكل تلاوة أو مورد على حدة.",
  "provider-quran-foundation":
    "مؤسسة مرشّحة للمراجعة؛ لا أصول إنتاجية مسجّلة حتى الآن.",
};

export const AUDIO_PROVIDERS: AudioProvider[] = providerPolicyRegistry
  .filter((record) => AUDIO_PROVIDER_IDS.includes(record.providerId))
  .map((record) => ({
    providerId: record.providerId,
    provider: record.provider,
    canonicalUrl: record.canonicalUrl,
    rightsState: record.rightsState,
    contentAvailability: record.contentAvailability,
    productionUse: record.productionUse,
    attribution: record.attribution,
    providerAr: AUDIO_PROVIDER_AR[record.providerId] ?? record.provider,
    productionUseAr: AUDIO_PROVIDER_USE_AR[record.providerId] ?? record.productionUse,
  }));

export const AUDIO_COUNTS = {
  providers: AUDIO_PROVIDERS.length,
  streamingProviders: AUDIO_PROVIDERS.filter(
    (provider) =>
      provider.rightsState === "cleared_with_attribution"
      && provider.contentAvailability === "streaming_cleared",
  ).length,
};

export function isPlaybackAbortError(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "name" in error && error.name === "AbortError");
}

export function rightsLabel(rightsState: string): string {
  switch (rightsState) {
    case "cleared_with_attribution":
      return "مصرّح مع نسبة المصدر";
    case "external_link_only":
      return "رابط خارجي فقط";
    case "needs_license_review":
      return "يحتاج مراجعة ترخيص";
    case "needs_credential":
      return "يحتاج اعتمادًا";
    default:
      return rightsState;
  }
}
