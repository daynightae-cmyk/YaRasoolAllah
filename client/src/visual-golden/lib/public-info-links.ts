/**
 * The institution's public reference pages.
 *
 * One source of truth for the shell footer and for the cross-links the pages
 * render among themselves, so a route or a label can never drift between the
 * two places that surface it.
 */
export interface PublicInfoLink {
  path: string;
  labelAr: string;
  labelEn: string;
}

export const PUBLIC_INFO_LINKS: readonly PublicInfoLink[] = [
  { path: "/about", labelAr: "عن الصرح", labelEn: "About" },
  { path: "/privacy", labelAr: "سياسة الخصوصية", labelEn: "Privacy" },
  { path: "/terms", labelAr: "شروط الاستخدام", labelEn: "Terms" },
  { path: "/contact", labelAr: "تواصل معنا", labelEn: "Contact" },
];
