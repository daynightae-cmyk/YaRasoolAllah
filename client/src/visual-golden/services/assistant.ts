import { apiUrl } from "@/lib/api-origin";
import { fetchProviderJson } from "@/visual-golden/services/provider-fetch";

export interface AssistantMessage {
  role: "user" | "assistant";
  content: string;
}

interface AssistantReply {
  reply: string;
}

/**
 * Ask the NVIDIA-backed platform assistant. The request is bounded by the
 * shared provider helper (with a longer wait than content reads, because the
 * model reasons before answering) and the caller's signal still wins.
 */
export function askAssistant(
  messages: AssistantMessage[],
  locale: "ar" | "en",
  signal?: AbortSignal,
): Promise<AssistantReply> {
  return fetchProviderJson<AssistantReply>(
    apiUrl("/api/content/assistant"),
    signal,
    50_000,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages, locale }),
    },
  );
}