import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { Check, Copy, LoaderCircle, RefreshCw, Send, Square, Trash2, Volume2, X } from "lucide-react";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { askAssistant, type AssistantMessage } from "@/visual-golden/services/assistant";
import {
  ASSISTANT_DESTINATIONS,
  ASSISTANT_PERSONAS,
  resolveAssistantSection,
  type AssistantSection,
} from "@shared/assistant-persona";
import { Anees3D } from "./Anees3D";
import { AneesMarkdown } from "./AneesMarkdown";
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
    copy: "انسخ الردّ",
    copied: "تم النسخ",
    retry: "أعد المحاولة",
    clear: "محادثة جديدة",
    goto: "خذني إلى",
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
    copy: "Copy reply",
    copied: "Copied",
    retry: "Try again",
    clear: "New conversation",
    goto: "Take me to",
    voiceUnavailable: "Speech isn't available in this browser, but the reply is written for you.",
    thinking: "Anees is thinking…",
    error: "The assistant is unreachable right now. Please try again shortly.",
    disclaimer: "An educational assistant, not a mufti or an authoritative source — always verify against approved sources.",
  },
} as const;

const STORE_KEY = "yra-anees-threads-v1";
const THREAD_CAP = 40;

type Threads = Record<string, AssistantMessage[]>;

function greetingFor(section: AssistantSection, ar: boolean): AssistantMessage {
  const persona = ASSISTANT_PERSONAS[section];
  return { role: "assistant", content: ar ? persona.greetingAr : persona.greetingEn };
}

function readThreads(): Threads {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Threads) : {};
  } catch {
    return {};
  }
}

