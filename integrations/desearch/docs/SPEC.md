# Desearch API specification

The integration uses the [Desearch REST API](https://api.desearch.ai/openapi.json) at `https://api.desearch.ai`. It sends `Authorization: <DESEARCH_API_KEY>` on each request and refuses redirects.

| Tool key | Endpoint | Inputs | Output |
| --- | --- | --- | --- |
| `web_search` | `GET /web` | `query` and optional `start` from 0 to 100 | `data` containing titles, links, and snippets |
| `ai_search` | `POST /search` | `query` and optional `mode`, `count`, `page_text`, and `summary` | Ranked `results` and an optional `summary` with citations |
| `extract_content` | `GET /web/extract` | A public HTTP(S) `url` and optional `format` of `text`, `markdown`, or `html` | The response body as `content`, with the requested `format` |
| `x_search` | `GET /twitter` | `query` and optional `sort`, `user`, and `cursor` | `posts` and `nextCursor` when the provider supplies one |

For Web Search, advance `start` by the number of results returned. For X Search, use the previous response's `nextCursor` with the same search options. Desearch keeps X cursors valid for 24 hours.

AI Search accepts `fast` or `balanced` mode and a count of 10, 15, or 20. Set `summary` to `true` to request a cited answer alongside the result list. Page extraction defaults to plain text and returns the original response body.

The tools use a 60-second request timeout. HTTP failures report the status code, without the response body. No request is automatically retried. Requests can consume credits even when the caller does not receive the result. See the [Desearch pricing page](https://desearch.ai/pricing) for billing details.
