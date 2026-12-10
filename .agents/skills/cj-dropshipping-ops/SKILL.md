---
name: cj-dropshipping-ops
description: >-
  Diagnose, configure, and maintain the CJ Dropshipping API 2.0 integration
  (authentication, token caching, rate limiting, product catalog, error codes, and sandbox fallback).
  Use when CJ products fail to load, API keys rotate, or CJ error codes appear in logs.
---

# CJ Dropshipping Operations

## Key Files

- [server/integrations/cj/cj.client.ts](../../../server/integrations/cj/cj.client.ts) — Auth, token refresh, rate limiter (`1050ms`), error-code handling, sandbox detection.
- [server/integrations/cj/cj.product.ts](../../../server/integrations/cj/cj.product.ts) — Categories, `/product/list` + `/product/listV2` fallback, `/product/query`, `cjMemoryCache`.
- [server/integrations/cj/cj.sandbox.ts](../../../server/integrations/cj/cj.sandbox.ts) — Offline mock responses.
- [server/services/catalog.service.ts](../../../server/services/catalog.service.ts) — Combines live CJ products with `SkuMapping` overrides.

## Error Codes & Troubleshooting

| Code | Meaning | Action |
| :--- | :--- | :--- |
| `1600001`, `1600002`, `1600003` | Token expired / invalid | Handled automatically by `CJClient.request` (`getAccessToken(true)` retry). |
| `1600200` | CJ QPS rate limit reached | Handled automatically with backoff (`1200ms * (retry + 1)`). |
| `16900500` | Daily API points exhausted | Points replenish; check CJ developer portal quota. |
| `1600014` | **Account-level API access suspended** | Reactivate at `https://www.cjdropshipping.com/my.html#/authorize/APIStores` or generate a new **API Key** (Type: `API Key`) at `https://www.cjdropshipping.com/my.html#/authorize/API`. |

## Rotating `CJ_API_KEY`

1. Update `CJ_API_KEY` in `server/.env` (never commit `.env` or paste real keys into tracked files).
2. Restart the server so in-memory `accessToken` and `cjMemoryCache` (5-minute list TTL, 30-minute detail TTL, 1-hour category/warehouse TTL) are cleared.
3. Verify `✅ CJ Dropshipping access token acquired and cached` in server logs and probe:
   `GET http://localhost:4001/api/catalog/products?page=1&limit=4`

## Offline / Sandbox Mode

- If `CJ_API_KEY` is empty or starts with `sample_` or `dev_`, `CJClient.isSandbox()` returns `true` and serves mock data from `cj.sandbox.ts` without network calls.
