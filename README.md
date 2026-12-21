<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/hero-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="./assets/hero-light.png">
    <img alt="ontology-mcp — Enterprise AI Ontology & MCP Reference Server" src="./assets/hero-dark.png" width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://glama.ai/mcp/servers/naditu-org/ontology-mcp"><img src="https://glama.ai/mcp/servers/naditu-org/ontology-mcp/badges/score.svg" alt="ontology-mcp Glama MCP Server"></a>
  <a href="https://glama.ai/mcp/connectors/org.ontoloji/ontology-reference"><img src="https://glama.ai/mcp/connectors/org.ontoloji/ontology-reference/badges/score.svg" alt="Glama Remote MCP Connector"></a>
  <a href="https://registry.modelcontextprotocol.io/v0/servers?search=ontoloji"><img src="https://img.shields.io/badge/MCP_Registry-org.ontoloji%2Fontology--reference-141414" alt="Official MCP Registry"></a>
  <a href="https://www.npmjs.com/package/ontology-mcp"><img src="https://img.shields.io/npm/dw/ontology-mcp" alt="npm weekly downloads"></a>
  <a href="https://github.com/naditu-org/ontology-mcp/actions/workflows/ci.yml"><img src="https://github.com/naditu-org/ontology-mcp/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/Code-MIT-16a34a" alt="License: MIT"></a>
  <a href="https://ontoloji.org/en"><img src="https://img.shields.io/badge/Corpus-CC_BY_4.0-ea580c" alt="Reference Corpus: CC BY 4.0"></a>
</p>

