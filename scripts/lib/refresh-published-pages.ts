// The publisher can use a private gateway to render fresh HTML before removing
// edge copies. Only absolute paths from our own revalidation response are used.
export async function refreshPublishedPages(paths: string[], warm: string[], withdrawn: boolean, site: URL) {
  const zone = process.env.CATALOG_CLOUDFLARE_ZONE_ID;
  const token = process.env.CATALOG_CLOUDFLARE_PURGE_TOKEN;
  const origin = process.env.CATALOG_WARM_ORIGIN;
  if (Boolean(zone) !== Boolean(token)) throw new Error("Configure both catalogue Cloudflare purge settings.");
  const uniquePaths = [...new Set(paths)];
  for (const path of [...uniquePaths, ...warm]) {
    if (!/^\/[a-z0-9/-]+$/.test(path) || path.startsWith("//")) throw new Error("Unexpected catalogue path.");
  }
  async function render(path: string, base: URL, direct: boolean) {
    const response = await fetch(new URL(path, base), {
      redirect: "manual",
      headers: direct ? { Host: site.host, Accept: "text/html" } : { Accept: "text/html" },
      signal: AbortSignal.timeout(30000),
    });
    const expected = withdrawn ? 404 : 200;
    if (response.status !== expected || !response.headers.get("content-type")?.includes("text/html")) {
      await response.body?.cancel();
      throw new Error(`Unexpected response for ${path}: HTTP ${response.status}, expected ${expected} HTML.`);
    }
    // Consume the entire render before allowing a subsequent purge.
    await response.arrayBuffer();
  }
  if (origin) {
    for (const path of warm) await render(path, new URL(origin), true);
  }
  if (zone && token) {
    for (let i = 0; i < uniquePaths.length; i += 30) {
      const files = uniquePaths.slice(i, i + 30).map(path => new URL(path, site).href);
      const response = await fetch(`https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(zone)}/purge_cache`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ files }),
        signal: AbortSignal.timeout(30000),
      });
      if (!response.ok || !(await response.json()).success) throw new Error(`Cloudflare URL purge failed (HTTP ${response.status}).`);
    }
  }
  for (const path of warm) await render(path, site, false);
}
