import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { LoaderCircle, Send, Square, Volume2, X } from "lucide-react";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { askAssistant, type AssistantMessage } from "@/visual-golden/services/assistant";
import {
  ASSISTANT_PERSONAS,
  resolveAssistantSection,
  type AssistantSection,
} from "@shared/assistant-persona";
import { AneesMascot } from "./AneesMascot";
import styles from "./PlatformAssistant.module.css";

/** Strings that do not change with the section. */
const UI = {
  ar: {
    name: "أنيس",
    launcher: "اسأل أنيس",
    placeholder: "اكتب سؤالك…",
    send: "إرسال",
    close: "إغلاق المساعد",
    listen: "استمع لردّ أنيس",
    stop: "أوقف الاستماع",
    voiceUnavailable: "النطق غير متاح في هذا المتصفح، لكن الرد مكتوب أمامك.",
    thinking: "أنيس يفكّر…",
    error: "تعذّر الوصول إلى المساعد الآن. حاول بعد قليل.",
    disclaimer: "مساعد تعليمي، وليس مفتياً ولا مصدرًا معتمدًا — تحقّق دائمًا من المصادر المعتمدة.",
  },
  en: {
    name: "Anees",
    launcher: "Ask Anees",
    placeholder: "Type your question…",
    send: "Send",
    close: "Close assistant",
    listen: "Listen to Anees",
    stop: "Stop listening",
    voiceUnavailable: "Speech isn't available in this browser, but the reply is written for you.",
    thinking: "Anees is thinking…",
    error: "The assistant is unreachable right now. Please try again shortly.",
    disclaimer: "An educational assistant, not a mufti or an authoritative source — always verify against approved sources.",
  },
} as const;

function speechRateFor(section: AssistantSection): { rate: number; pitch: number } {
  // A touch brighter and slower for the children's world; calm and even elsewhere.
  return section === "kids" ? { rate: 0.96, pitch: 1.28 } : { rate: 1, pitch: 1.05 };
}

export function PlatformAssistant() {
  const lang = useInstitution((state) => state.lang);
  const ar = lang !== "en";
  const ui = ar ? UI.ar : UI.en;
  const dir = ar ? "rtl" : "ltr";

  const [pathname] = useLocation();
  const section = resolveAssistantSection(pathname);
  const persona = ASSISTANT_PERSONAS[section];
  const roleLabel = ar ? persona.roleAr : persona.roleEn;
  const greeting = ar ? persona.greetingAr : persona.greetingEn;
  const suggestions = ar ? persona.suggestionsAr : persona.suggestionsEn;

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>(() => [
    { role: "assistant", content: ar ? ASSISTANT_PERSONAS[section].greetingAr : ASSISTANT_PERSONAS[section].greetingEn },
  ]);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const aliveRef = useRef(true);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    };
  }, []);

  // Keep the opening line in step with the room the visitor is standing in,
  // as long as the conversation has not started yet.
  useEffect(() => {
    setMessages((prev) => (prev.length <= 1 ? [{ role: "assistant", content: greeting }] : prev));
  }, [greeting]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 60);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, busy, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function stopSpeaking() {
    if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    setSpeaking(false);
  }

  function speakLastReply() {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      setError(ui.voiceUnavailable);
      return;
    }
    let text = "";
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === "assistant") {
        text = messages[i].content;
        break;
      }
    }
    if (!text) return;

    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const tag = ar ? "ar" : "en";
    const voice = synth.getVoices().find((candidate) => candidate.lang?.toLowerCase().startsWith(tag));
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = ar ? "ar-SA" : "en-US";
    }
    const { rate, pitch } = speechRateFor(section);
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    synth.speak(utterance);
  }

  async function send(text: string) {
    const value = text.trim();
    if (!value || busy) return;
    setError("");
    stopSpeaking();
    const history: AssistantMessage[] = [...messages, { role: "user", content: value }];
    setMessages(history);
    setInput("");
    setBusy(true);
    try {
      const result = await askAssistant(history, ar ? "ar" : "en", section);
      if (!aliveRef.current) return;
      setMessages([...history, { role: "assistant", content: result.reply }]);
    } catch {
      if (!aliveRef.current) return;
      setError(ui.error);
    } finally {
      if (aliveRef.current) setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={styles.launcher}
        data-open={open ? "true" : "false"}
        data-section={section}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="platform-assistant-panel"
        aria-label={ui.launcher}
      >
        <span className={styles.launcherGlyph} aria-hidden="true">
          <AneesMascot size={30} />
        </span>
        <span className={styles.launcherText}>{ui.launcher}</span>
      </button>

      {open ? (
        <section
          id="platform-assistant-panel"
          className={styles.panel}
          data-section={section}
          role="dialog"
          aria-label={`${ui.name} — ${roleLabel}`}
          dir={dir}
        >
          <header className={styles.head}>
            <span className={styles.avatar} aria-hidden="true">
              <AneesMascot size={34} />
            </span>
            <div className={styles.identity}>
              <strong>{ui.name}</strong>
              <small>{roleLabel}</small>
            </div>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => (speaking ? stopSpeaking() : speakLastReply())}
              aria-label={speaking ? ui.stop : ui.listen}
              aria-pressed={speaking}
              title={speaking ? ui.stop : ui.listen}
            >
              {speaking ? <Square size={15} /> : <Volume2 size={17} />}
            </button>
            <button type="button" className={styles.closeBtn} onClick={() => setOpen(false)} aria-label={ui.close}>
              <X size={18} />
            </button>
          </header>

          <div className={styles.list} ref={listRef} aria-live="polite">
            {messages.map((message, index) => (
              <p key={index} className={message.role === "user" ? styles.msgUser : styles.msgBot}>
                {message.content}
              </p>
            ))}
            {busy ? (
              <p className={`${styles.msgBot} ${styles.thinking}`}>
                <LoaderCircle size={15} className={styles.spin} aria-hidden="true" /> {ui.thinking}
              </p>
            ) : null}
            {error ? (
              <p className={styles.error} role="alert">
                {error}
              </p>
            ) : null}
          </div>

          {messages.length <= 1 ? (
            <div className={styles.suggestions}>
              {suggestions.map((suggestion) => (
                <button key={suggestion} type="button" onClick={() => void send(suggestion)} disabled={busy}>
                  {suggestion}
                </button>
              ))}
            </div>
          ) : null}

          <form
            className={styles.composer}
            onSubmit={(event) => {
              event.preventDefault();
              void send(input);
            }}
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={ui.placeholder}
              maxLength={2000}
              aria-label={ui.placeholder}
              disabled={busy}
            />
            <button type="submit" disabled={busy || !input.trim()} aria-label={ui.send}>
              {busy ? <LoaderCircle size={18} className={styles.spin} aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}
            </button>
          </form>
          <p className={styles.disclaimer}>{ui.disclaimer}</p>
        </section>
      ) : null}
    </>
  );
}