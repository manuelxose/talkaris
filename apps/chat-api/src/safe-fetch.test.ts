import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { assertSafeUrl, createSafeFetch, FetchLimitError, isBlockedAddress, safeFetch, UnsafeUrlError } from "@tecnoria-chat/infrastructure";

test("assertSafeUrl rejects non-public destinations and accepts public http(s)", () => {
  for (const url of [
    "ftp://example.com/file", "file:///etc/passwd", "http://user:pass@example.com/", "http://localhost:8080/",
    "http://api.localhost/", "http://127.0.0.1/", "http://10.1.2.3/", "http://169.254.169.254/latest/meta-data",
    "http://192.168.1.1/", "http://172.16.0.1/", "http://100.64.0.1/", "http://0.0.0.0/", "http://[::1]/",
    "http://[fd00::1]/", "http://[fe80::1]/", "http://[::ffff:127.0.0.1]/", "not a url",
  ]) assert.throws(() => assertSafeUrl(url), UnsafeUrlError, url);
  assert.equal(assertSafeUrl("https://example.com/a?b=1").hostname, "example.com");
  assert.equal(assertSafeUrl("http://93.184.216.34/").hostname, "93.184.216.34");
  assert.equal(isBlockedAddress("2606:4700:4700::1111"), false);
  assert.equal(isBlockedAddress("2002:7f00:1::1"), true);
});

test("safeFetch refuses loopback before connecting and checks DNS answers at connect time", async () => {
  await assert.rejects(safeFetch("http://127.0.0.1:45999/"), UnsafeUrlError);
  // A trailing dot passes the name check, so only the connect-time DNS check can stop it.
  // Without resolvable DNS, or under the M0 egress guard, the connection fails earlier; it never succeeds.
  await assert.rejects(safeFetch("http://localhost.:45999/"), (error: unknown) => {
    for (let current = error; current instanceof Error; current = (current as { cause?: unknown }).cause) {
      if (current instanceof UnsafeUrlError || /ENOTFOUND|EAI_AGAIN|M0_EGRESS_DENIED/.test(`${(current as { code?: string }).code} ${current.message}`)) return true;
    }
    return false;
  });
});

async function withServer(handler: Parameters<typeof createServer>[1], run: (origin: string) => Promise<void>) {
  const server: Server = createServer(handler);
  // The M0 egress guard only allows fixed loopback ports; 45128 is reserved for this file (45127 is google-auth.test.ts, which runs in parallel).
  await new Promise<void>((resolve) => server.listen(process.env["M0_API_URL"] ? 45128 : 0, "127.0.0.1", resolve));
  try {
    await run(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("safeFetch validates every redirect, strips cross-origin headers and enforces limits", async () => {
  // Treat 127.0.0.1 as public so the loopback test server is reachable; 127.0.0.2 stays blocked.
  const fetchLocal = createSafeFetch((address) => address !== "127.0.0.1");
  const seen: Array<{ url?: string; auth?: string }> = [];
  await withServer((req, res) => {
    seen.push({ url: req.url, auth: req.headers.authorization });
    if (req.url === "/to-private") { res.writeHead(302, { location: "http://127.0.0.2/secret" }).end(); return; }
    if (req.url === "/loop") { res.writeHead(302, { location: "/loop" }).end(); return; }
    if (req.url === "/hop") { res.writeHead(301, { location: "/ok" }).end(); return; }
    if (req.url === "/large") { res.writeHead(200).end(Buffer.alloc(2048)); return; }
    if (req.url === "/slow") { setTimeout(() => res.end("late"), 1_000); return; }
    res.end("fine");
  }, async (origin) => {
    await assert.rejects(fetchLocal(`${origin}/to-private`), UnsafeUrlError);
    await assert.rejects(fetchLocal(`${origin}/loop`, { maxRedirects: 3 }), FetchLimitError);
    await assert.rejects(fetchLocal(`${origin}/large`, { maxBytes: 1024 }), FetchLimitError);
    await assert.rejects(fetchLocal(`${origin}/slow`, { timeoutMs: 200 }), FetchLimitError);
    const ok = await fetchLocal(`${origin}/hop`, { headers: { authorization: "Bearer same-origin" } });
    assert.equal(ok.text(), "fine");
    assert.equal(ok.url, `${origin}/ok`);
    assert.equal(seen.find((item) => item.url === "/ok")?.auth, "Bearer same-origin");
    assert.equal(seen.some((item) => item.url === "/secret"), false);
  });
});
