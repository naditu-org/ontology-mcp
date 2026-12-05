import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import readline from 'node:readline';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const BIN_PATH = fileURLToPath(new URL('../bin/ontoloji-mcp.mjs', import.meta.url));

describe('ontoloji-mcp stdio server', () => {
  let mockServer;
  let mockUrl;
  let child;
  let rl;
  const pending = new Map();

  before(async () => {
    mockServer = http.createServer(async (req, res) => {
      const chunks = [];
      for await (const chunk of req) {
        chunks.push(chunk);
      }
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));

      if (body.method === 'tools/call') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            jsonrpc: '2.0',
            id: body.id,
            result: {
              content: [
                {
                  type: 'text',
                  text: `Mock result for ${body.params.name}: ${JSON.stringify(body.params.arguments || {})}`,
                },
              ],
            },
          }),
        );
        return;
      }

      if (body.method === 'resources/read') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            jsonrpc: '2.0',
            id: body.id,
            result: {
              contents: [
                {
                  uri: body.params.uri,
                  mimeType: 'text/markdown',
                  text: `# Ontoloji.org Resource (${body.params.uri})`,
                },
              ],
            },
          }),
        );
        return;
      }

      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unexpected upstream call' }));
    });

    await new Promise((resolve) => {
      mockServer.listen(0, '127.0.0.1', () => {
        const address = mockServer.address();
        mockUrl = `http://127.0.0.1:${address.port}/mcp`;
        resolve();
      });
    });

    child = spawn(process.execPath, [BIN_PATH], {
      env: { ...process.env, ONTOLOJI_MCP_URL: mockUrl },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    rl = readline.createInterface({ input: child.stdout });
    rl.on('line', (line) => {
      const msg = JSON.parse(line);
      const resolver = pending.get(msg.id);
      if (resolver) {
        pending.delete(msg.id);
        resolver(msg);
      }
    });
  });

  after(async () => {
    if (rl) rl.close();
    if (child) child.kill();
    if (mockServer) {
      await new Promise((resolve) => mockServer.close(resolve));
    }
  });

  function sendRpc(id, method, params) {
    return new Promise((resolve) => {
      pending.set(id, resolve);
      child.stdin.write(
        `${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`,
      );
    });
  }

  it('negotiates initialize and ignores notifications/initialized', async () => {
    const res = await sendRpc(1, 'initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'test-client', version: '1.0.0' },
    });

    assert.equal(res.jsonrpc, '2.0');
    assert.equal(res.result.protocolVersion, '2025-06-18');
    assert.equal(res.result.serverInfo.name, 'ontoloji-mcp');
    assert.equal(res.result.serverInfo.version, '1.0.2');

    // Notification must not emit a response or break subsequent requests
    child.stdin.write(
      `${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`,
    );

    const pingRes = await sendRpc(2, 'ping', {});
    assert.deepEqual(pingRes.result, {});
  });

  it('returns all 4 read-only ontology tools offline via tools/list', async () => {
    const res = await sendRpc(3, 'tools/list', {});
    assert.equal(res.result.tools.length, 4);
    const names = res.result.tools.map((t) => t.name);
    assert.deepEqual(names, [
      'search_ontology_reference',
      'get_glossary_term',
      'get_architecture_guide',
      'list_ontology_catalog',
    ]);
    for (const tool of res.result.tools) {
      assert.equal(tool.annotations.readOnlyHint, true);
      assert.equal(tool.annotations.destructiveHint, false);
    }
  });

  it('returns all 6 bilingual ontoloji:// resources via resources/list', async () => {
    const res = await sendRpc(4, 'resources/list', {});
    assert.equal(res.result.resources.length, 6);
    assert.ok(
      res.result.resources.some((r) => r.uri === 'ontoloji://glossary/en'),
    );
    assert.ok(
      res.result.resources.some((r) => r.uri === 'ontoloji://guides/tr'),
    );
  });

  it('forwards valid tools/call and resources/read to upstream MCP endpoint', async () => {
    const callRes = await sendRpc(5, 'tools/call', {
      name: 'search_ontology_reference',
      arguments: { query: 'chasm trap', locale: 'en' },
    });
    assert.match(
      callRes.result.content[0].text,
      /Mock result for search_ontology_reference/,
    );

    const readRes = await sendRpc(6, 'resources/read', {
      uri: 'ontoloji://llms/en',
    });
    assert.equal(readRes.result.contents[0].uri, 'ontoloji://llms/en');
    assert.match(readRes.result.contents[0].text, /Ontoloji\.org Resource/);
  });

  it('returns -32602 for unknown tool and -32601 for unknown method', async () => {
    const badTool = await sendRpc(7, 'tools/call', {
      name: 'drop_database',
      arguments: {},
    });
    assert.equal(badTool.error.code, -32602);

    const badMethod = await sendRpc(8, 'unknown/method', {});
    assert.equal(badMethod.error.code, -32601);
  });
});
