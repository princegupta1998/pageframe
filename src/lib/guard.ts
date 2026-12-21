import "server-only";
/**
 * SSRF protection. A public screenshot tool is a browser that opens any URL a
 * stranger types. Without this, someone could screenshot internal addresses
 * like 127.0.0.1 or the cloud metadata endpoint (169.254.169.254).
 * Every hostname, for the page and every file it loads, is checked.
 */
import dns from "node:dns/promises";
import { loginFor, bareHost, type Login, type SiteLogin } from "./auth";
import net from "node:net";

function privateV4(ip: string) {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19))
  );
}

function isPrivate(ip: string) {
  if (net.isIPv4(ip)) return privateV4(ip);
  const x = ip.toLowerCase();
  if (x === "::" || x === "::1") return true;
  if (x.startsWith("::ffff:")) {
    const v4 = x.slice(7);
    return net.isIPv4(v4) ? privateV4(v4) : true;
  }
  return /^f[cd]/.test(x) || /^fe[89ab]/.test(x);
}

type HostCheck = "ok" | "private" | "unresolved";
const cache = new Map<string, { result: HostCheck; exp: number }>();

// Local testing only: lets the tool open pages on this computer. Ignored on Vercel,
// so a deployed site can never be pointed at private addresses.
const ALLOW_PRIVATE = process.env.ALLOW_PRIVATE_URLS === "true" && !process.env.VERCEL;

export async function checkHost(rawHost: string): Promise<HostCheck> {
  if (ALLOW_PRIVATE) return "ok";
  const host = rawHost.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host) return "unresolved";
  if (net.isIP(host)) return isPrivate(host) ? "private" : "ok";
  if (host === "localhost" || /\.(localhost|local|internal|lan|home)$/.test(host)) return "private";

  const hit = cache.get(host);
  if (hit && hit.exp > Date.now()) return hit.result;

  let result: HostCheck;
  try {
    const addrs = await dns.lookup(host, { all: true });
    result = !addrs.length ? "unresolved" : addrs.some((a) => isPrivate(a.address)) ? "private" : "ok";
  } catch {
    result = "unresolved";
  }
  if (cache.size > 5000) cache.clear();
  cache.set(host, { result, exp: Date.now() + 60_000 });
  return result;
}

export const hostIsSafe = async (host: string) => (await checkHost(host)) === "ok";

export async function assertSafeUrl(url: string) {
  const result = await checkHost(new URL(url).hostname);
  if (result === "private") throw new Error("points to a private or local network address, which is not allowed");
  if (result === "unresolved") throw new Error("this domain could not be found. Check the spelling");
}

/**
 * fetch() that re-checks every redirect, so a redirect can't lead into a private network.
 * If a staging login is active for this request, it's added only for that site's host,
 * so a redirect to another domain never carries the password along.
 */
export async function safeFetch(url: string, init: RequestInit = {}, maxHops = 5) {
  for (let i = 0; i <= maxHops; i++) {
    await assertSafeUrl(url);
    const headers = new Headers(init.headers);
    const auth = loginFor(url);
    if (auth) headers.set("Authorization", auth); else headers.delete("Authorization");
    const res = await fetch(url, { ...init, headers, redirect: "manual", signal: AbortSignal.timeout(15_000) });
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) {
      await res.body?.cancel();
      url = new URL(loc, url).toString();
      continue;
    }
    return { res, finalUrl: url };
  }
  throw new Error("Too many redirects");
}

/**
 * Asks the site, without any login, whether it wants one. Only a site that answers
 * "401 + Basic challenge" gets the user's login: that's what keeps the password from
 * going to every site in a run.
 *  - null: no password needed (the login is ignored)
 *  - SiteLogin: use this login for this host
 */
export async function siteLoginFor(url: string, login: Login | null): Promise<SiteLogin | null> {
  try {
    const { res, finalUrl } = await safeFetch(url, { headers: { "User-Agent": "Mozilla/5.0 PageFrame" } });
    await res.body?.cancel();
    const challenge = res.headers.get("www-authenticate") ?? "";
    if (res.status !== 401 || !/basic/i.test(challenge)) return null;
    if (!login) throw new Error("AUTH_REQUIRED");
    return { ...login, host: bareHost(new URL(finalUrl).hostname) };
  } catch (e) {
    if ((e as Error).message === "AUTH_REQUIRED") throw e;
    return null; // network problems surface later, during the capture itself
  }
}
