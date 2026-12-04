import { passcodeOk } from "@/lib/passcode";
import { allow, clientIp } from "@/lib/rate-limit";

// Checks a passcode typed on the page. Limited to 10 tries per 10 minutes per visitor.
export async function POST(req: Request) {
  if (!allow(`p:${clientIp(req)}`, 10, 10 * 60_000)) {
    return Response.json({ ok: false, error: "Too many tries. Wait 10 minutes." }, { status: 429 });
  }
  const body = await req.json().catch(() => ({}));
  const ok = passcodeOk(String((body as { passcode?: unknown }).passcode ?? ""));
  return Response.json({ ok, error: ok ? undefined : "That passcode isn't right." }, { status: ok ? 200 : 403 });
}
