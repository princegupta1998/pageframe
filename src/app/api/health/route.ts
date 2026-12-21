import { connection } from "next/server";


// For uptime monitors (e.g. UptimeRobot, free). Never cached, so it reflects the live deployment.
export async function GET() {
  // Answer at request time, not frozen at build time
  await connection();
  return Response.json(
    { ok: true, version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
