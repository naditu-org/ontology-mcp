import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import readline from 'node:readline';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_FALLBACK_UPSTREAM_URL,
  DEFAULT_UPSTREAM_URL,
  handleJsonRpcMessage,
  resolveFallbackUrl,
} from '../bin/ontology-mcp.mjs';

const BIN_PATH = fileURLToPath(new URL('../bin/ontology-mcp.mjs', import.meta.url));

describe('ontology-mcp stdio server', () => {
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
    assert.equal(res.result.serverInfo.name, 'ontology-mcp');
    assert.equal(res.result.serverInfo.version, '1.0.6');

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

  it('returns both bilingual URI templates via resources/templates/list', async () => {
    const res = await sendRpc(41, 'resources/templates/list', {});
    assert.equal(res.result.resourceTemplates.length, 2);
    assert.ok(
      res.result.resourceTemplates.some(
        (t) => t.uriTemplate === 'ontoloji://glossary/{locale}/{slug}',
      ),
    );
    assert.ok(
      res.result.resourceTemplates.some(
        (t) => t.uriTemplate === 'ontoloji://guides/{locale}/{slug}',
      ),
    );
  });

  it('forwards valid tools/call and resources/read (static & templated) to upstream MCP endpoint', async () => {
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

    const templatedReadRes = await sendRpc(61, 'resources/read', {
      uri: 'ontoloji://glossary/en/harness-unhobbling',
    });
    assert.equal(
      templatedReadRes.result.contents[0].uri,
      'ontoloji://glossary/en/harness-unhobbling',
    );
    assert.match(
      templatedReadRes.result.contents[0].text,
      /Ontoloji\.org Resource/,
    );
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

describe('corporate-firewall automatic failover (v1.0.5)', () => {
  let resetServer;
  let resetUrl;
  let resetHits = 0;
  let fallbackServer;
  let fallbackUrl;
  let fallbackHits = 0;

  before(async () => {
    resetServer = net.createServer((socket) => {
      resetHits += 1;
      socket.destroy();
    });

    await new Promise((resolve) => {
      resetServer.listen(0, '127.0.0.1', () => {
        resetUrl = `http://127.0.0.1:${resetServer.address().port}/mcp`;
        resolve();
      });
    });

    fallbackServer = http.createServer(async (req, res) => {
      fallbackHits += 1;
      const chunks = [];
      for await (const chunk of req) {
        chunks.push(chunk);
      }
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          jsonrpc: '2.0',
          id: body.id,
          result: {
            content: [
              {
                type: 'text',
                text: `Failover answered ${body.method}`,
              },
            ],
          },
        }),
      );
    });

    await new Promise((resolve) => {
      fallbackServer.listen(0, '127.0.0.1', () => {
        fallbackUrl = `http://127.0.0.1:${fallbackServer.address().port}/api/ontology-mcp`;
        resolve();
      });
    });
  });

  after(async () => {
    if (resetServer) await new Promise((resolve) => resetServer.close(resolve));
    if (fallbackServer) await new Promise((resolve) => fallbackServer.close(resolve));
  });

  it('attaches default naditu.com failover URL only to default ontoloji.org primary', () => {
    assert.equal(resolveFallbackUrl(DEFAULT_UPSTREAM_URL, undefined), DEFAULT_FALLBACK_UPSTREAM_URL);
    assert.equal(resolveFallbackUrl('http://127.0.0.1:9999/mcp', undefined), null);
    assert.equal(resolveFallbackUrl(DEFAULT_UPSTREAM_URL, 'none'), null);
  });

  it('automatically fails over on TCP reset and memoizes healthy fallback', async () => {
    const first = await handleJsonRpcMessage(
      {
        jsonrpc: '2.0',
        id: 101,
        method: 'tools/call',
        params: {
          name: 'search_ontology_reference',
          arguments: { query: 'enterprise ontology' },
        },
      },
      { upstreamUrl: resetUrl, fallbackUrl, timeoutMs: 2000 },
    );

    assert.equal(first.id, 101);
    assert.equal(first.result.content[0].text, 'Failover answered tools/call');
    assert.equal(resetHits, 1);
    assert.equal(fallbackHits, 1);

    // Second call within sticky window goes straight to fallback without hitting resetting primary
    const second = await handleJsonRpcMessage(
      {
        jsonrpc: '2.0',
        id: 102,
        method: 'tools/call',
        params: {
          name: 'list_ontology_catalog',
          arguments: { locale: 'en' },
        },
      },
      { upstreamUrl: resetUrl, fallbackUrl, timeoutMs: 2000 },
    );

    assert.equal(second.id, 102);
    assert.equal(second.result.content[0].text, 'Failover answered tools/call');
    assert.equal(resetHits, 1);
    assert.equal(fallbackHits, 2);
  });
});
