import { test } from "node:test";
import assert from "node:assert/strict";
import { parseInvite } from "../src/online/invite.ts";
const origin = "https://example.com";
test("joining accepts a code or a same-deployment invitation", () => {
  assert.equal(parseInvite(" abC234 ", origin), "ABC234");
  assert.equal(
    parseInvite("https://example.com/party/abc234", origin),
    "ABC234",
  );
  assert.equal(parseInvite("/party/ABC234/", origin), "ABC234");
});
test("joining rejects lookalike domains, credentials, invalid codes and arbitrary routes", () => {
  for (const value of [
    "",
    "ABC23",
    "ABC2345",
    "ABCIO1",
    "https://example.com.evil.test/party/ABC234",
    "https://evil.test/party/ABC234",
    "https://user:pass@example.com/party/ABC234",
    "javascript:alert(1)",
    "https://example.com/play/ABC234",
  ])
    assert.equal(parseInvite(value, origin), null, value);
});
