import "server-only";
/**
 * Password-protected (staging) sites. Many staging servers use HTTP Basic Auth:
 * the browser's own login box that pops up before the site loads.
 *
 * Safety rule: the login is only ever sent to the one site that asked for it
 * (answered "401 Unauthorized" with a Basic challenge). Other sites in the same run,
 * and third-party scripts, fonts or ads on the page, never receive it.
 * Nothing is stored: the login arrives with each request and is forgotten after.
 */
import { AsyncLocalStorage } from "node:async_hooks";

export interface Login { username: string; password: string }
export interface SiteLogin extends Login { host: string }

export function sanitizeLogin(raw: unknown): Login | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const username = String(o.username ?? "").slice(0, 200);
  const password = String(o.password ?? "").slice(0, 200);
  return username || password ? { username, password } : null;
}

export const bareHost = (h: string) => h.toLowerCase().replace(/^www\./, "");

export function authHeader(l: Login) {
  return "Basic " + Buffer.from(`${l.username}:${l.password}`, "utf8").toString("base64");
}

/** The login active for the current request (read by safeFetch). */
export const loginStore = new AsyncLocalStorage<SiteLogin | null>();

export function loginFor(url: string): string | null {
  const l = loginStore.getStore();
  return l && bareHost(new URL(url).hostname) === l.host ? authHeader(l) : null;
}
