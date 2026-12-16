# Talkaris API specification

**Base URL:** `https://talkaris.com/api`

## Widget

### `GET /v1/widget/config/:siteKey`

Returns the live public widget contract for the project:

```json
{
  "projectKey": "tecnoria",
  "siteKey": "tecnoria-public-site-key",
  "botName": "Tecnoria",
  "welcomeMessage": "string",
  "starterQuestions": ["string"],
  "assistantProfile": {
    "positioningStatement": "string",
    "serviceCatalog": ["string"],
    "qualificationGoals": ["string"],
    "nextStepRules": ["string"],
    "servicePromptLibrary": ["string"]
  },
  "runtimePolicy": {
    "posture": "string",
    "scope": "string",
    "roadmapDepth": "string",
    "maxMobileSuggestions": 2,
    "maxDesktopSuggestions": 3,
    "commercialIntentThreshold": 1,
    "hideStartersAfterFirstUserMessage": true
  },
  "theme": {
    "presetKey": "indigo",
    "accentColor": "#6366f1",
    "surfaceColor": "#0f172a",
    "textColor": "#f8fafc",
    "launcherLabel": "string",
    "launcherShape": "pill",
    "buttonStyle": "glass"
  },
  "cta": {
    "primaryLabel": "string",
    "primaryUrl": "https://example.com",
    "secondaryLabel": "string",
    "secondaryUrl": "https://example.com",
    "salesKeywords": ["string"]
  },
  "promptPolicy": {
    "tone": "string",
    "outOfScopeMessage": "string"
  },
  "enableHandover": true
}
```

### `POST /v1/widget/sessions`

Request:

```json
{
  "siteKey": "string",
  "origin": "https://example.com",
  "detectedLanguage": "es"
}
```

Response:

```json
{
  "conversationId": "uuid",
  "botName": "string",
  "welcomeMessage": "string",
  "assistantProfile": {},
  "runtimePolicy": {}
}
```

Test sessions (M4.6). The portal Playground loads the same widget runtime with `?playground=1`, and the widget then sends `"test": true`. The API accepts it only with a portal session cookie of a member of the bot's workspace (or a superadmin): 401 without a session, 403 for anyone else. A test session skips the `allowedDomains` check, because the Playground runs on the platform's own origin. Its conversation is stored with `is_test = true`: it records no analytics events, and the overview, trends, satisfaction, lead counts and "installation verified" ignore it. The conversation list returns `isTest` and the portal labels it Test. Leads left in a test conversation are still stored and delivered, so lead delivery can be tested.

The former `POST /v1/portal/tenants/:tenantId/projects/:projectKey/test-chat` was retired in M4.6: it answered with a second engine that differed from the widget. There is a single answer path, `POST /v1/widget/messages`.

### `POST /v1/widget/messages`

Request:

```json
{
  "conversationId": "uuid",
  "message": "Que servicios ofreceis"
}
```

Response is sent as SSE with one `data:` payload:

```json
{
  "type": "answer",
  "payload": {
    "message": "string",
    "citations": [
      { "title": "string", "url": "https://example.com", "snippet": "string" }
    ],
    "cta": {
      "label": "Solicitar demo",
      "url": "https://example.com"
    },
    "confidence": 0.87,
    "usedFallback": false,
    "suggestions": {
      "slot": "services",
      "items": [
        { "label": "Desarrollo software a medida", "prompt": "string", "kind": "service" }
      ]
    }
  }
}
```

### `POST /v1/widget/leads`
### `POST /v1/widget/events`
### `POST /v1/widget/conversations/:conversationId/handover`

