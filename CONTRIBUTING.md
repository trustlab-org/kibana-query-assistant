# Contributing

Thanks for helping out. This document covers setup, checks, commit style and how PRs get merged.

Bugs and feature requests: https://github.com/HelixY2J/kibana-query-assistant/issues.
Security problems: see [SECURITY.md](SECURITY.md), not the issue tracker.
By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## Setup

Follow [Setting up a development environment](README.md#setting-up-a-development-environment) in the README. It covers Node.js, Kibana, the plugin folder, configuration and how to start everything. Check the memory and disk needs in [Requirements](README.md#requirements) first.

## Checks

These are the same commands CI runs. From `kibana/plugins/query_copilot`:

```sh
node ../../node_modules/.bin/eslint --ext .js,.ts,.tsx --ignore-pattern target --ignore-pattern build .
node ../../node_modules/typescript/bin/tsc --noEmit -p tsconfig.json
BROWSERSLIST_IGNORE_OLD_DATA=1 yarn build --kibana-version 8.19.12 --skip-archive
```

`tsc` also reports errors in Kibana's own files (paths starting with `../../`). CI ignores those; only errors in plugin files count.

Set `BROWSERSLIST_IGNORE_OLD_DATA=1` for every build. Without it, Kibana's build tool can stop before building the browser bundle and still report success. Check that `build/kibana/queryCopilot/target/public/queryCopilot.plugin.js` exists.

Tests, from the Kibana root:

```sh
node scripts/jest --config plugins/query_copilot/jest.config.js
```

Add or update tests next to the code you change (`*.test.ts` / `*.test.tsx`). Tests must not call real LLM providers or need a running Elasticsearch; mock them as the existing tests do.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <summary in imperative mood>
```

- Types: `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `chore`, `ci`.
- Scopes are the area you touched, for example `pipeline`, `prompt`, `validation`, `providers`, `execution`, `schema`, `mcp`, `credentials`, `chat`, `editor`, `results`, `deps`.
- Example: `fix(validation): reject fields missing from the index mapping`.

Older history mixes styles. New commits should follow this format.

## Pull requests

1. For anything larger than a small fix, open or comment on an issue first so we can agree on the approach.
2. Fork the repo and branch from `main` (for example `fix/esql-time-range`).
3. Keep each PR to one change. Do not mix refactors with behavior changes.
4. Fill in the PR template, including how you tested it.
5. CI must pass. A maintainer listed in [CODEOWNERS](.github/CODEOWNERS) reviews and merges.
6. Never include API keys, real log data or internal hostnames in code, tests, issues or screenshots.

## Adding or changing an LLM provider

Providers are the most self-contained extension point. Each one lives in `server/services/providers/<name>/`:

- `<name>.config.ts`: config shape and defaults
- `<name>.adapter.ts`: maps the provider's API response and errors to the shared types
- `<name>.provider.ts`: implements `ILLMProvider` (see `server/services/providers/types.ts`); extend `base.provider.ts`
- `index.ts`: exports
- `<name>.provider.test.ts`: tests with the SDK mocked

The provider name is a closed union, so a new provider must also be registered in:

- `common/constants/providers.constants.ts` (name, default model, token limits)
- `common/schemas/provider.schema.ts`
- `server/services/providers/provider.factory.ts`
- `server/config.ts` and `server/services/config/config.service.ts`
- `server/plugin.ts` (`buildProviderMap`)
- `server/routes/query.routes.ts`, `credentials.routes.ts`, `token.routes.ts`, `benchmark.routes.ts` (request schemas)
- `server/services/cost/pricing.registry.ts` and `server/services/token/token.estimator.ts`
- `server/services/observability/metrics.service.ts`
- `public/components/statusbar/provider_display.ts`

Run the type-check after adding the name; it points at most places that still need a branch. Map rate-limit, timeout and outage errors to the typed errors in `server/services/providers/errors.ts`, so the router can fall back to the next provider.
