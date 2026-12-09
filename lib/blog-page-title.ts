const BRAND = "Students Traffic";

export function blogPageTitle(rawTitle: string): string {
  const title = rawTitle.trim().replace(/(?:\s*\|\s*Students Traffic\s*)+$/i, "").trim();
  return title && title.toLowerCase() !== BRAND.toLowerCase() ? `${title} | ${BRAND}` : BRAND;
}
