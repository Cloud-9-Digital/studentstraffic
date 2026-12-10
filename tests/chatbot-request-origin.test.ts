import assert from "node:assert/strict";
import test from "node:test";

import { isTrustedBrowserRequest } from "../lib/chatbot/request-origin";

const siteUrl = "https://www.studentstraffic.com";
const listenerUrl = "https://localhost:3941/api/chat";

function request(headers: Record<string, string> = {}) {
  return new Request(listenerUrl, {
    method: "POST",
    headers: { "user-agent": "Mozilla/5.0", ...headers },
  });
}

test("Mira accepts the configured public origin behind the standalone listener", () => {
  assert.equal(isTrustedBrowserRequest(request({ origin: siteUrl }), siteUrl), true);
});

test("Mira rejects unknown origins and ignores forwarded host overrides", () => {
  for (const origin of ["https://localhost:3941", "https://other.example", "null", siteUrl + "/path"]) {
    assert.equal(isTrustedBrowserRequest(request({
      origin,
      "x-forwarded-host": "other.example",
      "x-forwarded-proto": "https",
    }), siteUrl), false);
  }
});

test("Mira requires a configured origin and a browser user agent", () => {
  assert.equal(isTrustedBrowserRequest(request(), siteUrl), false);
  assert.equal(isTrustedBrowserRequest(request({ origin: siteUrl }), undefined), false);
  assert.equal(isTrustedBrowserRequest(request({ origin: siteUrl, "user-agent": "ExampleBot" }), siteUrl), false);
});

test("Mira supports the local browser origin during development", () => {
  const localRequest = new Request("http://localhost:3001/api/chat", {
    method: "POST",
    headers: { "user-agent": "Mozilla/5.0", origin: "http://localhost:3001" },
  });
  assert.equal(isTrustedBrowserRequest(localRequest, localRequest.url), true);
});
