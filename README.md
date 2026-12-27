# Kaggle Lens API

A read-only API and dashboard for discovering a public Kaggle user's portfolio using just a username. Built from scratch on Cloudflare Workers, with a Node.js development adapter and no external runtime dependencies.

**[Live dashboard](https://kaggleapi.devhubx.workers.dev/)** · [Developer guide](https://kaggleapi.devhubx.workers.dev/docs)

## Features

- Exact public username matching; published tier, ranks and points, clickable profile.
- Owned public datasets with downloads, votes, views, last update and license metadata; owned models; exact-owner notebook discovery.
- Responsive dashboard with clickable portfolio resources, pagination, loaded-items chart, filtering and clear missing-value states.
- No credentials or private data, no scraping, no source downloads, no uploads or writes to Kaggle.
- Public data is retrieved using **Kaggle's official published SDK methods** ([Kaggle API](https://www.kaggle.com/docs/api), [Kaggle SDK](https://github.com/Kaggle/kaggle-sdk-python), [official CLI](https://github.com/Kaggle/kaggle-cli)).
- Cache successful responses for five minutes, normalize owner references, apply native request limits, validate inputs and bound upstream response size.

## Local development

Requires Node.js 24+. No dependencies to install.

```sh
npm run check
npm test
npm start
```

Open http://127.0.0.1:8080. Worker deployed via Cloudflare API or Wrangler.

## API routes

| Method | Route | Result |
|---|---|---|
| GET | /api/v1/health | Service status |
| GET | /api/v1/users/{username} | Exact public match, available profile metrics |
| GET | /api/v1/users/{username}/datasets | Official user-filtered listing; exact owned references |
| GET | /api/v1/users/{username}/models | Official owner-filtered models |
| GET | /api/v1/users/{username}/notebooks | Public search discoveries by username, exact owner filtered |

Browsers see a dashboard when Accept requests HTML. API clients get structured JSON; set Accept: application/json or append format=json. Responses wrap data and source. Datasets accept page=1–100 or cursor; models and notebooks accept cursor. Cursor values are opaque and supplied only by Kaggle's API. The API returns next_cursor or next_page when available.

Status codes: 400 invalid input, 404 no exact public match or missing route, 429 rate limit, 502 malformed/unavailable upstream, 503 upstream anonymous access restricted, 504 timeout.

## Important coverage limits

Kaggle's anonymous official search and dataset/model methods worked in direct live tests. Dedicated ListKernels returns 401 anonymously, so notebooks use the official unified search filtered strictly by exact owner. Its discovered notebooks are **not exhaustive**; an empty page is not a zero lifetime total. Datasets may return group or collaborative results; those are excluded using exact owner refs. Public account matches are bounded to three search pages. If no exact match is found, this is not proof that an account doesn't exist. Rankings are omitted when the user opted out or values are missing. No medals/followers/history/heatmap are invented; loaded-item charts label their scope. Rate limits and upstream availability continue to apply.

## Tests

Run the automated tests using npm test. Postman collection under postman; production tests use the official public API and stable public accounts, but live counts may change. See TEST-REPORT.md.

## License

MIT, copyright 2026 Ravisha Rathod. Independent, unofficial project, not affiliated with Kaggle.
