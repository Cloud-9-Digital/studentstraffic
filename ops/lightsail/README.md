# Students Traffic Lightsail releases

GitHub Actions runs on the standard `ubuntu-24.04` runner. It generates Next route types, checks TypeScript and tests, and rejects new errors above the checked-in ESLint baseline. It builds and packages one standalone Linux release; the deploy step streams it directly over SSH and does not store a workflow artifact. PRs never deploy. The private rehearsal environment is allowed on the integration branch only. The production environment is allowed on `main` only.

The archive must carry the checked-out commit SHA and its transfer digest is validated before extraction. Separate GitHub environment keys can deploy or request the fixed public catalogue export for their own scope. They cannot open a shell, forward ports, or use the operator SSH key. The build creates a temporary PostgreSQL database on the runner and loads a read-only export of explicitly listed published content fields for deploy jobs. Private data and credentials stay on Lightsail; the export is not stored as a GitHub artifact.

The rollout creates a versioned release, boots it on the inactive loopback port, and checks the homepage, web and mobile finder, real 404s, and sitemap coverage before changing Nginx. A second health check confirms that Nginx is sending requests to that exact port; production additionally checks public HTTPS pages and the mobile catalogue. A deployment failure after switching restores the old Nginx upstream before stopping the failed candidate. Previously served static chunks are retained for browsers already using an older release. The existing production service is kept on the server as the initial fallback.

Runbook: use the repository's Actions screen to read check/build logs. Keep `LIGHTSAIL_PRODUCTION_ENABLED` disabled until the rehearsal succeeds. If disabling deployment temporarily, set it to `0` so subsequent builds still run without switching production. The GitHub environment secret names and expected host-key variables are defined in the workflow. Never pass production application or database secrets to the build.

## Origin traffic and monitoring

- Google Cloud Monitoring uses the uncached `/api/health` route for process liveness. The scheduled homepage browser check loads the public site in Chromium and verifies that the heading survives hydration.
- The Cloudflare country pilot covers only anonymous, query-free HTML for `/countries/china` and `/countries/russia`. The edge uses the five-minute origin TTL and excludes non-200 responses, Next.js navigation, and markdown requests.
- Catalogue publication already sends exact country paths for revalidation. Set `CATALOG_CLOUDFLARE_ZONE_ID` and a zone-scoped `CATALOG_CLOUDFLARE_PURGE_TOKEN` in the publishing environment to purge those URLs immediately. Without them, the pilot uses its five-minute edge TTL.
- The retirement script removes request-generated cache for the stopped release after switching traffic. Keep the release itself and its packaged prerenders for rollback.
