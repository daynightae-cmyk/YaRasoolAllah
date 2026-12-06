const PROVIDER_LABELS: Record<string, string> = {
  google: "Google",
  phone: "الهاتف",
  passkey: "مفتاح المرور",
  biometric: "البصمة",
  password: "كلمة المرور",
};

/** Human labels for the linked auth methods, e.g. «Google · الهاتف». */
export function providerLabels(providers: unknown): string {
  if (!Array.isArray(providers) || providers.length === 0) return "حساب موثّق";
  return providers.map((item) => PROVIDER_LABELS[String(item)] ?? String(item)).join(" · ");
}

/**
 * Numeric usernames (legacy phone sign-ups) read as machine output, not a
 * name. New phone users receive «قارئ …» from the server; this keeps old
 * identities graceful without exposing raw digits as the reader's name.
 */
export function friendlyName(user: { username?: string; email?: string }): string {
  const name = (user.username ?? "").trim();
  if (name && !/^\d+$/.test(name)) return name;
  return "قارئنا";
}
