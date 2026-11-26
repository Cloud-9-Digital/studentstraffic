import { refreshPublishedPages } from "./refresh-published-pages";
import { env } from "@/lib/env";

/**
 * Calls the running Next.js server's /api/revalidate route so cache tags set
 * via cacheTag() actually get invalidated after an out-of-band script writes
 * to the database. Calling revalidateTag() directly from a standalone script
 * would not work -- it has no connection to the actual running server process.
 */
type RevalidateOptions = {
  /**
   * Required, so no caller inherits the catalogue additions by accident.
   * - "catalog": adds the bounded discovery-index tags and index paths; must
   *   target slugs or paths, or the route expires every catalogue route pattern.
   * - "guide": maps slugs to guide:<slug> and /<slug>; adds no shared tags.
   * - "exact": sends only the given tags and paths.
   * - "blog": blog posts only.
   */
  scope: "blog" | "catalog" | "guide" | "exact";
  slugs?: string[];
  paths?: string[];
  withdrawn?: boolean;
};

// These tags regenerate the entire catalogue against Neon (2026-09-09 outage).
// Scripts send entity-scoped tags instead; see
// docs/university-pipeline-architecture.md and tests/db-egress-guards.test.ts.
const SHARED_CATALOGUE_TAGS = new Set(["catalog", "universities", "countries", "courses"]);

export async function triggerRevalidate(
  tags: string[],
  options: RevalidateOptions,
) {
  const sharedTags = tags.filter((tag) => SHARED_CATALOGUE_TAGS.has(tag));
  if (sharedTags.length > 0) {
    throw new Error(
      `Refusing to expire shared cache tag(s) ${sharedTags.join(", ")}. Send entity-scoped tags and exact paths instead.`,
    );
  }
  if (options.scope === "catalog" && !options.slugs?.length && !options.paths?.length) {
    throw new Error(
      "scope \"catalog\" needs slugs or paths; without a target the route expires every catalogue route pattern.",
    );
  }

  if (!env.siteUrl || !env.revalidateSecret) {
    console.warn(
      "Skipping cache revalidation: NEXT_PUBLIC_SITE_URL or REVALIDATE_SECRET is not configured.",
    );
    return;
  }

  const site = new URL(env.siteUrl);
  const endpoint = new URL("/api/revalidate", site);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.revalidateSecret}`, "Content-Type": "application/json" },
    body: JSON.stringify({ scope: options.scope, tag: tags, slug: options.slugs, path: options.paths }),
  });
  if (!response.ok) throw new Error(`Cache revalidation failed: HTTP ${response.status}.`);

  if (options.scope === "catalog") {
    const result = await response.json() as { staticPaths: string[] };
    const warm = [...new Set([
      ...(options.slugs ?? []).map(slug => "/" + slug),
      ...(options.paths ?? []).filter(path => path.startsWith("/university/")),
    ])];
    await refreshPublishedPages(result.staticPaths, warm, !!options.withdrawn, site);
  }
  console.log(`Revalidated ${tags.length} cache tags for ${options.scope}.`);
}
