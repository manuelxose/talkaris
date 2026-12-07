// M1.5: one outbound policy for every fetch of a tenant-supplied URL (analysis, provisioning,
// crawl, ingestion). The address check runs at connect time, so DNS rebinding cannot bypass it.
import { lookup } from "node:dns/promises";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { Agent, fetch as undiciFetch } from "undici";

export class UnsafeUrlError extends Error {
  readonly code = "UNSAFE_URL";
}
export class FetchLimitError extends Error {
  readonly code = "FETCH_LIMIT";
}

const blocked = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) blocked.addSubnet(network, prefix, "ipv4");
for (const [network, prefix] of [
  ["::", 128], ["::1", 128], ["64:ff9b::", 96], ["100::", 64], ["2001::", 23],
  ["2001:db8::", 32], ["2002::", 16], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8],
] as const) blocked.addSubnet(network, prefix, "ipv6"); // ::ffff:a.b.c.d is matched against the IPv4 rules by BlockList

export function isBlockedAddress(address: string): boolean {
  const family = isIP(address);
  return family === 0 || blocked.check(address, family === 6 ? "ipv6" : "ipv4");
}

/** Synchronous checks usable at input validation time; DNS is enforced when connecting. */
export function assertSafeUrl(input: string | URL, isBlocked: (address: string) => boolean = isBlockedAddress): URL {
  let url: URL;
  try { url = new URL(input); } catch { throw new UnsafeUrlError("Invalid URL"); }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new UnsafeUrlError("Only http(s) URLs are allowed");
  if (url.username || url.password) throw new UnsafeUrlError("URLs with credentials are not allowed");
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".localhost")) throw new UnsafeUrlError("Local destinations are not allowed");
  if (isIP(host) && isBlocked(host)) throw new UnsafeUrlError("Private or reserved addresses are not allowed");
  return url;
}

export function isSafeUrl(input: string): boolean {
  try { assertSafeUrl(input); return true; } catch { return false; }
}

const guardedLookup = (isBlocked: (address: string) => boolean) => ((hostname: string, options: { all?: boolean }, callback: (...args: unknown[]) => void) => {
  lookup(hostname, { all: true, verbatim: true }).then((addresses) => {
    if (!addresses.length || addresses.some((entry) => isBlocked(entry.address))) {
      callback(new UnsafeUrlError(`${hostname} resolves to a private or reserved address`));
    } else if (options.all) {
      callback(null, addresses);
    } else {
      callback(null, addresses[0].address, addresses[0].family);
    }
  }, (error) => callback(error));
}) as unknown as LookupFunction;

export type SafeFetchOptions = {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
};

export type SafeResponse = {
  status: number;
  ok: boolean;
  url: string;
  headers: Headers;
  body: Buffer;
  text(): string;
};

function policyError(error: unknown): Error | null {
  for (let current = error; current instanceof Error; current = (current as { cause?: unknown }).cause) {
    if (current instanceof UnsafeUrlError || current instanceof FetchLimitError) return current;
  }
  return null;
}

async function readLimited(body: ReadableStream<Uint8Array> | null, maxBytes: number): Promise<Buffer> {
  if (!body) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let total = 0;
  for await (const chunk of body as unknown as AsyncIterable<Uint8Array>) {
    total += chunk.byteLength;
    if (total > maxBytes) {
      await body.cancel().catch(() => undefined);
      throw new FetchLimitError(`Response exceeds ${maxBytes} bytes`);
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/** The address check is injectable only so tests can exercise redirects and limits on loopback. */
export function createSafeFetch(isBlocked: (address: string) => boolean = isBlockedAddress) {
  const agent = new Agent({ connect: { lookup: guardedLookup(isBlocked) } });
  return (input: string, options: SafeFetchOptions = {}) => fetchWithPolicy(input, options, agent, isBlocked);
}

export const safeFetch = createSafeFetch();

async function fetchWithPolicy(input: string, options: SafeFetchOptions, agent: Agent, isBlocked: (address: string) => boolean): Promise<SafeResponse> {
  const { timeoutMs = 10_000, maxBytes = 5 * 1024 * 1024, maxRedirects = 5 } = options;
  const signal = AbortSignal.timeout(timeoutMs);
  let url = assertSafeUrl(input, isBlocked);
  let method = options.method ?? "GET";
  let body = options.body;
  let headers = options.headers ?? {};
  try {
    for (let hop = 0; ; hop += 1) {
      const response = await undiciFetch(url, { method, headers, body, redirect: "manual", signal, dispatcher: agent });
      const location = response.headers.get("location");
      if (response.status >= 300 && response.status < 400 && location) {
        await response.body?.cancel().catch(() => undefined);
        if (hop >= maxRedirects) throw new FetchLimitError(`More than ${maxRedirects} redirects`);
        const next = assertSafeUrl(new URL(location, url), isBlocked);
        // Never forward credentials or custom headers to another origin.
        if (next.origin !== url.origin) headers = Object.fromEntries(Object.entries(headers).filter(([key]) => /^(user-agent|accept)$/i.test(key)));
        if (response.status === 303 || (method === "POST" && response.status !== 307 && response.status !== 308)) { method = "GET"; body = undefined; }
        url = next;
        continue;
      }
      const declared = Number(response.headers.get("content-length"));
      if (declared > maxBytes) {
        await response.body?.cancel().catch(() => undefined);
        throw new FetchLimitError(`Response exceeds ${maxBytes} bytes`);
      }
      const data = await readLimited(response.body as ReadableStream<Uint8Array> | null, maxBytes);
      return { status: response.status, ok: response.ok, url: url.toString(), headers: response.headers as unknown as Headers, body: data, text: () => data.toString("utf8") };
    }
  } catch (error) {
    if (signal.aborted) throw new FetchLimitError(`Fetch timed out after ${timeoutMs} ms`);
    throw policyError(error) ?? error;
  }
}