function loadThread(section: AssistantSection, ar: boolean): AssistantMessage[] {
  const saved = readThreads()[section];
  if (Array.isArray(saved) && saved.length > 1) {
    return saved.filter(
      (m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string",
    );
  }
  return [greetingFor(section, ar)];
}

function saveThread(section: AssistantSection, messages: AssistantMessage[]): void {
  if (typeof window === "undefined") return;
  try {
    const all = readThreads();
    if (messages.length <= 1) delete all[section];
    else all[section] = messages.slice(-THREAD_CAP);
    window.localStorage.setItem(STORE_KEY, JSON.stringify(all));
  } catch {
    // Storage may be unavailable (private mode); the conversation still works.
  }
}

function speechRateFor(section: AssistantSection): { rate: number; pitch: number } {
  // A touch brighter and slower for the children's world; calm and even elsewhere.
  return section === "kids" ? { rate: 0.96, pitch: 1.28 } : { rate: 1, pitch: 1.05 };
}

export function PlatformAssistant() {
  const lang = useInstitution((state) => state.lang);
  const ar = lang !== "en";
  const ui = ar ? UI.ar : UI.en;
  const dir = ar ? "rtl" : "ltr";

  const [pathname, navigate] = useLocation();
  const section = resolveAssistantSection(pathname);
  const persona = ASSISTANT_PERSONAS[section];
  const roleLabel = ar ? persona.roleAr : persona.roleEn;
  const suggestions = ar ? persona.suggestionsAr : persona.suggestionsEn;
  const destinations = ASSISTANT_DESTINATIONS[section];

  const arRef = useRef(ar);
  arRef.current = ar;

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>(() => loadThread(section, ar));

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const aliveRef = useRef(true);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      if (typeof window !== "undefined") window.speechSynthesis?.cancel();
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
    };
  }, []);

  // Each room keeps its own memory: switching sections loads that room's thread.
  useEffect(() => {
    setMessages(loadThread(section, arRef.current));
    setError("");
  }, [section]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 60);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, busy, open]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && open) {
        setOpen(false);
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "j") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Surfaces that own their own mascot (the kids reference dashboard) open the
  // same assistant thread instead of mounting a second chat. One listener, one
  // conversation - the launcher stays hidden on those surfaces.
  useEffect(() => {
    const openAssistant = () => setOpen(true);
    window.addEventListener("yra:assistant-open", openAssistant);
    return () => window.removeEventListener("yra:assistant-open", openAssistant);
  }, []);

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

  async function run(history: AssistantMessage[]) {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const result = await askAssistant(history, arRef.current ? "ar" : "en", section);
      if (!aliveRef.current) return;
      const next: AssistantMessage[] = [...history, { role: "assistant", content: result.reply }];
      setMessages(next);
      saveThread(section, next);
    } catch {
      if (!aliveRef.current) return;
      setError(ui.error);
      saveThread(section, history);
    } finally {
      if (aliveRef.current) setBusy(false);
    }
  }

  function send(text: string) {
    const value = text.trim();
    if (!value || busy) return;
    stopSpeaking();
    const history: AssistantMessage[] = [...messages, { role: "user", content: value }];
    setMessages(history);
    saveThread(section, history);
    setInput("");
    void run(history);
  }

  function retry() {
    if (busy) return;
    const last = messages[messages.length - 1];
    if (last && last.role === "user") void run(messages);
  }

  function newChat() {
    stopSpeaking();
    const fresh = [greetingFor(section, arRef.current)];
    setMessages(fresh);
    saveThread(section, fresh);
    setError("");
    setInput("");
  }

  async function copyLast() {
    const last = [...messages].reverse().find((message) => message.role === "assistant");
    if (!last) return;
    try {
      await navigator.clipboard?.writeText(last.content);
      setCopied(true);
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopied(false), 1400);
    } catch {
      // Clipboard blocked; nothing else to do.
    }
  }

  const hasConversation = messages.length > 1;
  const canRetry = !busy && messages[messages.length - 1]?.role === "user";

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
        {/* «أنيس» — a real, freely-rotating 3D companion (desktop-pet style).
            It is decorative inside this labelled button; the button is the
            accessible control. On weak devices / no WebGL it degrades to the
            2D SVG charm, so the mascot is always present. */}
        <Anees3D size={92} thinking={busy} className={styles.launcherCharm} />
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
              <Anees3D size={44} thinking={busy} />
            </span>
            <div className={styles.identity}>
              <strong>{ui.name}</strong>
              <small>{busy ? ui.thinking : roleLabel}</small>
            </div>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={newChat}
              aria-label={ui.clear}
              title={ui.clear}
              disabled={!hasConversation}
            >
              <Trash2 size={16} />
            </button>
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
              <div
                key={index}
                className={message.role === "user" ? `${styles.msg} ${styles.msgUser}` : `${styles.msg} ${styles.msgBot}`}
              >
                {message.role === "assistant" ? (
                  <AneesMarkdown text={message.content} />
                ) : (
                  <p>{message.content}</p>
                )}
              </div>
            ))}
            {busy ? (
              <div className={`${styles.msg} ${styles.msgBot} ${styles.thinkingRow}`}>
                <LoaderCircle size={15} className={styles.spin} aria-hidden="true" /> {ui.thinking}
              </div>
            ) : null}
            {error ? (
              <p className={styles.error} role="alert">
                {error}
              </p>
            ) : null}
          </div>

          {hasConversation && !busy ? (
            <div className={styles.actions}>
              <button type="button" onClick={() => void copyLast()}>
                {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                {copied ? ui.copied : ui.copy}
              </button>
              {canRetry ? (
                <button type="button" onClick={retry}>
                  <RefreshCw size={14} aria-hidden="true" />
                  {ui.retry}
                </button>
              ) : null}
            </div>
          ) : null}

          {messages.length <= 1 ? (
            <div className={styles.suggestions}>
              {suggestions.map((suggestion) => (
                <button key={suggestion} type="button" onClick={() => void send(suggestion)} disabled={busy}>
                  {suggestion}
                </button>
              ))}
            </div>
          ) : null}

          <nav className={styles.destinations} aria-label={ui.goto}>
            <span className={styles.destinationsLabel}>{ui.goto}</span>
            {destinations.map((destination) => (
              <button
                key={destination.path}
                type="button"
                onClick={() => {
                  navigate(destination.path);
                  setOpen(false);
                }}
              >
                {ar ? destination.labelAr : destination.labelEn}
              </button>
            ))}
          </nav>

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