Asynchronous contact request, not live chat (M4.4). It queues a pending handover; the widget then asks the visitor for their email through `POST /v1/widget/leads`. Operators claim and close it from `GET/PUT /v1/portal/tenants/:tenantId/handovers…` (the queue item carries `contactEmail` from the conversation's latest lead) and reply outside the widget. There is no operator-to-visitor message channel.

### `POST /v1/widget/conversations/:conversationId/rating`

## Portal

### `GET /v1/portal/tenants/:tenantId/projects/:projectKey/snippet`

```json
{
  "siteKey": "string",
  "apiBase": "https://talkaris.com/api",
  "widgetBaseUrl": "https://talkaris.com/widget/",
  "snippet": "<script>...</script>"
}
```

### `POST /v1/portal/tenants/:tenantId/projects/:projectKey/website-integration`

Request:

```json
{
  "baseUrl": "https://example.com"
}
```

Response:

```json
{
  "detectedMode": "sitemap",
  "sourceKey": "website-public",
  "entryUrl": "https://example.com/sitemap.xml",
  "allowedDomains": ["example.com"],
  "ingestionJobId": "uuid",
  "snippet": "<script>...</script>"
}
```

Behaviour:

- normalizes the website URL
- detects sitemap declarations from `robots.txt`
- falls back to `/sitemap.xml`, then `/sitemap_index.xml`
- otherwise provisions a canonical `html` source
- updates project `allowedDomains`
- queues ingestion automatically

### `GET /v1/portal/tenants/:tenantId/analytics/summary?projectKey=...`

```json
{
  "projectKey": "string",
  "events": [{ "eventType": "message_sent", "total": 42 }],
  "unanswered": [{ "message": "string", "total": 3 }],
  "leads": [{ "deliveryStatus": "delivered", "total": 5 }]
}
```

### `GET /v1/portal/tenants/:tenantId/analytics/satisfaction?projectKey=...`

```json
{
  "avg": 4.2,
  "total": 17,
  "distribution": { "1": 0, "2": 1, "3": 2, "4": 5, "5": 9 },
  "recentComments": [{ "score": 5, "comment": "string", "date": "2026-03-20T09:00:00.000Z" }]
}
```

### `GET /v1/portal/tenants/:tenantId/analytics/rag-quality?projectKey=...&period=7d|30d|90d`

```json
{
  "period": "30d",
  "totalMessages": 120,
  "fallbackRate": 8.3,
  "avgConfidence": 0.81,
  "lowConfidenceCount": 4,
  "coverageScore": 92,
  "topGaps": [
    { "question": "string", "count": 3 }
  ]
}
```

### `GET /v1/portal/tenants/:tenantId/analytics/trends?projectKey=...&period=7d|30d|90d`

```json
{
  "period": "30d",
  "totalConversations": 100,
  "answeredConversations": 91,
  "answeredRate": 91,
  "handoverRate": 7,
  "avgMessagesPerConversation": 4.8,
  "avgConversationDurationMinutes": 6.1,
  "dailySeries": [
    { "date": "2026-03-01", "messages": 10, "answers": 7, "handovers": 1 }
  ]
}
```

Definitions (M4.8): a conversation counts only once the visitor has sent a message, and test (Playground) conversations are excluded. "Answered" means at least one answer without fallback and no contact request; it is not visitor-confirmed resolution. Duration runs from first to last message and is unknown (left out of the average) for single-message conversations. Rates and averages are `null` when there are no conversations in the period; `fallbackRate` in rag-quality is `null` when there are no messages.

### Members (M5.3)

- `GET /v1/portal/tenants/:tenantId/members` (any member): `[{ userId, email, displayName, role, status, joinedAt }]`.
- `PUT .../members/:userId` (admin) `{ role: admin|editor|viewer }`, `DELETE .../members/:userId` (admin, `204`). Unknown role `400 INVALID_INPUT`; not a member `404`. Demoting or removing the last active admin gives `409 LAST_ADMIN` (also for a superadmin); disabled admins do not count, and concurrent demotions cannot leave the workspace without one.

Emails identify one account whatever their letter case (M5.2): sign-in, Google sign-in, invitations and admin user creation all match case-insensitively, and Google sign-in only reaches existing active accounts, so it never creates a second user.

### Invitations (M5.1)

- `GET /v1/portal/tenants/:tenantId/invitations` (any member): open invitations `[{ id, email, role, expiresAt, createdAt }]`; expired ones are listed until resent or revoked.
- `POST /v1/portal/tenants/:tenantId/invitations` (admin) `{ email, role }`: email is trimmed and lowercased; one open invitation per email, so inviting again replaces the token and renews the 7-day expiry. `409 ALREADY_MEMBER` if the email already belongs to the workspace. Returns `{ invitation, delivered }`; `delivered: false` means the invitation is saved but the email was not sent.
- `POST /v1/portal/tenants/:tenantId/invitations/:id/resend` (admin): new token and expiry, the old link stops working. Same response.
- `DELETE /v1/portal/tenants/:tenantId/invitations/:id` (admin): revokes, `204`.

The email links to `/accept-invitation?token=...` on the portal. Public endpoints, rate limited per IP:

- `POST /v1/invitations/lookup` `{ token }` → `{ tenantName, email, role, hasAccount, signedInAs }`.
- `POST /v1/invitations/accept` `{ token, password? }`. With a session, its email must be the invited one (`403 EMAIL_MISMATCH`). Without a session, an existing active account must sign in first (`401 LOGIN_REQUIRED`), a disabled one is refused (`403 USER_DISABLED`), and a new account needs `password` (8+ chars, `400 PASSWORD_REQUIRED`); the account is created active and signed in. Returns `{ user, tenantId }`. An existing membership keeps its role.

Expired, revoked, already used or unknown tokens give `400 INVALID_INVITATION` with `state` = `expired` | `revoked` | `used` | `unknown`. A token gives access once, even under concurrent use.

### API keys (M5.4–M5.5)

Management (portal session): `GET /v1/portal/tenants/:tenantId/api-keys` (any member) lists `{ id, name, prefix, scopes, lastUsedAt, expiresAt, createdAt }`, never the secret. `POST` (admin) `{ name, scopes, expiresAt? }` needs at least one scope from the list below and a future `expiresAt`, else `400 INVALID_INPUT`; it returns `201` with `key` (`tlk_...`), the only time the secret is shown. `DELETE .../api-keys/:keyId` (admin) revokes at once, `204`.

Use: send `Authorization: Bearer tlk_...`. A key works only on its own workspace and only on these read endpoints:

| Scope | Endpoints (`/v1/portal/tenants/:tenantId/...`) |
|---|---|
| `conversations:read` | `GET conversations`, `GET conversations/:conversationId/messages`, `GET export/conversations` |
| `leads:read` | `GET leads`, `GET export/leads` |
| `analytics:read` | `GET analytics/summary`, `analytics/satisfaction`, `analytics/rag-quality`, `analytics/trends`, `GET export/analytics` |

Responses are the same as for a signed-in member. Errors: unknown, revoked or expired key, or a non-Bearer `Authorization` header → `401 INVALID_API_KEY`; key of another workspace → `403 FORBIDDEN`; scope missing → `403 INSUFFICIENT_SCOPE`. When an `Authorization` header is present the session cookie is ignored, so a bad key is never rescued by a session. Any other endpoint ignores the header and still needs a session (`401 UNAUTHENTICATED`). Knowledge operations are not exposed through keys yet. Each key may make 120 requests a minute (`429 RATE_LIMITED` with `Retry-After`). Runnable examples, errors and limits: [talkaris-api-examples.md](talkaris-api-examples.md).

### Ingestion schedules (M6.1)

`GET /v1/portal/tenants/:tenantId/ingestion-schedules` (any member) lists `{ id, name, sourceIds, cronExpr, timezone, active, lastRunAt, nextRunAt, createdAt }`. `POST` (editor or admin) takes `{ name, sourceIds, cronExpr, timezone?, active? }`; `timezone` defaults to `UTC`. `PUT .../ingestion-schedules/:scheduleId` takes any of those fields and answers `404 NOT_FOUND` for an id outside the workspace. `DELETE` answers `204`.

- `cronExpr` is a standard five-field cron (minute hour day-of-month month day-of-week). Seconds fields, nicknames such as `@daily`, out-of-range values and expressions that never fire are refused with `400 INVALID_CRON`.
- `timezone` must be an IANA name such as `Europe/Madrid`, else `400 INVALID_TIMEZONE`.
- `sourceIds` must be 1–50 sources of this workspace. Duplicates are removed. A missing or foreign id gives `400 INVALID_SOURCES`.
- The server computes `nextRunAt` from the cron in the schedule's timezone. A paused schedule has `nextRunAt: null`. Pausing is always accepted. Any other change to an active schedule, or to its cron, timezone or sources, must pass the same checks.
- Resuming a schedule, or changing its cron, timezone or sources, plans `nextRunAt` from now without catching up. Other edits, such as a rename, keep the planned run.
- Execution (M6.2): the ingest worker checks every 15 s for active schedules whose `nextRunAt` has passed. It claims them with row locks, so concurrent workers handle a due time once.
  - For each one it queues an ingestion job (`requestedBy: "schedule:<id>"`) for every source that still belongs to the workspace and has no job already queued or running.
  - It then sets `lastRunAt` and plans `nextRunAt` from the current time. A schedule that was due while the worker was stopped therefore runs once on restart, not once per missed time.
  - An active schedule saved before M6.1 without `nextRunAt` is planned but not run. One whose cron or timezone is invalid is paused.

## Canonical embed contract

```html
<script>
  window.TalkarisWidgetConfig = {
    siteKey: "YOUR_SITE_KEY",
    apiBase: "https://talkaris.com/api",
    widgetBaseUrl: "https://talkaris.com/widget/"
  };
</script>
<script async src="https://talkaris.com/widget/embed.js"></script>
```

Only `window.TalkarisWidgetConfig` is supported.
