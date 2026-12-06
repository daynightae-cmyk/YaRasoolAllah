import { useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from "react";
import { Link } from "wouter";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Check,
  ChevronLeft,
  CircleAlert,
  Fingerprint,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  Mail,
  MoonStar,
  Phone,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  authApi,
  platformAuthenticatorLikely,
  webauthnSupported,
  type AuthMethods,
  type PasskeyMode,
} from "@/lib/auth-client";
import { friendlyName, providerLabels } from "@/lib/auth-display";
import { AccessScene } from "./AccessScene";
import styles from "./AccessPage.module.css";

type Method = "google" | "phone" | "passkey" | "biometric" | "password";
type PhoneStep = "phone" | "code";

const METHOD_COPY: Record<Method, { ar: string; en: string; hintAr: string; hintEn: string }> = {
  google: { ar: "Google", en: "Google", hintAr: "دخول سريع بحسابك", hintEn: "Continue with your account" },
  phone: { ar: "رقم الهاتف", en: "Phone", hintAr: "رمز تحقق لمرة واحدة", hintEn: "One-time verification code" },
  passkey: { ar: "مفتاح المرور", en: "Passkey", hintAr: "بدون كلمة مرور", hintEn: "Passwordless sign-in" },
  biometric: { ar: "البصمة", en: "Biometrics", hintAr: "باستخدام جهازك", hintEn: "Using this device" },
  password: { ar: "كلمة المرور", en: "Password", hintAr: "لأصحاب الحسابات", hintEn: "For existing accounts" },
};

const ERROR_COPY: Record<string, string> = {
  google_not_configured: "خدمة Google غير مهيأة على الخادم بعد.",
  invalid_state: "انتهت جلسة Google أو تغيّرت. حاول مرة أخرى.",
  google_no_email: "حساب Google لا يوفّر بريدًا إلكترونيًا.",
  google_oauth_failed: "تعذّر إكمال الدخول عبر Google. حاول مرة أخرى.",
  credential_already_linked: "مفتاح المرور هذا مرتبط بحساب آخر.",
  challenge_not_found_or_used: "انتهت جلسة التحقق. ابدأ المحاولة من جديد.",
  phone_not_verified: "رقم الهاتف أو رمز التحقق غير صحيح.",
  otp_wrong: "رمز التحقق غير صحيح.",
  otp_expired: "انتهت صلاحية الرمز. اطلب رمزًا جديدًا.",
  otp_too_many_attempts: "تجاوزت عدد المحاولات. اطلب رمزًا جديدًا.",
  sms_provider_not_configured: "خدمة إرسال الرسائل غير مهيأة في بيئة الإنتاج.",
  invalid_credentials: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
};

function messageFor(error: unknown): string {
  const raw = error instanceof Error ? error.message : "حدث خطأ غير متوقع.";
  if (ERROR_COPY[raw]) return ERROR_COPY[raw];
  if (raw === "NotAllowedError") return "أُلغيت العملية أو لم تسمح بالتحقق على جهازك.";
  if (raw === "SecurityError") return "جهازك يرفض التحقق الآمن هنا. افتح الموقع عبر localhost أو HTTPS.";
  if (raw === "UnknownError") return "تعذّر التواصل مع مفتاح المرور على جهازك.";
  return raw;
}

function BrandSeal() {
  return (
    <div className={styles.brandSeal} aria-label="يا رسول الله">
      <span className={styles.sealOrbit} aria-hidden="true" />
      <img src="/visual-golden/art/logo.webp" alt="" width={70} height={70} />
      <span className={styles.sealSpark} aria-hidden="true"><Sparkles size={12} /></span>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.24c1.9-1.75 2.98-4.32 2.98-7.36Z" />
      <path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.41l-3.24-2.51c-.9.6-2.05.96-3.38.96-2.6 0-4.8-1.76-5.59-4.12H3.06v2.59A10 10 0 0 0 12 22Z" />
      <path fill="#FBBC05" d="M6.41 13.92A6 6 0 0 1 6.1 12c0-.67.11-1.32.31-1.92V7.49H3.06A10 10 0 0 0 2 12c0 1.61.39 3.14 1.06 4.51l3.35-2.59Z" />
      <path fill="#EA4335" d="M12 5.96c1.47 0 2.79.5 3.83 1.5l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.94 5.49l3.35 2.59C7.2 7.72 9.4 5.96 12 5.96Z" />
    </svg>
  );
}

