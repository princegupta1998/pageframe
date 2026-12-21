import { humanCheckEnabled, issuePass, verifyTurnstile } from "@/lib/human";
import { allow, clientIp } from "@/lib/rate-limit";

// Exchanges a Turnstile token (proof the visitor is human) for a 30-minute pass.
export async function POST(req: Request) {
  if (!humanCheckEnabled()) return Response.json(issuePass());
  const ip = clientIp(req);
  if (!allow(`h:${ip}`, 30, 10 * 60_000)) return Response.json({ error: "Too many tries. Wait a few minutes." }, { status: 429 });
  const body = (await req.json().catch(() => ({}))) as { token?: unknown };
  const ok = typeof body.token === "string" && body.token.length < 4096 && (await verifyTurnstile(body.token, ip));
  if (!ok) return Response.json({ error: "The human check didn't pass. Please try again." }, { status: 403 });
  return Response.json(issuePass());
}
