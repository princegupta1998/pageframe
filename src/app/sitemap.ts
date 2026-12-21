import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { GUIDES } from "@/content/guides";

export default function sitemap(): MetadataRoute.Sitemap {
  const page = (path: string, priority: number, changeFrequency: "weekly" | "monthly" | "yearly") =>
    ({ url: `${SITE.url}${path}`, priority, changeFrequency });
  return [
    page("/", 1, "weekly"),
    page("/guides", 0.7, "monthly"),
    ...GUIDES.map((g) => page(`/guides/${g.slug}`, 0.7, "monthly")),
    page("/about", 0.4, "yearly"),
    page("/contact", 0.3, "yearly"),
    page("/privacy", 0.2, "yearly"),
    page("/terms", 0.2, "yearly"),
  ];
}
