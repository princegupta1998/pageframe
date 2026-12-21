import "server-only";
/**
 * Bot protection for the public tool (optional): Cloudflare Turnstile, free and mostly
 * invisible to real visitors. Each screenshot uses real server time, so without this a
 * bot could run up the hosting bill.
 *
 * Turned on when TURNSTILE_SECRET_KEY and NEXT_PUBLIC_TURNSTILE_SITE_KEY are set.
 * A visitor passes the check once; the server then gives their browser a signed pass
 * that's valid for 30 minutes, so they're not checked again for every screenshot.
 */
import crypto from "node:crypto";

const SECRET = process.env.TURNSTILE_SECRET_KEY || "";
const SIGNING_KEY = process.env.SESSION_SECRET || SECRET;
export const PASS_MINUTES = 30;
export const humanCheckEnabled = () => SECRET.length > 0 && !!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

const sign = (data: string) => crypto.createHmac("sha256", SIGNING_KEY).update(data).digest("base64url");

/** A pass that expires: "<expiry>.<signature>". Nothing about the visitor is stored. */
export function issuePass(now = Date.now()): { pass: string; expires: number } {
  const expires = now + PASS_MINUTES * 60_000;
  return { pass: `${expires}.${sign(String(expires))}`, expires };
}

export function passValid(pass: string | null | undefined, now = Date.now()): boolean {
  if (!pass) return false;
  const [exp, sig] = pass.split(".");
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) < now) return false;
  const want = Buffer.from(sign(exp));
  const got = Buffer.from(sig);
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}

/** Asks Cloudflare whether the Turnstile token from the page is genuine. */
export async function verifyTurnstile(token: string, ip: string): Promise<boolean> {
  try {
    const form = new URLSearchParams({ secret: SECRET, response: token });
    if (ip && ip !== "unknown") form.set("remoteip", ip);
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST", body: form, signal: AbortSignal.timeout(10_000),
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

/** For API routes: a 403 if bot protection is on and the visitor has no valid pass. */
export async function checkHuman(req: Request): Promise<Response | null> {
  if (!humanCheckEnabled() || passValid(req.headers.get("x-pf-pass"))) return null;
  return Response.json({ error: "Please confirm you're human, then try again.", code: "verify" }, { status: 403 });
}
