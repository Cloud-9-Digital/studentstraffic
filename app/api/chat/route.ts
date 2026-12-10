import { cookies, headers } from "next/headers";

import { getIpAddress } from "@/app/_actions/form-helpers";
import { shortlistUniversities } from "@/lib/chatbot/actions";
import { isChatbotConfigured } from "@/lib/chatbot/config";
import { isTrustedBrowserRequest } from "@/lib/chatbot/request-origin";
import {
  miraRequestSchema,
  runMiraTurn,
  type MiraRequest,
} from "@/lib/chatbot/respond";
import type { MiraUIMessage } from "@/lib/chatbot/ui-messages";
import { getChatViewer } from "@/lib/chatbot/viewer";
import { logPublicRouteRequest } from "@/lib/route-observability";
import { getTrackingSnapshot } from "@/lib/tracking";

/**
 * The website's chat endpoint.
 *
 * Built on the AI SDK's UI message stream so the dock receives typed parts —
 * text, tool calls with their state, and our own data parts — instead of a
 * bespoke protocol. The turn itself (tools, grounding, transcript, rate limits)
 * is lib/chatbot/respond.ts, shared with the mobile app's endpoint; this route
 * only decides who is asking — a same-origin browser, its session and its
 * visitor cookie.
 */

export const maxDuration = 60;

function errorResponse(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  logPublicRouteRequest({ route: "api/chat", request, sampleRate: 0.1 });

  // A crawler is turned away whether or not the assistant is configured, and
  // learns nothing about how it is configured.
  // A standalone server can expose its loopback listener in request.url.
  // Compare production browser requests with the configured public site URL.
  const siteUrl = process.env.NODE_ENV === "production"
    ? process.env.NEXT_PUBLIC_SITE_URL
    : request.url;
  if (!isTrustedBrowserRequest(request, siteUrl)) {
    return errorResponse("Request blocked.", 403);
  }

  if (!isChatbotConfigured()) {
    return errorResponse(
      "The assistant is not switched on yet. Please use the WhatsApp or call buttons and a counsellor will help.",
      503
    );
  }

  let body: MiraRequest;

  try {
    body = miraRequestSchema.parse(await request.json());
  } catch {
    return errorResponse("I could not read that message.", 400);
  }

  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const tracking = getTrackingSnapshot(cookieStore, {});

  // Resolved before the conversation row is written so the transcript can be
  // attributed to the account rather than only to a browser cookie.
  const viewer = await getChatViewer();

  const result = await runMiraTurn({
    messages: body.messages as MiraUIMessage[],
    conversationId: body.conversationId,
    page: body.page,
    viewer,
    visitorId: tracking.visitorId ?? null,
    ipAddress: getIpAddress(headerStore),
    referrer: headerStore.get("referer"),
    userAgent: headerStore.get("user-agent"),
    shortlist: shortlistUniversities,
  });

  return result.ok ? result.response : errorResponse(result.message, result.status);
}
