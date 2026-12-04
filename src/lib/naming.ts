/** Safe in browser and server. */

/** Today's date in the visitor's own time zone, as YYYY-MM-DD. */
export function localDate(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/**
 * Name for the ZIP and the folder inside it: website name, then date.
 *   one site   -> knowseafood.com-2026-12-04
 *   many sites -> knowseafood.com-and-2-more-2026-12-04
 */
export function zipBaseName(sites: string[], date: string): string {
  const unique = [...new Set(sites.filter(Boolean))];
  const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9.-]+/g, "-").replace(/^-+|-+$/g, "") || "screenshots";
  const first = unique.length ? clean(unique[0]) : "screenshots";
  const more = unique.length > 1 ? `-and-${unique.length - 1}-more` : "";
  return `${first}${more}-${date}`;
}
