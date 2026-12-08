# <img src="logo.svg" height="20" alt=""> Desearch

Search the web and public posts on X, extract web pages, and find ranked pages with an optional cited answer.

Create a key in the [Desearch Console](https://console.desearch.ai) and provide it as the **API Key** when connecting the integration in Metorial. Requests send the key to `https://api.desearch.ai` in the `Authorization` header.

| Tool | Use it to |
| --- | --- |
| Web Search | Find titles, links, and snippets using an offset. |
| AI Search | Retrieve ranked pages and relevant passages. Set `summary` to `true` to include a cited answer. |
| Extract Web Content | Read a public page as text, Markdown, or HTML. |
| X Search | Search public posts. Pass the returned `nextCursor` as `cursor` with the same search options to continue. |

Requests can consume Desearch credits. See the [API specification](docs/SPEC.md) for request details.

## Development

Run these commands from the repository root with Bun 1.4.0 and Node.js 20. The tests use mocked API responses.

```sh
bun install
bun run packages:build
(cd integrations/desearch && bun run typecheck && bun run test && bun run build)
bunx biome check integrations/desearch
```
