import { ADSENSE } from "@/lib/site";

/**
 * /ads.txt tells ad buyers that Google is allowed to sell ads on this site. Without it,
 * AdSense shows a warning and can limit earnings. Built from NEXT_PUBLIC_ADSENSE_CLIENT.
 */
export function GET() {
  const pub = ADSENSE.client.replace(/^ca-/, "");
  const body = pub ? `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n` : "# Add NEXT_PUBLIC_ADSENSE_CLIENT to publish your ads.txt\n";
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
