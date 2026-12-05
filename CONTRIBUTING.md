# Contributing to `ontoloji-mcp`

Thank you for contributing to **`ontoloji-mcp`** — the open Model Context Protocol server for **[Ontoloji.org](https://ontoloji.org/en)**.

## Design Principles

1. **Zero Runtime Dependencies**: Keep `dependencies` in `package.json` empty. Use built-in Node.js `>=20.0.0` APIs only.
2. **Offline Introspection Parity**: `MCP_TOOLS` and `MCP_RESOURCES` in [`bin/ontoloji-mcp.mjs`](./bin/ontoloji-mcp.mjs) must stay in 1:1 parity with `https://ontoloji.org/mcp` so offline MCP inspectors and container sandboxes receive accurate schemas without network egress.
3. **Strict `stdio` Hygiene**: Never write diagnostic logs to `stdout` in `stdio` mode; write JSON-RPC 2.0 messages to `stdout` and diagnostics strictly to `stderr`.

## Running Tests Locally

```bash
node --version   # >= 20.0.0
npm test
```

## Submitting Changes

1. Fork the repository and create a focused feature or fix branch.
2. Ensure `npm test` passes with zero warnings or failures.
3. Open a Pull Request describing the protocol or documentation change clearly.

## Licensing

By contributing code to this repository, you agree that your code contributions will be licensed under the **MIT License** ([`LICENSE`](./LICENSE)). Reference corpus content served from `https://ontoloji.org` is licensed under **CC BY 4.0**.
