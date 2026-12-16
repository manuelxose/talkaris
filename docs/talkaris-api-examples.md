# Talkaris API: runnable examples

One call per capability that an API key opens, plus the errors and limits you can hit. The contract is in [talkaris-api-spec.md](talkaris-api-spec.md#api-keys-m54m55). M0 runs every `curl` on this page against a seeded workspace (control `M5.6-api-examples`), so the paths, statuses and error codes stay true.

## Setup

Create a key in the portal under **Settings → API Keys**. Pick only the scopes you need; the secret is shown once. The page also shows your workspace ID and a ready-to-run call.

```sh
export TALKARIS_API="https://talkaris.com/api"
export TALKARIS_KEY="tlk_..."             # the secret shown when the key was created
export TALKARIS_WORKSPACE="..."           # workspace ID, shown on the API Keys page
export TALKARIS_BOT="..."                 # a bot's key (Bots page), for per-bot filters
```

Every call sends `Authorization: Bearer $TALKARIS_KEY`. Responses are JSON (exports are CSV) and timestamps are ISO 8601 in UTC.

## conversations:read

List the latest conversations, newest first. `limit` is clamped to 1–100 (default 100), `offset` pages, `projectKey` filters one bot, and the `X-Total-Count` header gives the total.

```sh
curl -s -H "Authorization: Bearer $TALKARIS_KEY" "$TALKARIS_API/v1/portal/tenants/$TALKARIS_WORKSPACE/conversations?limit=20&projectKey=$TALKARIS_BOT"
# → 200 [{ "id", "projectKey", "createdAt", "messageCount", "lastMessageAt", "lastMessagePreview", "channelKind", ... }]
```

Read one conversation's messages in order (`CONVERSATION_ID` is an `id` from the list):

```sh
curl -s -H "Authorization: Bearer $TALKARIS_KEY" "$TALKARIS_API/v1/portal/tenants/$TALKARIS_WORKSPACE/conversations/$CONVERSATION_ID/messages"
# → 200 [{ "id", "role": "user|assistant", "body", "citations", "confidence", "createdAt" }]
```

Export conversations as CSV. `from` and `to` are dates or timestamps, `projectKey` is optional:

```sh
curl -s -H "Authorization: Bearer $TALKARIS_KEY" -o conversations.csv "$TALKARIS_API/v1/portal/tenants/$TALKARIS_WORKSPACE/export/conversations?from=2026-12-01&to=2026-12-31"
# → 200 text/csv: id,project_key,created_at,origin,detected_language,message_count,last_message_at
```

## leads:read

List leads, newest first. `limit` is 1–200 (default 50), `offset` pages, `projectKey` filters one bot. `X-Total-Count` gives the total.

```sh
curl -s -H "Authorization: Bearer $TALKARIS_KEY" "$TALKARIS_API/v1/portal/tenants/$TALKARIS_WORKSPACE/leads?limit=50&offset=0"
# → 200 [{ "id", "projectKey", "conversationId", "payload": { "name", "email", "phone", "company", "need" }, "deliveryStatus", "createdAt" }]
```

Export leads as CSV:

```sh
curl -s -H "Authorization: Bearer $TALKARIS_KEY" -o leads.csv "$TALKARIS_API/v1/portal/tenants/$TALKARIS_WORKSPACE/export/leads?projectKey=$TALKARIS_BOT"
# → 200 text/csv: id,project_key,created_at,name,email,phone,company,need,delivery_status,conversation_id
```

## analytics:read

Event, unanswered-question and lead totals for one bot (`projectKey` is required here):

```sh
curl -s -H "Authorization: Bearer $TALKARIS_KEY" "$TALKARIS_API/v1/portal/tenants/$TALKARIS_WORKSPACE/analytics/summary?projectKey=$TALKARIS_BOT"
# → 200 { "projectKey", "events": [{ "eventType", "total" }], "unanswered": [{ "message", "total" }], "leads": [{ "deliveryStatus", "total" }] }
```

Conversation trends and answer quality over `period` = `7d`, `30d` (default) or `90d`; `projectKey` is optional. Rates are `null` when there is nothing to measure.

```sh
curl -s -H "Authorization: Bearer $TALKARIS_KEY" "$TALKARIS_API/v1/portal/tenants/$TALKARIS_WORKSPACE/analytics/trends?period=7d"
# → 200 { "period", "totalConversations", "answeredConversations", "answeredRate", "handoverRate", "avgMessagesPerConversation", "avgConversationDurationMinutes", "dailySeries": [...] }
curl -s -H "Authorization: Bearer $TALKARIS_KEY" "$TALKARIS_API/v1/portal/tenants/$TALKARIS_WORKSPACE/analytics/rag-quality?period=30d"
# → 200 { "period", "totalMessages", "fallbackRate", "avgConfidence", "lowConfidenceCount", "coverageScore", "topGaps": [...] }
```

Visitor ratings (1–5) and recent comments:

```sh
curl -s -H "Authorization: Bearer $TALKARIS_KEY" "$TALKARIS_API/v1/portal/tenants/$TALKARIS_WORKSPACE/analytics/satisfaction"
# → 200 { "avg", "total", "distribution": { "1": 0, ..., "5": 0 }, "recentComments": [...] }
```

Export raw analytics events as CSV (the newest 50,000 rows):

```sh
curl -s -H "Authorization: Bearer $TALKARIS_KEY" -o analytics.csv "$TALKARIS_API/v1/portal/tenants/$TALKARIS_WORKSPACE/export/analytics?from=2026-12-01"
# → 200 text/csv: id,project_key,created_at,event_type,conversation_id,payload
```

## Errors

Errors are JSON with a `code` (and usually a `message`). An unknown `projectKey` gives `404 NOT_FOUND`. Nothing is retried for you, and a failed key is never replaced by a browser session.

```sh
curl -s -H "Authorization: Bearer tlk_not_a_real_key" "$TALKARIS_API/v1/portal/tenants/$TALKARIS_WORKSPACE/leads"
# → 401 INVALID_API_KEY (unknown, revoked or expired key, or an Authorization header that is not "Bearer <key>")
curl -s -H "Authorization: Bearer $TALKARIS_KEY" "$TALKARIS_API/v1/portal/tenants/$OTHER_WORKSPACE/leads"
# → 403 FORBIDDEN (the key belongs to another workspace)
curl -s -H "Authorization: Bearer $CONVERSATIONS_ONLY_KEY" "$TALKARIS_API/v1/portal/tenants/$TALKARIS_WORKSPACE/leads"
# → 403 INSUFFICIENT_SCOPE (the key lacks leads:read)
curl -s -H "Authorization: Bearer $TALKARIS_KEY" "$TALKARIS_API/v1/portal/tenants/$TALKARIS_WORKSPACE/analytics/summary"
# → 400 INVALID_QUERY (projectKey is required)
curl -s -H "Authorization: Bearer $TALKARIS_KEY" "$TALKARIS_API/v1/portal/tenants/$TALKARIS_WORKSPACE/leads?limit=500"
# → 400 INVALID_QUERY (limit above 200)
curl -s -H "Authorization: Bearer $TALKARIS_KEY" "$TALKARIS_API/v1/portal/tenants/$TALKARIS_WORKSPACE/export/leads?from=yesterday"
# → 400 INVALID_QUERY (from is not a date)
curl -s -H "Authorization: Bearer $TALKARIS_KEY" "$TALKARIS_API/v1/portal/tenants/$TALKARIS_WORKSPACE/conversations/00000000-0000-4000-8000-000000000000/messages"
# → 404 NOT_FOUND (no such conversation in this workspace)
curl -s -H "Authorization: Bearer $TALKARIS_KEY" "$TALKARIS_API/v1/portal/tenants/$TALKARIS_WORKSPACE/projects"
# → 401 UNAUTHENTICATED (keys only open the endpoints on this page)
```

## Limits

- **Rate:** 120 requests a minute per key. Above that you get `429 RATE_LIMITED` with a `Retry-After` header in seconds.
- **Lists:** conversations return at most 100 per page and leads at most 200; page with `offset` and read `X-Total-Count`.
- **Exports:** conversations and leads export every row matching the filters; analytics exports the newest 50,000 events. Narrow large exports with `from`, `to` and `projectKey`.
- **Scope:** keys read; they cannot change anything, and knowledge (sources, documents) is not available through keys yet.
- **Expiry and revocation:** a key stops working at its `expiresAt` or as soon as it is revoked in the portal.
