# Security Policy

## Architectural Security Guarantees

`ontology-mcp` is designed with a minimal attack surface:

- **Zero external npm dependencies**: Runs exclusively on built-in Node.js (`>=20.0.0`) standard library modules (`node:fs`, `node:http`, `node:readline`, `node:url`), eliminating transitive supply-chain risk.
- **Strictly read-only MCP tools**: Every tool exposed by `ontology-mcp` carries `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, and `openWorldHint: false`.
- **No credentials or local filesystem access**: Neither the local `stdio` server nor the upstream `https://ontoloji.org/mcp` endpoint requires API keys, tokens, or access to host files.
- **Non-root container execution**: The included [`Dockerfile`](./Dockerfile) runs under the unprivileged `node` user.

## Supported Versions

| Version | Supported |
| :--- | :--- |
| `1.x` | Yes |

## Reporting a Vulnerability

Please **do not** report security vulnerabilities through public GitHub issues.

Instead, report vulnerabilities via either:
1. **GitHub Private Vulnerability Reporting** on [`naditu-org/ontology-mcp`](https://github.com/naditu-org/ontology-mcp/security/advisories/new), or
2. Emailing the security team via the contact channels documented at **[naditu.com/security](https://naditu.com/security)**.

We acknowledge receipt within 48 hours and coordinate disclosure once a fix is verified.
