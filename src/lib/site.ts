/**
 * Site-wide settings, all from environment variables (Vercel → Settings → Environment
 * Variables), so nothing in the code needs changing for your domain, name or ads.
 */
const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "";

export const SITE = {
  name: process.env.NEXT_PUBLIC_APP_NAME || "PageFrame",
  /** Your public address, e.g. https://pageframe.app (used in SEO tags, sitemap, ads.txt) */
  url: (process.env.NEXT_PUBLIC_SITE_URL || vercelUrl || "http://localhost:3000").replace(/\/+$/, ""),
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "contact@devoprince.com",
  owner: process.env.NEXT_PUBLIC_OWNER_NAME || "Prince Gupta",
  /** Shown in the Terms; change if the business is registered elsewhere */
  jurisdiction: process.env.NEXT_PUBLIC_JURISDICTION || "India",
  title: "Full-Page Website Screenshots on Every Device, Free",
  description:
    "Take full-page screenshots of any website on desktop, tablet and phone. Captures lazy images, animations and every page of a site, then downloads everything as one ZIP. Free, no sign-up.",
  legalUpdated: "21 December 2026",
};

/**
 * Google AdSense. Set NEXT_PUBLIC_ADSENSE_CLIENT (ca-pub-...) to load AdSense and enable
 * Auto ads; add slot IDs to also place fixed ad units in chosen spots.
 */
export const ADSENSE = {
  client: process.env.NEXT_PUBLIC_ADSENSE_CLIENT || "",
  slots: {
    home: process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME || "",
    results: process.env.NEXT_PUBLIC_ADSENSE_SLOT_RESULTS || "",
    article: process.env.NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE || "",
  },
};
