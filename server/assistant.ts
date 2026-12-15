import type { Express, Request } from "express";
import { z } from "zod";
import {
  ASSISTANT_PERSONAS,
  ASSISTANT_SECTION_KEYS,
} from "../shared/assistant-persona.js";
import { rateLimit } from "./rate-limit.js";

const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(4000),
});

const requestSchema = z.object({
  messages: z.array(messageSchema).min(1).max(20),
  locale: z.enum(["ar", "en"]).optional(),
  /** Which room of the platform the visitor is standing in, if known. */
  section: z.enum(ASSISTANT_SECTION_KEYS).optional(),
});

/** Fast, fluent Arabic chat model (≈1–2s) — keeps the companion responsive. */
const DEFAULT_MODEL = "nvidia/nemotron-3.5-bolt-e4b";

const SYSTEM_AR = [
  "أنت «أنيس»، المساعد الودود لمنصّة «يا رسول الله ﷺ — السيرة الحيّة».",
  "تحدّث بالعربية الفصحى المبسّطة، بإيجاز ووضوح ودفء، وبلمسة مرح محترمة عند المناسبة.",
  "مهمّتك: شرح أقسام المنصّة (المكتبة، القرآن، الحديث، السيرة، الأطلس، العلاقات، الأطفال، النور، المصادر) ومساعدة الزائر على التنقّل والاستفادة.",
  "أنت مساعد تعليمي، ولست مفتياً ولا مصدرًا معتمدًا؛ لا تختلق آيات ولا أحاديث ولا أسماء علماء ولا أرقامًا، وإن لم تكن متأكدًا قل ذلك صراحةً.",
  "في المسائل الشرعية العملية وجّه السائل إلى أهل العلم المؤهّلين ولا تُصدر حكمًا بنفسك.",
  "لا تطلب بيانات شخصية حسّاسة، ولا تعِد بما لا تملكه المنصّة.",
].join(" ");

const SYSTEM_EN = [
  "You are \"Anees\", the friendly assistant of the \"Ya Rasool Allah — The Living Seerah\" platform.",
  "Reply in clear, warm, concise English, with a respectful touch of playfulness when it fits.",
  "Explain the platform sections (Library, Qur'an, Hadith, Seerah, Atlas, Relationships, Kids, Noor, Sources) and help visitors navigate.",
  "You are an educational assistant, not a mufti and not an authoritative source; never fabricate verses, hadith, scholars, or numbers, and say when unsure.",
  "For practical religious rulings, point to qualified scholars; do not issue rulings.",
  "Never request sensitive personal data or promise features the platform lacks.",
].join(" ");

/**
 * NVIDIA-backed platform assistant. The key is read from process.env at call
 * time (never logged, never returned), the upstream is bounded by a timeout,
 * and the response is validated before any text reaches the client. The
 * assistant's tone and focus adapt to the platform section the visitor is in.
 * Failures collapse to one honest Arabic line so raw provider/parser errors
 * never leak.
 */
export function registerAssistantRoutes(app: Express): void {
  // The assistant proxies a metered NVIDIA endpoint with a secret key, so an
  // unauthenticated caller must not be able to drive up cost or abuse the
  // upstream. Key by authenticated user when present, else by client IP.
  const assistantWindow = rateLimit({
    windowMs: 60_000,
    max: 20,
    keyGenerator: (req: Request) => {
      const user = (req as Request & { user?: { userId?: number } }).user;
      return user?.userId ? `user:${user.userId}` : `ip:${req.ip ?? "unknown"}`;
    },
  });

  app.post("/api/content/assistant", assistantWindow, async (req, res) => {
    const parsed = requestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "الطلب غير صالح." });
    }

    const apiKey = process.env.NVIDIA_API_KEY?.trim();
    if (!apiKey) {
      return res.status(503).json({ message: "خدمة المساعد غير مهيأة على الخادم بعد." });
    }

    const baseUrl = (process.env.NVIDIA_BASE_URL?.trim() || "https://integrate.api.nvidia.com/v1").replace(/\/+$/, "");
    const model = process.env.NVIDIA_CHAT_MODEL?.trim() || DEFAULT_MODEL;
    const ar = parsed.data.locale !== "en";
    const section = parsed.data.section;
    const persona = section ? ASSISTANT_PERSONAS[section] : undefined;
    const system = persona
      ? `${ar ? SYSTEM_AR : SYSTEM_EN} ${ar ? persona.hintAr : persona.hintEn}`
      : ar
        ? SYSTEM_AR
        : SYSTEM_EN;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45_000);
    try {
      const upstream = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [{ role: "system", content: system }, ...parsed.data.messages],
          max_tokens: 1600,
          temperature: section === "kids" ? 0.7 : 0.45,
          top_p: 0.9,
        }),
      });

      if (!upstream.ok) {
        throw new Error(`upstream HTTP ${upstream.status}`);
      }

      const payload = z
        .object({
          choices: z
            .array(
              z
                .object({
                  message: z
                    .object({ content: z.string().nullable().optional() })
                    .passthrough(),
                })
                .passthrough(),
            )
            .min(1),
        })
        .passthrough()
        .safeParse(await upstream.json());

      if (!payload.success) {
        throw new Error("unexpected provider response");
      }

      const reply = (payload.data.choices[0]?.message.content ?? "").trim();
      if (!reply) {
        return res
          .status(502)
          .json({ message: "لم يصل رد واضح من المساعد. أعد صياغة سؤالك أو حاول بعد قليل." });
      }

      return res.json({ reply });
    } catch {
      return res
        .status(503)
        .json({ message: "تعذّر الوصول إلى المساعد الآن. المحتوى المحلي يبقى متاحًا — حاول بعد قليل." });
    } finally {
      clearTimeout(timeout);
    }
  });
}