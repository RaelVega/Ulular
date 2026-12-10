import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

/** Solo páginas públicas e indexables (las que responden 200 y son canónicas). */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages: { path: string; priority: number; changeFrequency: "weekly" | "monthly" }[] = [
    { path: "/", priority: 1, changeFrequency: "weekly" },
    { path: "/reservar", priority: 0.9, changeFrequency: "weekly" },
    { path: "/backline", priority: 0.8, changeFrequency: "monthly" },
    { path: "/eventos", priority: 0.8, changeFrequency: "weekly" },
    { path: "/live-sessions", priority: 0.7, changeFrequency: "monthly" },
    { path: "/transporte", priority: 0.7, changeFrequency: "monthly" },
    { path: "/privacidad", priority: 0.2, changeFrequency: "monthly" },
  ];
  const lastModified = new Date();
  return pages.map((p) => ({
    url: `${SITE_URL}${p.path === "/" ? "" : p.path}`,
    lastModified,
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }));
}
