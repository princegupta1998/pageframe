import "server-only";
/**
 * Optional team passcode. Set PAGEFRAME_PASSCODE in Vercel's environment variables and
 * the tool asks for it once per browser; without it, nobody can start screenshots.
 * This stops strangers and bots from using up the free monthly allowance.
 * Not set = the tool stays open, as before.
 */
import crypto from "node:crypto";

export const PASSCODE = process.env.PAGEFRAME_PASSCODE || "";
export const passcodeRequired = () => PASSCODE.length > 0;

/** Constant-time compare, so the passcode can't be guessed by measuring response times. */
export function passcodeOk(given: string | null | undefined): boolean {
  if (!passcodeRequired()) return true;
  const a = crypto.createHash("sha256").update(String(given ?? "")).digest();
  const b = crypto.createHash("sha256").update(PASSCODE).digest();
  return crypto.timingSafeEqual(a, b);
}

/** For API routes: a 403 response if the passcode is missing or wrong, otherwise null. */
export function checkPasscode(req: Request): Response | null {
  if (passcodeOk(req.headers.get("x-pf-passcode"))) return null;
  return Response.json({ error: "Enter the team passcode to use this tool.", code: "passcode" }, { status: 403 });
}
