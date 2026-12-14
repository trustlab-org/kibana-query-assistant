# Kibana Query Assistant

A Kibana plugin that turns natural-language questions into **KQL** and **ES|QL**
queries, runs them against Elasticsearch, and shows the results. It is built for
security analysts working with ECS-formatted log data.

You describe what you're looking for ("show me all failed login attempts in the
last 24h"). The assistant generates the query, grounds it in your real index
schema, validates it, executes it, and shows the results, so you don't have to
remember field names or query syntax.

---

## Features

- **Natural language → KQL & ES|QL.** The model picks the language for the
  request (KQL for filtering, ES|QL for aggregation) and returns a structured
  result that names the chosen `language`.
- **Schema grounding.** Generation uses the target index's real field names and
  sampled field values, so queries reference fields and values that exist.
- **Validation and auto-correction.** KQL is syntax-checked (`@kbn/es-query`) and
  ES|QL is parsed (`@kbn/esql-ast`). Invalid KQL goes back to the model for a
  bounded number of correction attempts.
- **Multiple LLM providers.** Groq, Google Gemini, Anthropic, OpenAI and local
  Ollama, with fallback from a primary to a secondary provider.
- **Per-user API keys.** Each analyst adds their own provider key in the UI. Keys
  are stored server-side as encrypted saved objects and never returned to the
  browser.
- **Token and cost estimates** per provider before a request runs.
- **Index selection** from the space's Kibana data views, or a custom pattern.
- **Query execution as the current user.** KQL runs via `_search`, ES|QL via
  `_query`, both with the caller's Elasticsearch identity, so RBAC applies.
- **Optional Redis response cache** with a configurable TTL.
- **Optional MCP integration** for mapping lookups and search through an
  Elasticsearch MCP server (off by default).

---


## Requirements

To develop the plugin you need:

| What | Version or details |
|------|--------------------|
| Operating system | Linux or macOS. On Windows, use WSL2. |
| Kibana and Elasticsearch | 8.19.12. This is the version CI tests against. |
| Node.js | 22.22.0. Kibana's `.nvmrc` sets this; we install it with nvm. |
| yarn | 1.22.22 |
| git | Any recent version. Git LFS too if you want the Splunk datasets below. |
| An LLM | An API key for Groq, Gemini, Anthropic or OpenAI, or a local Ollama. |

Ubuntu 26.04 does not work yet. Kibana 8.19.12 installs a version of Playwright
that does not support it, so `yarn kbn bootstrap` fails. Use Ubuntu 24.04, macOS,
or a 24.04 VM.

### Memory and disk

These numbers are approximate. The bootstrap, type-check and build figures were
measured on our development VM with 8 CPUs.

| Component | When you need it | RAM |
|-----------|------------------|-----|
| Elasticsearch | Always | About 4 GB with a 2 GB heap. More for large datasets. |
| Kibana in dev mode (`yarn start`) | Development | About 4 to 6 GB |
| Kibana bootstrap, type-check, plugin build | Setup and checks | About 2 to 3 GB each, one at a time |
| Kibana release build with the plugin installed | Running only | 1 to 2 GB |
| Redis | Optional, for the response cache | Under 100 MB |
| Ollama | Optional, for a local LLM | 6 to 10 GB for a 7B or 8B model |
| Logstash, Kafka | Not needed by the plugin. Only if your ingestion uses them. | 1 to 2 GB each |

For development, plan for 16 GB of RAM if you use a cloud LLM, and 32 GB if you
also run Ollama. You also need about 15 GB of free disk for Kibana and its
dependencies (the Kibana checkout, the yarn cache and Playwright browsers), plus
room for your log data.

If you only want to run the plugin in an existing Kibana, 8 GB is enough for
Elasticsearch, Kibana and Redis.

---

## Setting up a development environment

The plugin only builds and runs inside a Kibana source checkout, so you set up
Kibana first and put the plugin in its `plugins` folder.

### 1. Install nvm and Node.js

