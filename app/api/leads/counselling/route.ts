import { env } from "@/lib/env";
import { saveCounsellingLead } from "@/lib/save-counselling-lead";

const headers = { "Cache-Control": "private, no-store" };
const maxBytes = 64 * 1024;

export async function POST(request: Request) {
  const error = (message: string, status: number) =>
    Response.json({ error: message }, { status, headers });

  // The previously used Server Action checked Origin before dispatch.
  const origin = request.headers.get("origin");
  if (origin !== new URL(env.siteUrl).origin && origin !== new URL(request.url).origin) {
    return error("Please submit the form from this website.", 403);
  }
  if (request.headers.get("content-type")?.split(";")[0] !== "application/x-www-form-urlencoded") {
    return error("Unsupported form encoding.", 415);
  }

  const reader = request.body?.getReader();
  if (!reader) return error("Please complete the form.", 400);
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > maxBytes) {
      await reader.cancel();
      return error("The form is too large.", 413);
    }
    text += decoder.decode(value, { stream: true });
  }
  const form = new FormData();
  for (const [key, value] of new URLSearchParams(text + decoder.decode())) {
    form.append(key, value);
  }
  const result = await saveCounsellingLead(form);
  return Response.json(result, { status: result.error ? 400 : 200, headers });
}
