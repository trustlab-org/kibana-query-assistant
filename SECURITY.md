# Security Policy

## Reporting a vulnerability

Do not open a public issue for security problems.

Report privately through GitHub:
https://github.com/HelixY2J/kibana-query-assistant/security/advisories/new

Include what you found, how to reproduce it, and the impact you expect. We aim to acknowledge reports within 7 days and will keep you updated until a fix is released. With your permission, we credit reporters in the advisory.

## Supported versions

The plugin has no tagged releases yet. Fixes go to the `main` branch only.

## Areas of particular interest

- Storage and handling of per-user LLM API keys (encrypted saved objects, `server/services/credentials/`).
- Query execution: requests must run with the calling user's Elasticsearch permissions, and index-pattern checks must hold (`server/routes/execution.routes.ts`).
- The optional MCP integration, which runs under a shared Elasticsearch identity (`server/services/mcp/`).
- Prompt injection that causes the generated query to reach data the user did not ask for.
- Leaking index schema, field values or keys to logs or to the browser.

Issues in Kibana, Elasticsearch or an LLM provider itself should be reported to that project.
