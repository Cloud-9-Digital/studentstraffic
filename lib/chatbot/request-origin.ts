const BOT_USER_AGENT_PATTERN =
  /bot|crawl|crawler|spider|slurp|preview|facebookexternalhit|telegram|discord|linkedinbot|google-extended|headless/i;

export function isTrustedBrowserRequest(request: Request, siteUrl: string | undefined) {
  const userAgent = request.headers.get("user-agent") ?? "";
  const origin = request.headers.get("origin");

  if (!userAgent || BOT_USER_AGENT_PATTERN.test(userAgent) || !origin || !siteUrl) {
    return false;
  }

  try {
    return origin === new URL(siteUrl).origin;
  } catch {
    return false;
  }
}
