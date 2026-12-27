# Verification report — December 27, 2026

## Production and upstream behavior

Deployed to https://kaggleapi.devhubx.workers.dev/ on Cloudflare Workers with an anonymous read-only upstream integration and native 20 requests / 60 seconds per IP rate limit.

- Official SDK public search: HTTP 200, exact matching verified across public users including jhoward and zynicide.
- Official dataset listing: HTTP 200, 10 owned jhoward datasets and 2 owned zynicide datasets observed; nonmatching group/collaborative references filtered.
- Official public model listing: HTTP 200, google model owner query observed 20 results and next cursor.
- Public notebook discovery: HTTP 200, first jhoward search page returned 20 exact-owned results and next cursor.
- Dedicated official ListKernels returned 401 without authentication; deliberately not used. Unified public search is clearly labeled discovery, not exhaustive.
- Nonexistent/exact-unmatched username returned 404; invalid username and page returned 400.
- Dashboard and developer guide returned 200.

## Automated and live API testing

- Syntax checks passed.
- 17 offline regression tests passed, zero failures, including exact owner checks, privacy, opt-out, pagination, malformed and oversized upstream responses, simulated upstream quota/access/timeouts, native rate-limiting, caching, browser navigation and CSP.
- Postman/Newman against production: 11 requests, 22 assertions passed, zero failures, 5 seconds total, 377 ms average observed response time (224–807 ms).
- Public counts at time of testing, not hardcoded. Results may change and live access is subject to upstream availability and rate limits.

No tokens or account credentials, raw submissions, private resources, or writes were used.