Zero-dependency **Model Context Protocol (MCP)** server for **[Ontoloji.org](https://ontoloji.org/en)** — the open, bilingual (English & Turkish) CC BY 4.0 **Enterprise AI Ontology Reference** covering **35 `DefinedTerm` glossary specifications** (70 TR/EN pages, including `databricks-unity-ontology`, `claude-opus-5-6-and-sonnet-5-6`, `anthropic-rattle-and-antt`, `nvidia-noca-and-openai-skydive`, `harness-unhobbling`, and `openai-mcpfs`) and **37 ERP, CRM, MES, SQL chasm-trap, harness unhobbling, async MCP task lifecycle, and MCP governance architecture guides** (74 TR/EN pages).

---

## Architecture & Dual-Transport Topology

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/architecture-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="./assets/architecture-light.svg">
    <img alt="ontology-mcp dual-transport architecture diagram" src="./assets/architecture-dark.svg" width="100%">
  </picture>
</p>

1. **Zero-Install Remote Streamable HTTP (`https://ontoloji.org/mcp`)** — Connect any Streamable-HTTP MCP host directly with zero API keys, zero registration, and stateless read-only execution.
2. **Local `stdio` or Docker MCP Server (`npx -y github:naditu-org/ontology-mcp`)** — Embeds static `initialize`, `tools/list`, `resources/list`, and `resources/templates/list` schemas for instant offline startup and container inspection while proxying live corpus queries and templated resource reads upstream.

### Live Query Preview

<p align="center">
  <img alt="ontology-mcp terminal search_ontology_reference preview" src="./assets/demo-terminal.svg" width="100%">
</p>

---

## Quickstart

Ready-to-copy client config files are also provided in [`./examples/`](./examples/).

### Option A — Remote Streamable HTTP (Zero Install)

**Claude Code**
```bash
claude mcp add --transport http ontoloji https://ontoloji.org/mcp
```

**Cursor / VS Code / MCP Clients ([`examples/cursor_mcp.json`](./examples/cursor_mcp.json))**
```json
{
  "mcpServers": {
    "ontoloji": {
      "url": "https://ontoloji.org/mcp"
    }
  }
}
```

### Option B — Local `stdio` Package (`npx` / Node.js `>=20`)

For desktop clients that require `stdio` transport (such as Claude Desktop — see [`examples/claude_desktop_config.json`](./examples/claude_desktop_config.json)):

```json
{
  "mcpServers": {
    "ontoloji": {
      "command": "npx",
      "args": ["-y", "github:naditu-org/ontology-mcp"]
    }
  }
}
```

**Claude Code (`stdio`)**
```bash
claude mcp add ontoloji -- npx -y github:naditu-org/ontology-mcp
```

### Option C — Docker ([`examples/docker-compose.yml`](./examples/docker-compose.yml))

```bash
docker build -t ontology-mcp .
docker run -i --rm ontology-mcp
```

---

## Available MCP Tools (Read-Only)

All tools carry strict MCP safety annotations (`readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, `openWorldHint: false`).

| Tool | Description | Inputs |
| :--- | :--- | :--- |
| `search_ontology_reference` | Full-text search across all English and Turkish glossary definitions (`35×2`) and architecture guides (`37×2`), indexing titles, descriptions, AEO search aliases, ERP failure modes, SQL chasm-trap patterns, comparison tables, and technical FAQs. | `query` *(required)*, `locale` (`"en"` \| `"tr"` \| `"all"`), `limit` (`1–25`, default `8`) |
| `get_glossary_term` | Fetches the complete specification for any of the 35 Enterprise AI Ontology & MCP glossary terms (including `databricks-unity-ontology`, `claude-opus-5-6-and-sonnet-5-6`, `anthropic-rattle-and-antt`, `harness-unhobbling`, and `openai-mcpfs`), with formal definitions, AEO key facts & aliases, SQL/ERP failure modes, executable ontology contracts, and FAQs. | `slug` *(required)*, `locale` (`"en"` \| `"tr"`) |
| `get_architecture_guide` | Returns the complete Markdown text of any of the 37 architecture guides (including Harness Unhobbling + Dual-Hook Runtime Monitors and Async MCP Tasks + ERP Approval Lifecycles), with executive takeaways, GFM comparison tables, topologies, and technical FAQs. | `slug` *(required)*, `locale` (`"en"` \| `"tr"`) |
| `list_ontology_catalog` | Lists all 35 glossary slugs and all 37 architecture guide slugs with one-line summaries and canonical URLs. | `locale` (`"en"` \| `"tr"`, default `"en"`) |

---

## Available MCP Resources (`ontoloji://`)

| Resource URI | MIME Type | Contents |
| :--- | :--- | :--- |
| `ontoloji://llms/en` | `text/markdown` | Structured English index (`/en/llms.txt`) of core pillars, 37 guides, and 35 glossary terms. |
| `ontoloji://llms/tr` | `text/markdown` | Structured Turkish index (`/llms.txt`) of core pillars, 37 guides, and 35 glossary terms. |
| `ontoloji://glossary/en` | `text/markdown` | Complete English corpus of all 35 `DefinedTerm` entries with ERP failure modes. |
| `ontoloji://glossary/tr` | `text/markdown` | Complete Turkish corpus of all 35 `DefinedTerm` entries (`Kurumsal İş Ontolojisi Sözlüğü`). |
| `ontoloji://guides/en` | `text/markdown` | Complete English corpus of all 37 Enterprise AI Ontology & MCP architecture guides. |
| `ontoloji://guides/tr` | `text/markdown` | Complete Turkish corpus of all 37 Enterprise AI Ontology & MCP architecture guides. |

### Resource Templates (`resources/templates/list`)

| URI Template | MIME Type | Contents |
| :--- | :--- | :--- |
| `ontoloji://glossary/{locale}/{slug}` | `text/markdown` | Direct Markdown specification for any single glossary term (`locale`: `"en"` \| `"tr"`, e.g. `ontoloji://glossary/en/harness-unhobbling`). |
| `ontoloji://guides/{locale}/{slug}` | `text/markdown` | Direct Markdown text for any single architecture guide (`locale`: `"en"` \| `"tr"`, e.g. `ontoloji://guides/en/mcp-gateway-vs-enterprise-ai-ontology-architecture`). |

---

## Glama MCP Directory & Inspector

`ontology-mcp` (`org.ontoloji/ontology-reference`) is listed on Glama so you can browse its tool schemas, check its quality & security score, and test it online before installing:

- **Glama MCP Server Listing**: [https://glama.ai/mcp/servers/naditu-org/ontology-mcp](https://glama.ai/mcp/servers/naditu-org/ontology-mcp)
- **Glama Remote Connector (`Grade A`)**: [https://glama.ai/mcp/connectors/org.ontoloji/ontology-reference](https://glama.ai/mcp/connectors/org.ontoloji/ontology-reference)
- **Test Live in Browser**: Open the [Glama MCP Inspector](https://glama.ai/mcp/inspector) and connect to `https://ontoloji.org/mcp` to inspect tool schemas and run live queries interactively.

---

## Configuration & CLI Flags

| Flag / Env Var | Default | Description |
| :--- | :--- | :--- |
| *(default)* | `stdio` | Runs JSON-RPC 2.0 MCP server over `stdin`/`stdout`. |
| `--http` | `false` | Starts local Streamable-HTTP MCP server on `127.0.0.1:3100/mcp`. |
| `--port` / `PORT` | `3100` | Port used when `--http` is enabled. |
| `--url` / `ONTOLOJI_MCP_URL` | `https://ontoloji.org/mcp` | Primary upstream Ontoloji.org Streamable-HTTP endpoint for live corpus queries. |
| `--fallback-url` / `ONTOLOJI_MCP_FALLBACK_URL` | `https://naditu.com/api/ontology-mcp` | Automatic corporate-firewall failover endpoint used when strict enterprise NGFWs reset TLS `SNI` on newly registered `.org` domains (set `none` to disable). |
| `ONTOLOJI_MCP_TIMEOUT_MS` | `15000` | Upstream HTTP request timeout in milliseconds (`<= 4000 ms` initial probe cap before failover). |

---

## Protocol, ERP & Architecture Guides

High-signal reference specifications served directly through this MCP server (via `get_architecture_guide`, `get_glossary_term`, and `ontoloji://` resource URIs) alongside companion tooling:

| Guide / Reference | Language & Source | What It Covers |
| :--- | :--- | :--- |
| [What Is an Enterprise Operational Ontology?](https://ontoloji.org/en/what-is-ontology) | EN · Ontoloji.org | Vendor-neutral architectural primer on `ObjectTypes`, `LinkTypes`, `ActionTypes`, and how operational ontologies differ from raw SQL or BI layers |
| [Agent Harness vs. Ontology Architecture](https://ontoloji.org/en/guides/agent-harness-vs-ontology-architecture) | EN · Ontoloji.org | Separation of concerns between the agent execution loop and deterministic MCP write-gates, ETag concurrency, and approval policies |
| [Logo Objects REST, Nebim V3 Integrator & UBL-TR AI Write Safety](https://ontoloji.org/en/guides/logo-objects-rest-nebim-v3-integrator-ubl-tr-ai-write-safety) | EN · Ontoloji.org | Safe write architecture for Turkish ERP APIs, `UBL-TR` e-Invoice constraints, idempotent staging, and human-in-the-loop commit gates |
| [Logo Objects REST, Nebim V3 Integrator ve UBL-TR Yazma Güvenliği](https://ontoloji.org/rehber/logo-objects-rest-nebim-v3-integrator-ve-ubl-tr-yazma-guvenligi) | TR · Ontoloji.org | Logo Objects REST, Nebim V3 Integrator ve e-Fatura (`UBL-TR`) yazma akışları için kontrollü onay katmanı ve eşzamanlılık mimarisi |
| [MCP Client Capabilities Matrix (Glossary Spec)](https://ontoloji.org/en/glossary/mcp-client-capabilities-matrix) | EN · Ontoloji.org | Formal `DefinedTerm` reference for MCP transport support, capability negotiation, and tool safety annotations across clients |
| [Enterprise MCP Client Support Matrix (Streamable HTTP, CIMD, Tasks & Skills)](https://naditu.com/blog/enterprise-mcp-client-support-matrix-streamable-http-cimd-tasks-skills) | EN · Naditu Blog | Production benchmark matrix comparing major MCP clients across Streamable HTTP, CIMD authentication, async tasks, and skills |
| [`auto-ontology` CLI & Library (`naditu-org/auto-ontology`)](https://github.com/naditu-org/auto-ontology) | MIT · GitHub | Zero-dependency CLI that infers starter Operational Ontologies, MCP tool manifests, Mermaid ER graphs, and CI readiness audits from SQL, Prisma, and OpenAPI |

---

## Architecture Context & Maintainer

- **Open Reference Corpus (CC BY 4.0)**: [Ontoloji.org](https://ontoloji.org/en) — vendor-neutral definitions and reference patterns for enterprise business ontologies, deterministic semantic joins across ERP/CRM/MES schemas (`SAP S/4HANA`, `Logo Tiger`, `Netsis`, `Mikro`, `Oracle NetSuite`, `Dynamics 365`), and MCP governance.
- **Production Runtime Architecture**: Maintained by the engineering team at **[Naditu](https://naditu.com/ontology)** — see the [Naditu MCP Tools & Policy Reference](https://naditu.com/docs/mcp-tools), [Connectors Architecture](https://naditu.com/connectors), and [MCP Gateway vs. Enterprise AI Ontology Guide](https://ontoloji.org/en/guides/mcp-gateway-vs-enterprise-ai-ontology-architecture).

---

## Development, Security & License

- **Tests**: `npm test` (Node.js `>=20.0.0`, zero external npm packages)
- **Contributing**: See [CONTRIBUTING.md](./CONTRIBUTING.md)
- **Security Policy**: See [SECURITY.md](./SECURITY.md)
- **Server Code License**: **MIT License** ([LICENSE](./LICENSE))
- **Reference Corpus License**: **Creative Commons Attribution 4.0 International (CC BY 4.0)** ([Ontoloji.org](https://ontoloji.org/en))
