import assert from "node:assert/strict";
import test from "node:test";
import { redactSecrets, redactSourceRow } from "./connector-redaction.js";

test("connector secrets are shown as configured, never as values", () => {
  const config = {
    token: "secret-notion-token",
    headers: { Authorization: "Bearer abc", "X-Custom": "also-secret", Accept: "application/json" },
    method: "POST",
    contentPath: "data.items",
    body: { query: "public", apiKey: "k-123", nested: [{ password: "p" }] },
    oauth: { clientSecret: "cs", refresh_token: "rt" },
    emptyToken: "",
  };
  const redacted = redactSecrets(config);
  assert.deepEqual(redacted, {
    token: { configured: true },
    headers: { Authorization: { configured: true }, "X-Custom": { configured: true }, Accept: { configured: true } },
    method: "POST",
    contentPath: "data.items",
    body: { query: "public", apiKey: { configured: true }, nested: [{ password: { configured: true } }] },
    oauth: { clientSecret: { configured: true }, refresh_token: { configured: true } },
    emptyToken: "",
  });
  for (const secret of ["secret-notion-token", "abc", "also-secret", "k-123", '"p"', '"cs"', '"rt"']) {
    assert.ok(!JSON.stringify(redacted).includes(secret), secret);
  }
  assert.deepEqual(config.token, "secret-notion-token", "input is not mutated");
});

test("source rows keep non-secret fields and upload metadata", () => {
  const row = { id: "s1", entry_url: "https://example.com", source_config: { upload: { filename: "a.pdf", size: 3 } } };
  assert.deepEqual(redactSourceRow(row), row);
  assert.deepEqual(redactSourceRow({ id: "s2", source_config: null }).source_config, {});
  assert.equal(redactSourceRow(undefined), undefined);
});