Install nvm by following the
[nvm instructions](https://github.com/nvm-sh/nvm#installing-and-updating), then
open a new terminal. You install the Node.js version itself in the next step,
from inside the Kibana folder.

### 2. Get Kibana

```sh
git clone --depth 1 --branch v8.19.12 https://github.com/elastic/kibana.git
cd kibana
nvm install                 # reads .nvmrc and installs Node.js 22.22.0
npm install -g yarn@1.22.22
```

### 3. Add the plugin

Fork this repository on GitHub, then clone your fork into Kibana's `plugins`
folder. The folder must be called `query_copilot`, because the tests expect that
path.

```sh
git clone https://github.com/<your-username>/kibana-query-assistant.git plugins/query_copilot
```

### 4. Install dependencies

From the Kibana folder:

```sh
yarn kbn bootstrap
cd plugins/query_copilot
yarn install --frozen-lockfile
cd ../..
```

Bootstrap downloads a few GB and took about 6 minutes on our 8 CPU VM. You only
need to run it again when you change the Kibana version.

### 5. Configure Kibana

Create `config/kibana.dev.yml` in the Kibana folder:

```yaml
# Required. Stores each user's LLM API key encrypted. Use any random string of 32 or more characters
xpack.encryptedSavedObjects.encryptionKey: "replace-with-32-or-more-random-characters"

# The response cache uses Redis on localhost:6379. Leave this line out if you run Redis,
# for example with: docker run -p 6379:6379 redis:7-alpine
query_copilot.pipeline.cacheEnabled: false
```

All plugin settings live under `query_copilot.*`. See
[server/config.ts](server/config.ts) for the full list and defaults.

### 6. Start Elasticsearch and Kibana

Use two terminals, both in the Kibana folder:

```sh
yarn es snapshot --license trial
```

```sh
yarn start --no-base-path
```

When Kibana is ready, open http://localhost:5601 and log in as `elastic` with the
password `changeme`. Then open Kibana Query Assistant from the main menu.

### 7. Add an LLM key

In the app, click the gear icon and add a key for your provider. Ollama only
needs its endpoint.

To run lint, the type-check, tests and the build before you open a pull request,
see [CONTRIBUTING.md](CONTRIBUTING.md#checks).

### Installing into an existing Kibana

To use the plugin in a normal Kibana 8.19.12 instead of a development checkout,
build a zip from your development setup and install it:

```sh
# in kibana/plugins/query_copilot
BROWSERSLIST_IGNORE_OLD_DATA=1 yarn build --kibana-version 8.19.12
# in your Kibana installation
bin/kibana-plugin install file:///path/to/queryCopilot-8.19.12.zip
```

The zip only installs on the exact Kibana version it was built for. Add the
`xpack.encryptedSavedObjects.encryptionKey` setting from step 5 to that Kibana's
`kibana.yml`.

---

## Getting log data

The assistant needs an index to query. It works best with log data that uses
[ECS](https://www.elastic.co/docs/reference/ecs) field names.

For a quick first test, use Kibana's sample data. In Kibana, open Home, choose
Try sample data, and add Sample web logs. This creates `kibana_sample_data_logs`.
It is not security data, but it is enough to check that questions turn into
queries and return results.

For security data, these open datasets work well:

- [splunk/attack_data](https://github.com/splunk/attack_data) is actively
  maintained and licensed under Apache 2.0. It contains logs from simulated
  attacks, tagged with MITRE ATT&CK techniques, including Sysmon, Windows event
  logs, Linux and cloud logs. The files are stored with Git LFS and the full set
  is around 12 GB, so download only the folders you need:

  ```sh
  git lfs install --skip-smudge
  git clone https://github.com/splunk/attack_data.git
  cd attack_data
  git lfs pull --include=datasets/attack_techniques/T1003.001/atomic_red_team/
  ```

- [OTRF/Security-Datasets](https://github.com/OTRF/Security-Datasets) is
  licensed under MIT. It contains Windows and Sysmon logs from simulated attacks,
  in JSON. Many people still use it, but it has not been updated since 2023.

Both datasets contain raw logs, not ECS documents. To get ECS field names, load
them through an Elastic Agent integration or an ingest pipeline that maps them
to ECS. We plan to add an ingestion script for this.

Once your data is in, pick its index pattern in the app's index dropdown and ask
a question. [docs/test-prompts.md](docs/test-prompts.md) has example prompts.

---

## Architecture

```
public/   React UI: chat panel, query editor, results grid, settings
server/   Routes, query pipeline, LLM provider router, execution, caching
common/   Shared types and constants
```

Pipeline: **build prompt** (system prompt, ECS reference, examples, index schema)
→ **generate** (provider router) → **validate** (KQL / ES|QL) → **correct**
(bounded retry, KQL) → **execute** → **normalize**.

---

## HTTP API

All routes are under `/api/query_copilot` and require authentication.

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/generate` | Natural language → KQL / ES\|QL |
| `POST` | `/execute` | Run a query, return normalized rows |
| `POST` | `/token-estimate` | Estimate token usage for a request |
| `GET`  | `/providers` | Provider availability and status |
| `GET` `POST` `DELETE` | `/credentials` | Manage the current user's API keys |
| `GET`  | `/health` | Plugin health |
| `GET`  | `/metrics` | Usage metrics |
| `POST` | `/benchmark` | Benchmark generation across providers |

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, checks, commit style and the
PR process. Please follow the [Code of Conduct](CODE_OF_CONDUCT.md). Report
security issues as described in [SECURITY.md](SECURITY.md).

## Documentation

- [docs/mcp-integration.md](docs/mcp-integration.md): MCP server integration.
- [docs/test-prompts.md](docs/test-prompts.md): example prompts for manual testing.

## License

[Apache License 2.0](LICENSE)
