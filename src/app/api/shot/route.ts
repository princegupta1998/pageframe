import { getDevice } from "@/lib/devices";
import { sanitizeOptions } from "@/lib/options";
import { normalizeUrl } from "@/lib/url";
import { assertSafeUrl, siteLoginFor } from "@/lib/guard";
import { sanitizeLogin, type SiteLogin } from "@/lib/auth";
import { getBrowser, resetBrowser, withSlot } from "@/lib/browser";
import { captureShot, friendlyError, failureKind } from "@/lib/capture";
import { allow, clientIp } from "@/lib/rate-limit";
import { checkPasscode } from "@/lib/passcode";

// One screenshot per request, so each call stays well inside Vercel's time limit.
// Up to 300 seconds (the Hobby maximum), so the fallback retries below have room to run
export const maxDuration = 300;

const LIMIT = Number(process.env.SHOTS_PER_IP_PER_10_MIN) || 120;
const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(req: Request) {
  const denied = checkPasscode(req);
  if (denied) return denied;
  let body: { url?: unknown; device?: unknown; options?: unknown; login?: unknown };
  try { body = await req.json(); } catch { return fail(400, "Invalid request."); }

  const url = normalizeUrl(body.url);
  if (!url) return fail(400, "That doesn't look like a website address.");
  const device = getDevice(String(body.device ?? ""));
  if (!device) return fail(400, "Unknown device.");
  const opts = sanitizeOptions(body.options);

  if (!allow(clientIp(req), LIMIT, 10 * 60_000)) {
    return fail(429, "Too many screenshots in a short time. Wait a few minutes and try again.");
  }
  try { await assertSafeUrl(url); }
  catch (e) { return fail(400, `${new URL(url).hostname}: ${(e as Error).message}.`); }

  // Only attach the login if this site actually asks for one
  let login: SiteLogin | null;
  try { login = await siteLoginFor(url, sanitizeLogin(body.login)); }
  catch (e) { return fail(401, friendlyError(e)); }

  const take = () => withSlot(async () => captureShot(await getBrowser(), { url, device, opts, login }));

  try {
    let shot;
    try {
      shot = await take();
    } catch (e) {
      const kind = failureKind(e);
      console.warn(`first attempt failed (${kind})`, url, device.id, String((e as Error)?.message).slice(0, 200));
      // Never fall back to a partial screenshot. A crash gets a fresh browser and the
      // full page again; if that fails too, the user gets an error and a Retry button.
      if (kind === "crash" || kind === "too-big") await resetBrowser();
      if (kind === "other") throw e;
      shot = await take();
    }

    // Streamed, because Vercel limits normal responses to 4.5 MB but not streamed ones.
    // One part = a plain JPEG. Several parts (pages taller than a JPEG can hold) are sent
    // back to back, with their sizes in X-Part-Sizes so the page can split them again.
    const parts = shot.parts;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        const CHUNK = 256 * 1024;
        for (const p of parts) {
          for (let i = 0; i < p.buffer.byteLength; i += CHUNK) controller.enqueue(p.buffer.subarray(i, i + CHUNK));
        }
        controller.close();
      },
    });
    return new Response(body, {
      headers: {
        "Content-Type": parts.length === 1 ? "image/jpeg" : "application/octet-stream",
        "Cache-Control": "no-store",
        "X-Width": String(shot.width),
        "X-Height": String(shot.height),
        "X-Truncated": shot.truncated ? "1" : "0",
        "X-Part-Sizes": parts.map((p) => p.buffer.byteLength).join(","),
        "X-Part-Heights": parts.map((p) => p.height).join(","),
        "X-Status": String(shot.httpStatus),
        "X-Broken-Images": encodeURIComponent(JSON.stringify(shot.broken)),
      },
    });
  } catch (e) {
    console.error("shot failed", url, device.id, e);
    return fail(/AUTH_/.test(String((e as Error)?.message)) ? 401 : 502, friendlyError(e));
  }
}
