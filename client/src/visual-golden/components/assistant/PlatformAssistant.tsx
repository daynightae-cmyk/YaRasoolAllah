import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Send, Sparkles, X } from "lucide-react";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { askAssistant, type AssistantMessage } from "@/visual-golden/services/assistant";
import styles from "./PlatformAssistant.module.css";

const COPY = {
  ar: {
    name: "أنيس",
    role: "مساعد المنصّة",
    launcher: "اسأل أنيس",
    greeting:
      "أهلًا بك! أنا «أنيس»، رفيقك في المنصّة. اسألني عن أي قسم أو اطلب شرحًا موجزًا، وسأساعدك على التنقّل والاستفادة.",
    placeholder: "اكتب سؤالك…",
    send: "إرسال",
    close: "إغلاق المساعد",
    thinking: "أنيس يفكّر…",
    error: "تعذّر الوصول إلى المساعد الآن. حاول بعد قليل.",
    suggestions: ["كيف أبدأ؟", "ماذا في قسم الحديث؟", "اشرح لي المكتبة", "أين أجد المصادر؟"],
    disclaimer: "مساعد تعليمي، وليس مفتياً ولا مصدرًا معتمدًا — تحقّق دائمًا من المصادر المعتمدة.",
  },
  en: {
    name: "Anees",
    role: "Platform assistant",
    launcher: "Ask Anees",
    greeting:
      "Welcome! I'm Anees, your guide on the platform. Ask about any section or request a short explanation.",
    placeholder: "Type your question…",
    send: "Send",
    close: "Close assistant",
    thinking: "Anees is thinking…",
    error: "The assistant is unreachable right now. Please try again shortly.",
    suggestions: ["How do I start?", "What's in the Hadith section?", "Explain the Library", "Where are the sources?"],
    disclaimer: "An educational assistant, not a mufti or an authoritative source — always verify against approved sources.",
  },
} as const;

export function PlatformAssistant() {
  const lang = useInstitution((state) => state.lang);
  const ar = lang !== "en";
  const copy = ar ? COPY.ar : COPY.en;
  const dir = ar ? "rtl" : "ltr";

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState<AssistantMessage[]>([
    { role: "assistant", content: COPY.ar.greeting },
  ]);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const aliveRef = useRef(true);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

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

  async function send(text: string) {
    const value = text.trim();
    if (!value || busy) return;
    setError("");
    const history: AssistantMessage[] = [...messages, { role: "user", content: value }];
    setMessages(history);
    setInput("");
    setBusy(true);
    try {
      const result = await askAssistant(history, ar ? "ar" : "en");
      if (!aliveRef.current) return;
      setMessages([...history, { role: "assistant", content: result.reply }]);
    } catch {
      if (!aliveRef.current) return;
      setError(copy.error);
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
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="platform-assistant-panel"
        aria-label={copy.launcher}
      >
        <span className={styles.launcherGlyph} aria-hidden="true">
          <Sparkles size={20} />
        </span>
        <span className={styles.launcherText}>{copy.launcher}</span>
      </button>

      {open ? (
        <section
          id="platform-assistant-panel"
          className={styles.panel}
          role="dialog"
          aria-label={`${copy.name} — ${copy.role}`}
          dir={dir}
        >
          <header className={styles.head}>
            <span className={styles.avatar} aria-hidden="true">
              <Sparkles size={18} />
            </span>
            <div className={styles.identity}>
              <strong>{copy.name}</strong>
              <small>{copy.role}</small>
            </div>
            <button type="button" className={styles.closeBtn} onClick={() => setOpen(false)} aria-label={copy.close}>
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
                <LoaderCircle size={15} className={styles.spin} aria-hidden="true" /> {copy.thinking}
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
              {copy.suggestions.map((suggestion) => (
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
              placeholder={copy.placeholder}
              maxLength={2000}
              aria-label={copy.placeholder}
              disabled={busy}
            />
            <button type="submit" disabled={busy || !input.trim()} aria-label={copy.send}>
              {busy ? <LoaderCircle size={18} className={styles.spin} aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}
            </button>
          </form>
          <p className={styles.disclaimer}>{copy.disclaimer}</p>
        </section>
      ) : null}
    </>
  );
}