function MethodIcon({ method, size = 20 }: { method: Method; size?: number }) {
  if (method === "google") return <GoogleMark />;
  if (method === "phone") return <Phone size={size} aria-hidden="true" />;
  if (method === "biometric") return <Fingerprint size={size} aria-hidden="true" />;
  if (method === "passkey") return <KeyRound size={size} aria-hidden="true" />;
  return <LockKeyhole size={size} aria-hidden="true" />;
}

export default function AccessPage() {
  const { user, loading: authLoading, refresh, signOut } = useAuth();
  const [methods, setMethods] = useState<AuthMethods | null>(null);
  const [method, setMethod] = useState<Method>("google");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [platformReady, setPlatformReady] = useState(false);
  const [phoneStep, setPhoneStep] = useState<PhoneStep>("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [otpMeta, setOtpMeta] = useState<{ dev?: boolean; expiresInMs?: number }>({});
  const [devCode, setDevCode] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [passkeyAction, setPasskeyAction] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const cardRef = useRef<HTMLElement>(null);

  const paintSpecular = (event: ReactPointerEvent<HTMLElement>) => {
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${(((event.clientX - rect.left) / rect.width) * 100).toFixed(1)}%`);
    card.style.setProperty("--my", `${(((event.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`);
  };

  useEffect(() => {
    // A new session starts from the neutral choice: existing passkey, phone
    // number step, and a clean code field. Without this, signing out would
    // leave the "create passkey" form armed for the next visitor.
    setPasskeyAction("login");
    setPhoneStep("phone");
    setCode("");
    setDevCode("");
  }, [user?.id]);

  useEffect(() => {
    let live = true;
    void authApi.methods().then((value) => {
      if (!live) return;
      setMethods(value);
      if (!value.google.enabled && value.phone.enabled) setMethod("phone");
      else if (!value.google.enabled && value.passkey.enabled) setMethod("passkey");
    }).catch(() => {
      if (live) setError("تعذّر تحميل طرق الدخول. تحقّق من الاتصال ثم أعد المحاولة.");
    });
    void platformAuthenticatorLikely().then((value) => live && setPlatformReady(value));
    return () => { live = false; };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authError = params.get("auth_error");
    if (authError) setError(ERROR_COPY[authError] ?? authError);
    if (params.get("auth") === "google") {
      setNotice("تم الدخول بنجاح عبر Google. أهلًا بك في المؤسسة.");
      refresh();
      params.delete("auth");
      const query = params.toString();
      window.history.replaceState({}, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
    }
  }, [refresh]);

  const available = useMemo<Method[]>(() => {
    if (!methods) return [];
    return (["google", "phone", "passkey", "biometric", "password"] as Method[]).filter((item) => {
      if (item === "password") return methods.password;
      return methods[item]?.enabled;
    });
  }, [methods]);

  async function run(key: string, task: () => Promise<void>) {
    setBusy(key);
    setError("");
    setNotice("");
    try {
      await task();
    } catch (reason) {
      setError(messageFor(reason));
    } finally {
      setBusy(null);
    }
  }

  function completeAuth(success: string) {
    setNotice(success);
    setPassword("");
    setCode("");
    refresh();
  }

  async function handlePhoneSend(event?: FormEvent) {
    event?.preventDefault();
    await run("phone-send", async () => {
      const result = await authApi.phoneSend(phone);
      setOtpMeta(result);
      setPhoneStep("code");
      if (result.dev) {
        setNotice("وضع التطوير: لم تُرسل رسالة SMS حقيقية. استخدم رمز التطوير الظاهر أدناه.");
        try {
          const dev = await authApi.phoneDevCode(phone);
          setDevCode(dev.code);
        } catch {
          setDevCode("");
        }
      } else {
        setNotice("أرسلنا رمز التحقق إلى هاتفك.");
      }
    });
  }

  async function handlePhoneVerify(event: FormEvent) {
    event.preventDefault();
    await run("phone-verify", async () => {
      await authApi.phoneVerify(phone, code);
      completeAuth("تم التحقق من رقم هاتفك بنجاح.");
    });
  }

  async function handlePasskey() {
    await run("passkey", async () => {
      if (passkeyAction === "register") {
        await authApi.passkeyRegister(displayName, "passkey");
        completeAuth("تم إنشاء مفتاح المرور وربطه بحسابك.");
      } else {
        await authApi.passkeyLogin("passkey");
        completeAuth("تم الدخول بأمان باستخدام مفتاح المرور.");
      }
    });
  }

  async function handleBiometric() {
    await run("biometric", async () => {
      await authApi.passkeyLogin("biometric");
      completeAuth("تم التحقق من هويتك على هذا الجهاز.");
    });
  }

  async function handlePassword(event: FormEvent) {
    event.preventDefault();
    await run("password", async () => {
      await authApi.passwordLogin(email, password);
      completeAuth("تم الدخول إلى حسابك بنجاح.");
    });
  }

  async function handleSignOut() {
    await run("logout", async () => {
      await signOut();
      setNotice("تم تسجيل الخروج بأمان.");
    });
  }

  const methodHint = METHOD_COPY[method];

  return (
    <main className={styles.accessPage} dir="rtl" data-access-portal="true">
      <AccessScene />
      <div className={styles.pageGrain} aria-hidden="true" />

      <header className={styles.topbar}>
        <Link href="/" className={styles.backLink}>
          <ArrowRight size={17} aria-hidden="true" />
          <span>العودة إلى المؤسسة</span>
        </Link>
        <div className={styles.topbarMark}>
          <MoonStar size={15} aria-hidden="true" />
          <span>بوابة العضوية</span>
        </div>
        <span className={styles.secureTop}><ShieldCheck size={15} aria-hidden="true" /> اتصال آمن</span>
      </header>

      <section className={styles.stage}>
        <div className={styles.intro}>
          <BrandSeal />
          <p className={styles.eyebrow}><span /> يا رسول الله ﷺ <span /></p>
          <h1>مرحبًا بك في<br /><em>بيتِ العلم والنور</em></h1>
          <p className={styles.lede}>
            ادخل لتُكمل رحلتك، واحفظ تقدمك، وتصل إلى مكتبتك وتجاربك المفضّلة من كل أجهزتك.
          </p>
          <div className={styles.trustRow}>
            <span><ShieldCheck size={15} /> خصوصية محفوظة</span>
            <i />
            <span><BadgeCheck size={15} /> هوية موثّقة</span>
            <i />
            <span><Sparkles size={15} /> تجربة مخصّصة</span>
          </div>
        </div>

        <div className={styles.cardWrap}>
          <span className={styles.cardHalo} aria-hidden="true" />
          <section className={styles.authCard} aria-labelledby="access-title" ref={cardRef} onPointerMove={paintSpecular} data-auth-state={user ? "signed-in" : "anonymous"}>
            <div className={styles.cardTopline} aria-hidden="true"><span /><Sparkles size={12} /><span /></div>

            {authLoading ? (
              <div className={styles.centerState} role="status">
                <LoaderCircle className={styles.spin} size={28} />
                <p>نستعيد جلستك الآمنة…</p>
              </div>
            ) : user ? (
              <div className={styles.signedIn}>
                <div className={styles.successSeal}><Check size={32} /></div>
                <p className={styles.miniEyebrow}>عضو في المؤسسة</p>
                <h2 id="access-title">أهلًا، {friendlyName(user)}</h2>
                <p className={styles.signedEmail} dir="ltr">{user.email}</p>
                <div className={styles.memberPass}>
                  <img src="/visual-golden/art/logo.webp" alt="" width={52} height={52} />
                  <div>
                    <span>بطاقة القارئ</span>
                    <strong>يا رسول الله ﷺ</strong>
                    <small>{providerLabels(user.providers)}</small>
                  </div>
                  <BadgeCheck size={22} />
                </div>
                <div className={styles.memberBenefits}>
                  <span><BookOpen size={17} /> مكتبتك وتقدمك محفوظان</span>
                  <span><Sparkles size={17} /> تجارب مصمّمة لك</span>
                </div>
                <Link href="/" className={styles.primaryButton}>ادخل إلى المؤسسة <ArrowLeft size={18} /></Link>
                <button type="button" className={styles.textButton} onClick={handleSignOut} disabled={busy !== null}>
                  {busy === "logout" ? <LoaderCircle className={styles.spin} size={16} /> : null} تسجيل الخروج
                </button>
              </div>
            ) : (
              <>
                <div className={styles.cardHeading}>
                  <span className={styles.headingIcon}><UserRound size={21} /></span>
                  <div>
                    <h2 id="access-title">ادخل إلى حسابك</h2>
                    <p>اختر الطريقة الأسهل والأكثر أمانًا لك.</p>
                  </div>
                </div>

                <div className={styles.methodTabs} role="tablist" aria-label="طرق الدخول">
                  {available.map((item) => (
                    <button
                      key={item}
                      type="button"
                      role="tab"
                      aria-selected={method === item}
                      data-method={item}
                      className={`${styles.methodTab} ${method === item ? styles.methodTabActive : ""}`}
                      onClick={() => { setMethod(item); setError(""); setNotice(""); }}
                    >
                      <MethodIcon method={item} size={18} />
                      <span>{METHOD_COPY[item].ar}</span>
                    </button>
                  ))}
                </div>

                <div className={styles.methodPanel} role="tabpanel">
                  {method !== "google" ? (
                    <div className={styles.panelHint}>
                      <strong>{methodHint.ar}</strong>
                      <span>{methodHint.hintAr}</span>
                    </div>
                  ) : null}

                  {error ? <div className={styles.alertError} role="alert"><CircleAlert size={17} /><span>{error}</span><button type="button" onClick={() => setError("")} aria-label="إغلاق التنبيه"><X size={15} /></button></div> : null}
                  {notice ? <div className={styles.alertNotice} role="status"><Check size={17} /><span>{notice}</span></div> : null}

                  {method === "google" ? (
                    <div className={styles.googlePanel}>
                      <div className={styles.providerOrbit} aria-hidden="true"><span /><GoogleMark /><span /></div>
                      <button type="button" className={styles.googleButton} onClick={() => authApi.googleSignIn("/")} disabled={busy !== null || !methods?.google.enabled}>
                        <GoogleMark /> المتابعة باستخدام Google
                      </button>
                      <p>سنستخدم اسمك وبريدك الإلكتروني فقط لإنشاء عضويتك. لا ننشر شيئًا دون إذنك.</p>
                    </div>
                  ) : null}

                  {method === "phone" ? (
                    phoneStep === "phone" ? (
                      <form className={styles.form} onSubmit={handlePhoneSend}>
                        <label className={styles.field}>
                          <span>رقم الهاتف</span>
                          <div className={styles.inputWrap} dir="ltr">
                            <Phone size={17} aria-hidden="true" />
                            <input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+20 10 1234 5678" inputMode="tel" autoComplete="tel" required />
                          </div>
                          <small>اكتب الرقم مع رمز الدولة، مثل ‎+20.</small>
                        </label>
                        <button type="submit" className={styles.primaryButton} disabled={busy !== null || !phone.trim()}>
                          {busy === "phone-send" ? <LoaderCircle className={styles.spin} size={18} /> : <ShieldCheck size={18} />} أرسل رمز التحقق
                        </button>
                      </form>
                    ) : (
                      <form className={styles.form} onSubmit={handlePhoneVerify}>
                        <button type="button" className={styles.changeNumber} onClick={() => { setPhoneStep("phone"); setCode(""); setError(""); }}><ChevronLeft size={15} /> تغيير الرقم</button>
                        <label className={styles.field}>
                          <span>رمز التحقق المكوّن من 6 أرقام</span>
                          <input className={styles.otpInput} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="••••••" maxLength={6} required autoFocus dir="ltr" />
                          <small>أُرسل إلى <b dir="ltr">{phone}</b>{otpMeta.expiresInMs ? ` · صالح ${Math.round(otpMeta.expiresInMs / 60000)} دقائق` : ""}</small>
                        </label>
                        {otpMeta.dev ? (
                          <div className={styles.devHint}>
                            <span>وضع التطوير — لا تُرسل SMS حقيقية.</span>
                            {devCode ? (
                              <button type="button" className={styles.devCode} onClick={() => setCode(devCode)} dir="ltr" data-dev-code={devCode}>
                                {devCode} <span>اضغط للتعبئة</span>
                              </button>
                            ) : (
                              <code dir="ltr">/api/auth/phone/dev-code</code>
                            )}
                          </div>
                        ) : null}
                        <button type="submit" className={styles.primaryButton} disabled={busy !== null || code.length !== 6}>
                          {busy === "phone-verify" ? <LoaderCircle className={styles.spin} size={18} /> : <Check size={18} />} تحقّق وادخل
                        </button>
                        <button type="button" className={styles.textButton} onClick={() => void handlePhoneSend()} disabled={busy !== null}>إعادة إرسال الرمز</button>
                      </form>
                    )
                  ) : null}

                  {method === "passkey" ? (
                    <div className={styles.form}>
                      <div className={`${styles.featureMark} ${styles.passkeyMark}`} aria-hidden="true"><KeyRound size={34} /><span /><span /></div>
                      {!webauthnSupported() ? <div className={styles.alertError}>هذا المتصفح لا يدعم مفاتيح المرور. استخدم Chrome أو Safari أو Edge حديثًا.</div> : null}
                      <div className={styles.inlineSwitch} role="group" aria-label="إجراء مفتاح المرور">
                        <button type="button" className={passkeyAction === "login" ? styles.switchActive : ""} onClick={() => setPasskeyAction("login")}>لديّ مفتاح مرور</button>
                        <button type="button" className={passkeyAction === "register" ? styles.switchActive : ""} onClick={() => setPasskeyAction("register")}>إنشاء مفتاح جديد</button>
                      </div>
                      {passkeyAction === "register" ? <label className={styles.field}><span>اسم يظهر على مفتاح المرور</span><div className={styles.inputWrap}><UserRound size={17} /><input value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="مثال: أحمد" minLength={2} maxLength={60} autoComplete="name" /></div></label> : null}
                      <button type="button" className={styles.primaryButton} onClick={() => void handlePasskey()} disabled={busy !== null || !webauthnSupported() || (passkeyAction === "register" && displayName.trim().length < 2)}>
                        {busy === "passkey" ? <LoaderCircle className={styles.spin} size={18} /> : <KeyRound size={18} />}
                        {passkeyAction === "register" ? "إنشاء مفتاح المرور" : "الدخول بمفتاح المرور"}
                      </button>
                      <p className={styles.finePrint}>سيتيح جهازك التحقق ببصمتك أو رمز الجهاز. مفتاح المرور يبقى على جهازك ولا نراه.</p>
                    </div>
                  ) : null}

                  {method === "biometric" ? (
                    <div className={`${styles.form} ${styles.biometricForm}`}>
                      <button type="button" className={styles.biometricOrb} onClick={() => void handleBiometric()} disabled={busy !== null || !webauthnSupported()} aria-label="التحقق بالبصمة">
                        <span className={styles.biometricRing} />
                        <span className={styles.biometricRingSecond} />
                        {busy === "biometric" ? <LoaderCircle className={styles.spin} size={44} /> : <Fingerprint size={48} strokeWidth={1.4} />}
                      </button>
                      <h3>المس المستشعر للتحقق</h3>
                      <p>{platformReady ? "جهازك يدعم التحقق البيومتري الآمن." : "سيستخدم جهازك بصمته أو رمز قفل الشاشة للتحقق."}</p>
                      <button type="button" className={styles.primaryButton} onClick={() => void handleBiometric()} disabled={busy !== null || !webauthnSupported()}>
                        {busy === "biometric" ? <LoaderCircle className={styles.spin} size={18} /> : <Fingerprint size={18} />} تحقّق بالبصمة
                      </button>
                    </div>
                  ) : null}

                  {method === "password" ? (
                    <form className={styles.form} onSubmit={handlePassword}>
                      <label className={styles.field}><span>البريد الإلكتروني</span><div className={styles.inputWrap} dir="ltr"><Mail size={17} /><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" required /></div></label>
                      <label className={styles.field}><span>كلمة المرور</span><div className={styles.inputWrap} dir="ltr"><LockKeyhole size={17} /><input type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••" autoComplete="current-password" required /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}>{showPassword ? "إخفاء" : "إظهار"}</button></div></label>
                      <button type="submit" className={styles.primaryButton} disabled={busy !== null}>{busy === "password" ? <LoaderCircle className={styles.spin} size={18} /> : <LockKeyhole size={18} />} دخول آمن</button>
                    </form>
                  ) : null}
                </div>

                <div className={styles.cardFooter}>
                  <ShieldCheck size={14} />
                  <span>بياناتك مشفّرة ولا نشاركها مع أي طرف.</span>
                </div>
              </>
            )}
          </section>
          <p className={styles.legal}>بالمتابعة أنت توافق على <Link href="/sources">شروط الاستخدام وسياسة الخصوصية</Link>.</p>
        </div>
      </section>

      <footer className={styles.pageFooter}>
        <span>منصة عالمية للسيرة النبوية والقرآن والسنة</span>
        <span className={styles.footerVerse}>﴿ وَمَا أَرْسَلْنَاكَ إِلَّا رَحْمَةً لِّلْعَالَمِينَ ﴾</span>
      </footer>
    </main>
  );
}
