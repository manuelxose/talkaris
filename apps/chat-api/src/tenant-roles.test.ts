import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

// M1.2 deny-by-default: every tenant route declares exactly one role guard, writes never use the
// read guard, and team/credential management is admin-only (superadmin passes all guards).
const GUARDS = new Set(["requireTenantRead", "requireTenantWrite", "requireTenantAdmin"]);
const ADMIN_ONLY = [
  "PUT /members/:userId", "DELETE /members/:userId", "POST /invitations",
  "POST /api-keys", "DELETE /api-keys/:keyId",
  "POST /webhooks", "PUT /webhooks/:webhookId", "DELETE /webhooks/:webhookId", "POST /webhooks/:webhookId/test",
  "PUT /notification-prefs",
];

// M5.4: API keys open exactly the read endpoints documented in docs/talkaris-api-spec.md.
const API_KEY_GUARD = /^tenantReadOrApiKey\("(conversations|leads|analytics):read"\)$/;

function tenantRoutes(): Map<string, string> {
  const routes = new Map<string, string>();
  for (const file of ["runtime-base.ts", "main.ts"]) {
    const source = fs.readFileSync(new URL(`./${file}`, import.meta.url), "utf8");
    const pattern = /app\.(get|post|put|patch|delete)\(\s*"\/v1\/portal\/tenants\/:tenantId([^"]*)",\s*([^,\s]+)/g;
    for (const [, method, path, guard] of source.matchAll(pattern)) {
      routes.set(`${method.toUpperCase()} ${path || "/"} (${file})`, guard);
    }
  }
  return routes;
}

test("every tenant route declares a role guard and writes are never read-only", () => {
  const routes = tenantRoutes();
  assert.ok(routes.size > 50, `expected the full tenant API, found ${routes.size} routes`);
  for (const [route, guard] of routes) {
    if (API_KEY_GUARD.test(guard)) {
      assert.ok(route.startsWith("GET "), `${route} accepts API keys on a write`);
      continue;
    }
    assert.ok(GUARDS.has(guard), `${route} has no tenant role guard (${guard})`);
    if (!route.startsWith("GET ")) assert.notEqual(guard, "requireTenantRead", `${route} writes with the read guard`);
  }
});

test("API keys open only the documented read endpoints", () => {
  const keyRoutes = [...tenantRoutes()].filter(([, guard]) => API_KEY_GUARD.test(guard))
    .map(([route, guard]) => `${route.replace(/ \(.*\)$/, "")} ${guard.slice(20, -2)}`);
  assert.deepEqual([...new Set(keyRoutes)].sort(), [
    "GET /analytics/rag-quality analytics:read", "GET /analytics/satisfaction analytics:read",
    "GET /analytics/summary analytics:read", "GET /analytics/trends analytics:read",
    "GET /conversations conversations:read", "GET /conversations/:conversationId/messages conversations:read",
    "GET /export/analytics analytics:read", "GET /export/conversations conversations:read",
    "GET /export/leads leads:read", "GET /leads leads:read",
  ]);
});

test("team and credential management is admin-only", () => {
  const routes = tenantRoutes();
  for (const route of ADMIN_ONLY) {
    const guard = [...routes].find(([key]) => key.startsWith(`${route} (`))?.[1];
    assert.equal(guard, "requireTenantAdmin", `${route} must require the tenant admin role`);
  }
});

test("role checks are not reimplemented inline", () => {
  for (const file of ["runtime-base.ts", "main.ts"]) {
    const source = fs.readFileSync(new URL(`./${file}`, import.meta.url), "utf8");
    assert.doesNotMatch(source, /tenantMembership\?\.role\s*(?:===|!==)/, `${file} checks a membership role inline`);
    assert.doesNotMatch(source, /function requireTenant(?:Read|Write|Admin)\(/, `${file} defines its own tenant guard`);
  }
});
