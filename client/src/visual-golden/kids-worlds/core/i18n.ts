/**
 * Interface text for the kids worlds.
 *
 * Text lives in the existing locale files (`client/src/data/locales/*.json`
 * under the `kidsWorlds` namespace). The active language comes from the same
 * single persisted authority the institutional store uses (`useInstitution.lang`),
 * which is also what `LanguageProvider` is built on. This keeps kids-worlds
 * components usable in isolation (splash, loader, tests) without depending on
 * a React context provider.
 */
import arMessages from "@/data/locales/ar.json";
import enMessages from "@/data/locales/en.json";
import { useInstitution } from "@/visual-golden/lib/institution/store";

type Dict = Record<string, unknown>;

const TABLES: Record<"ar" | "en", Dict> = {
  ar: (arMessages as Dict).kidsWorlds as Dict,
  en: (enMessages as Dict).kidsWorlds as Dict,
};

function dig(table: Dict, key: string): string | null {
  let value: unknown = table;
  for (const part of key.split(".")) {
    if (!value || typeof value !== "object") return null;
    value = (value as Dict)[part];
  }
  return typeof value === "string" ? value : null;
}

export function translateKids(lang: string, key: string, vars?: Record<string, string | number>): string {
  const order: Array<"ar" | "en"> = lang === "ar" ? ["ar", "en"] : ["en", "ar"];
  let text: string | null = null;
  for (const l of order) {
    text = dig(TABLES[l], key);
    if (text !== null) break;
  }
  const base = text ?? key;
  if (!vars) return base;
  return base.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match,
  );
}

export function useKidsText() {
  const lang = useInstitution((state) => state.lang);
  const isAr = lang === "ar";
  return {
    lang,
    isAr,
    dir: (isAr || lang === "ur" ? "rtl" : "ltr") as "rtl" | "ltr",
    t: (key: string, vars?: Record<string, string | number>) => translateKids(lang, key, vars),
    pick: (ar: string, en: string) => (isAr ? ar : en),
  };
}
