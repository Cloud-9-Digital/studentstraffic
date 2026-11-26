import assert from "node:assert/strict";
import test from "node:test";
import { catalogDetailPaths } from "../lib/catalog-refresh-paths";

test("refresh includes dependent detail sections without expanding shared tags", () => {
  const paths = catalogDetailPaths(["university:test-school", "program:test-degree", "finder", "university:../admin"], ["test-degree"]);
  assert.equal(paths.length, 10);
  assert.ok(paths.includes("/university/test-school"));
  assert.ok(paths.includes("/university/test-school-hostel"));
  assert.ok(paths.includes("/test-degree-fees"));
});

test("withdrawals render at the origin, purge only the affected URLs, then verify public 404s", async (t) => {
  const { refreshPublishedPages } = await import("../scripts/lib/refresh-published-pages");
  const names = ["CATALOG_WARM_ORIGIN", "CATALOG_CLOUDFLARE_ZONE_ID", "CATALOG_CLOUDFLARE_PURGE_TOKEN"];
  const previous = names.map(name => process.env[name]);
  t.after(() => names.forEach((name, i) => {
    if (previous[i] === undefined) delete process.env[name];
    else process.env[name] = previous[i];
  }));
  process.env.CATALOG_WARM_ORIGIN = "http://127.0.0.1:3917";
  process.env.CATALOG_CLOUDFLARE_ZONE_ID = "test-zone";
  process.env.CATALOG_CLOUDFLARE_PURGE_TOKEN = "test-token";
  const site = new URL("https://www.example.com");
  const paths = ["/university/example", "/university/example-faq"];
  const requests: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: URL | string, init: RequestInit) => {
    requests.push(String(url));
    if (init.method === "POST") {
      assert.deepEqual(JSON.parse(String(init.body)), { files: paths.map(path => new URL(path, site).href) });
      return Response.json({success: true});
    }
    return new Response("Withdrawn", {status: 404, headers: {"content-type": "text/html"}});
  });
  await refreshPublishedPages(paths, [paths[0]], true, site);
  assert.deepEqual(requests, [
    "http://127.0.0.1:3917/university/example",
    "https://api.cloudflare.com/client/v4/zones/test-zone/purge_cache",
    "https://www.example.com/university/example",
  ]);
});
