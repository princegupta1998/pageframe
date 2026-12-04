import { connection } from "next/server";
import { passcodeRequired } from "@/lib/passcode";

// For uptime monitors (e.g. UptimeRobot, free) and for the page to know whether a
// passcode is needed. Never cached, so it always reflects the live deployment.
export async function GET() {
  // Answer at request time: otherwise Next.js freezes this at build time, and a passcode
  // added later in Vercel's settings would never be reported to the page
  await connection();
  return Response.json(
    { ok: true, passcodeRequired: passcodeRequired(), version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
