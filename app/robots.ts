import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  // Pages stay crawlable on purpose: the layout marks them noindex, and a
  // crawler has to be able to fetch a page to see that.
  return { rules: [{ userAgent: "*", disallow: ["/api/", "/r/"] }] };
}
