#!/usr/bin/env node
import fs from 'node:fs';
import http from 'node:http';
import readline from 'node:readline';
import { pathToFileURL } from 'node:url';

const SERVER_NAME = 'ontology-mcp';
const SERVER_VERSION = '1.0.7';
export const DEFAULT_UPSTREAM_URL = 'https://ontoloji.org/mcp';
export const DEFAULT_FALLBACK_UPSTREAM_URL = 'https://naditu.com/api/ontology-mcp';
const FAILOVER_STICKY_TTL_MS = 5 * 60 * 1000;
const PRIMARY_PROBE_MAX_TIMEOUT_MS = 4000;
const stickyFallbackUntil = new Map();
const DEFAULT_PROTOCOL_VERSION = '2025-06-18';
const SUPPORTED_PROTOCOL_VERSIONS = new Set([
  '2025-06-18',
  '2025-03-26',
  '2024-11-05',
]);

const SERVER_INSTRUCTIONS =
  'Bilingual (EN/TR) CC BY 4.0 Enterprise AI Ontology Reference, 35-term DefinedTerm glossary, and 37 ERP/CRM/MES/MCP architecture guides from https://ontoloji.org.';

export const MCP_TOOLS = [
  {
    name: 'search_ontology_reference',
    title: 'Search Enterprise AI Ontology Reference',
    description:
      'Searches all English and Turkish glossary terms (35x2) and architecture guides (37x2) on Ontoloji.org across titles, descriptions, AEO search aliases, categories, definitions, failure modes, tables, technical FAQs, and sections. Returns ranked Markdown results with canonical URLs and CC BY 4.0 citations.',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description:
            'Search keywords or technical question (e.g., "MCP gateway vs ontology", "harness unhobbling", "async MCP tasks", "ActionType", "declared-action-type", "chasm trap", "ORD_HDR.STAT", "Logo Tiger").',
        },
        locale: {
          type: 'string',
          enum: ['en', 'tr', 'all'],
          default: 'all',
          description: 'Filter results by language ("en", "tr", or "all").',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 25,
          default: 8,
          description:
            'Maximum number of ranked results to return (1-25, default 8).',
        },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_glossary_term',
    title: 'Get Ontology Glossary Term',
    description:
      'Returns the full glossary entry for any of the 35 Enterprise AI Ontology & MCP concepts (formal definition, AEO key facts & aliases, technical explanation, SQL/ERP failure example without an ontology, executable ontology contract solution, FAQs, related slugs, and canonical URL).',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: 'object',
      properties: {
        slug: {
          type: 'string',
          description:
            'Glossary term slug (e.g., "enterprise-business-ontology", "databricks-unity-ontology", "claude-opus-5-6-and-sonnet-5-6", "anthropic-rattle-and-antt", "harness-unhobbling", "agent-verification-layer", "openai-mcpfs", "kurumsal-is-ontolojisi").',
        },
        locale: {
          type: 'string',
          enum: ['en', 'tr'],
          description:
            'Preferred language ("en" or "tr"). Automatically resolves counterpart slugs when specified.',
        },
      },
      required: ['slug'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_architecture_guide',
    title: 'Get Enterprise Ontology Architecture Guide',
    description:
      'Returns the complete text of any of the 37 architecture guides in clean Markdown, including executive takeaways, all sections, GFM comparison tables, code/topology blocks, technical FAQs, and canonical CC BY 4.0 URL.',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: 'object',
      properties: {
        slug: {
          type: 'string',
          description:
            'Architecture guide slug (e.g., "mcp-gateway-vs-enterprise-ai-ontology-architecture", "how-to-use-ontology-in-enterprise-ai").',
        },
        locale: {
          type: 'string',
          enum: ['en', 'tr'],
          description:
            'Preferred language ("en" or "tr"). Automatically resolves counterpart slugs when specified.',
        },
      },
      required: ['slug'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_ontology_catalog',
    title: 'List Full Ontology Glossary & Guide Catalog',
    description:
      'Lists all 35 glossary slugs and all 37 architecture guide slugs with one-line summaries and canonical URLs so an AI agent can browse the entire Ontoloji.org reference.',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: 'object',
      properties: {
        locale: {
          type: 'string',
          enum: ['en', 'tr'],
          default: 'en',
          description: 'Catalog language ("en" default, or "tr").',
        },
      },
      additionalProperties: false,
    },
  },
];

export const MCP_RESOURCES = [
  {
    uri: 'ontoloji://llms/en',
    name: 'Ontoloji.org English LLM Index (/en/llms.txt)',
    description:
      'Structured English index of core pillar pages, 37 engineering guides, and 35 glossary terms.',
    mimeType: 'text/markdown',
  },
  {
    uri: 'ontoloji://llms/tr',
    name: 'Ontoloji.org Turkish LLM Index (/llms.txt)',
    description:
      'Türkçe temel başvuru sayfaları, 37 mimari rehber ve 35 kurumsal ontoloji terimi dizini.',
    mimeType: 'text/markdown',
  },
  {
    uri: 'ontoloji://glossary/en',
    name: 'Enterprise AI Ontology & MCP Glossary (35 Terms, EN)',
    description:
      'Complete Markdown corpus of all 35 English DefinedTerm entries with ERP failure modes and schema contracts.',
    mimeType: 'text/markdown',
  },
  {
    uri: 'ontoloji://glossary/tr',
    name: 'Kurumsal İş Ontolojisi Sözlüğü (35 Terim, TR)',
    description:
      'Tüm 35 Türkçe kurumsal ontoloji ve MCP sözlük maddesinin tam Markdown metni.',
    mimeType: 'text/markdown',
  },
  {
    uri: 'ontoloji://guides/en',
    name: 'Enterprise AI Ontology Architecture Guides (37 Guides, EN)',
    description:
      'Complete Markdown corpus of all 37 English engineering guides including tables, topologies, and FAQs.',
    mimeType: 'text/markdown',
  },
  {
    uri: 'ontoloji://guides/tr',
    name: 'Kurumsal İş Ontolojisi Mimari Rehberleri (37 Rehber, TR)',
    description:
      'Tüm 37 Türkçe kurumsal yapay zekâ ve ERP ontolojisi mimari rehberinin tam Markdown metni.',
    mimeType: 'text/markdown',
  },
];

export const MCP_RESOURCE_TEMPLATES = [
  {
    uriTemplate: 'ontoloji://glossary/{locale}/{slug}',
    name: 'Individual Ontology Glossary Term',
    description:
      'Direct Markdown specification for any single Enterprise AI Ontology or MCP glossary term (locale: "en" or "tr", e.g., ontoloji://glossary/en/harness-unhobbling).',
    mimeType: 'text/markdown',
  },
  {
    uriTemplate: 'ontoloji://guides/{locale}/{slug}',
    name: 'Individual Enterprise Ontology Architecture Guide',
    description:
      'Direct Markdown text for any single Enterprise AI Ontology, ERP, or MCP architecture guide (locale: "en" or "tr", e.g., ontoloji://guides/en/mcp-gateway-vs-enterprise-ai-ontology-architecture).',
    mimeType: 'text/markdown',
  },
];

const RESOURCE_TEMPLATE_URI_RE =
  /^ontoloji:\/\/(?:glossary|guides)\/(?:en|tr)\/[a-z0-9-]+$/;

function isValidResourceUri(uri) {
  return (
    MCP_RESOURCES.some((r) => r.uri === uri) ||
    RESOURCE_TEMPLATE_URI_RE.test(uri)
  );
}

function jsonRpcResult(id, result) {
  return {
    jsonrpc: '2.0',
    id,
    result,
  };
}

function jsonRpcError(id, code, message, data) {
  const err = { code, message };
  if (data !== undefined) {
    err.data = data;
  }
  return {
    jsonrpc: '2.0',
    id: id ?? null,
    error: err,
  };
}

export function resolveFallbackUrl(upstreamUrl, explicitFallback) {
  const raw =
    explicitFallback !== undefined
      ? explicitFallback
      : process.env.ONTOLOJI_MCP_FALLBACK_URL !== undefined
        ? process.env.ONTOLOJI_MCP_FALLBACK_URL
        : upstreamUrl === DEFAULT_UPSTREAM_URL
          ? DEFAULT_FALLBACK_UPSTREAM_URL
          : '';

  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed || trimmed === 'none' || trimmed === 'false' || trimmed === upstreamUrl) {
    return null;
  }
  return trimmed;
}

async function attemptSingleUpstream(url, attemptTimeoutMs, reqObj) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), attemptTimeoutMs);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'User-Agent': `${SERVER_NAME}/${SERVER_VERSION}`,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: reqObj.id,
        method: reqObj.method,
        params: reqObj.params ?? {},
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const retryable = response.status >= 500 || response.status === 403 || response.status === 429;
      return {
        ok: false,
        retryable,
        reason: `HTTP ${response.status}`,
      };
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      return {
        ok: false,
        retryable: true,
        reason: 'Invalid JSON-RPC payload returned from upstream endpoint',
      };
    }

    if (payload && typeof payload === 'object' && 'jsonrpc' in payload) {
      return {
        ok: true,
        response: {
          ...payload,
          id: reqObj.id,
        },
      };
    }

    return {
      ok: false,
      retryable: true,
      reason: 'Invalid JSON-RPC payload returned from upstream endpoint',
    };
  } catch (error) {
    const causeCode =
      error && typeof error === 'object' && 'cause' in error && error.cause && typeof error.cause === 'object' && 'code' in error.cause
        ? ` (${error.cause.code})`
        : '';
    const reason = `${error instanceof Error ? error.message : String(error)}${causeCode}`;
    return {
      ok: false,
      retryable: true,
      reason,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function forwardToUpstream(upstreamUrl, fallbackUrl, timeoutMs, reqObj) {
  if (!fallbackUrl) {
    const single = await attemptSingleUpstream(upstreamUrl, timeoutMs, reqObj);
    if (single.ok) {
      return single.response;
    }
    const errMsg = `Failed to reach upstream Ontoloji.org MCP endpoint (${upstreamUrl}): ${single.reason}`;
    if (reqObj.method === 'tools/call') {
      return jsonRpcResult(reqObj.id, {
        isError: true,
        content: [{ type: 'text', text: errMsg }],
      });
    }
    return jsonRpcError(reqObj.id, -32603, errMsg);
  }

  const pairKey = `${upstreamUrl}|${fallbackUrl}`;
  const now = Date.now();
  const preferFallback = now < (stickyFallbackUntil.get(pairKey) || 0);
  const candidates = preferFallback
    ? [
        { url: fallbackUrl, timeout: timeoutMs, isFallback: true },
        { url: upstreamUrl, timeout: timeoutMs, isFallback: false },
      ]
    : [
        { url: upstreamUrl, timeout: Math.min(timeoutMs, PRIMARY_PROBE_MAX_TIMEOUT_MS), isFallback: false },
        { url: fallbackUrl, timeout: timeoutMs, isFallback: true },
      ];

  const failures = [];
  for (let i = 0; i < candidates.length; i += 1) {
    const candidate = candidates[i];
    const outcome = await attemptSingleUpstream(candidate.url, candidate.timeout, reqObj);
    if (outcome.ok) {
      if (candidate.isFallback) {
        stickyFallbackUntil.set(pairKey, Date.now() + FAILOVER_STICKY_TTL_MS);
      } else {
        stickyFallbackUntil.delete(pairKey);
      }
      return outcome.response;
    }
    failures.push(`${candidate.url} -> ${outcome.reason}`);
    if (!outcome.retryable) {
      break;
    }
  }

  const combinedMsg = `Failed to reach upstream Ontoloji.org MCP endpoints (${failures.join(', ')})`;
  if (reqObj.method === 'tools/call') {
    return jsonRpcResult(reqObj.id, {
      isError: true,
      content: [{ type: 'text', text: combinedMsg }],
    });
  }
  return jsonRpcError(reqObj.id, -32603, combinedMsg);
}

export async function handleJsonRpcMessage(message, options = {}) {
  const upstreamUrl =
    options.upstreamUrl ||
    process.env.ONTOLOJI_MCP_URL ||
    DEFAULT_UPSTREAM_URL;
  const fallbackUrl = resolveFallbackUrl(upstreamUrl, options.fallbackUrl);
  const timeoutMs = Number(
    options.timeoutMs || process.env.ONTOLOJI_MCP_TIMEOUT_MS || 15000,
  );

  if (Array.isArray(message)) {
    if (message.length === 0) {
      return jsonRpcError(null, -32600, 'Invalid Request: empty batch');
    }
    const responses = [];
    for (const item of message) {
      const res = await handleSingleRequest(item, upstreamUrl, fallbackUrl, timeoutMs);
      if (res !== null) {
        responses.push(res);
      }
    }
    return responses.length > 0 ? responses : null;
  }

  return handleSingleRequest(message, upstreamUrl, fallbackUrl, timeoutMs);
}

async function handleSingleRequest(req, upstreamUrl, fallbackUrl, timeoutMs) {
  if (!req || typeof req !== 'object' || req.jsonrpc !== '2.0' || typeof req.method !== 'string') {
    const id =
      req && typeof req === 'object' && (typeof req.id === 'string' || typeof req.id === 'number')
        ? req.id
        : null;
    return jsonRpcError(id, -32600, 'Invalid JSON-RPC 2.0 request');
  }

  const isNotification = req.id === undefined;
  if (isNotification) {
    return null;
  }

  const id = typeof req.id === 'string' || typeof req.id === 'number' ? req.id : null;
  const params = req.params && typeof req.params === 'object' ? req.params : {};

  switch (req.method) {
    case 'initialize': {
      const requestedVersion =
        typeof params.protocolVersion === 'string' ? params.protocolVersion : '';
      const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.has(requestedVersion)
        ? requestedVersion
        : DEFAULT_PROTOCOL_VERSION;
      return jsonRpcResult(id, {
        protocolVersion,
        capabilities: {
          tools: { listChanged: false },
          resources: { subscribe: false, listChanged: false },
        },
        serverInfo: {
          name: SERVER_NAME,
          version: SERVER_VERSION,
        },
        instructions: SERVER_INSTRUCTIONS,
      });
    }

    case 'ping':
      return jsonRpcResult(id, {});

    case 'tools/list':
      return jsonRpcResult(id, { tools: MCP_TOOLS });

    case 'resources/list':
      return jsonRpcResult(id, { resources: MCP_RESOURCES });

    case 'resources/templates/list':
      return jsonRpcResult(id, { resourceTemplates: MCP_RESOURCE_TEMPLATES });

    case 'prompts/list':
      return jsonRpcResult(id, { prompts: [] });

    case 'tools/call': {
      const toolName = typeof params.name === 'string' ? params.name : '';
      if (!MCP_TOOLS.some((t) => t.name === toolName)) {
        return jsonRpcError(id, -32602, `Unknown tool: ${toolName}`);
      }
      return forwardToUpstream(upstreamUrl, fallbackUrl, timeoutMs, { ...req, id });
    }

    case 'resources/read': {
      const uri = typeof params.uri === 'string' ? params.uri : '';
      if (!isValidResourceUri(uri)) {
        return jsonRpcError(id, -32602, `Unknown resource URI: ${uri}`);
      }
      return forwardToUpstream(upstreamUrl, fallbackUrl, timeoutMs, { ...req, id });
    }

    default:
      return jsonRpcError(id, -32601, `Method not found: ${req.method}`);
  }
}

function parseCliArgs(argv) {
  const config = {
    mode: 'stdio',
    port: Number(process.env.PORT || 3100),
    upstreamUrl: process.env.ONTOLOJI_MCP_URL || DEFAULT_UPSTREAM_URL,
    fallbackUrl: undefined,
    help: false,
    version: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      config.help = true;
    } else if (arg === '--version' || arg === '-v') {
      config.version = true;
    } else if (arg === '--http') {
      config.mode = 'http';
    } else if (arg === '--port' && argv[i + 1]) {
      config.port = Number(argv[i + 1]);
      i += 1;
    } else if (arg.startsWith('--port=')) {
      config.port = Number(arg.slice('--port='.length));
    } else if (arg === '--url' && argv[i + 1]) {
      config.upstreamUrl = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--url=')) {
      config.upstreamUrl = arg.slice('--url='.length);
    } else if (arg === '--fallback-url' && argv[i + 1]) {
      config.fallbackUrl = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--fallback-url=')) {
      config.fallbackUrl = arg.slice('--fallback-url='.length);
    }
  }

  return config;
}

function startStdioServer(config) {
  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });

  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return;
    }

    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      process.stdout.write(
        `${JSON.stringify(jsonRpcError(null, -32700, 'Parse error'))}\n`,
      );
      return;
    }

    const response = await handleJsonRpcMessage(parsed, {
      upstreamUrl: config.upstreamUrl,
      fallbackUrl: config.fallbackUrl,
    });
    if (response !== null) {
      process.stdout.write(`${JSON.stringify(response)}\n`);
    }
  });

  rl.on('close', () => {
    process.exit(0);
  });
}

function startHttpServer(config) {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers':
      'Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version',
  };

  const server = http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, corsHeaders);
      res.end();
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (url.pathname !== '/mcp' && url.pathname !== '/') {
      res.writeHead(404, { ...corsHeaders, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Not Found' }));
      return;
    }

    if (req.method === 'GET') {
      res.writeHead(200, { ...corsHeaders, 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          name: SERVER_NAME,
          version: SERVER_VERSION,
          transport: 'streamable-http',
          upstream: config.upstreamUrl,
          fallbackUpstream: resolveFallbackUrl(config.upstreamUrl, config.fallbackUrl),
          tools: MCP_TOOLS.map((t) => t.name),
          resources: MCP_RESOURCES.map((r) => r.uri),
          resourceTemplates: MCP_RESOURCE_TEMPLATES.map((t) => t.uriTemplate),
        }),
      );
      return;
    }

    if (req.method !== 'POST') {
      res.writeHead(405, { ...corsHeaders, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Method Not Allowed' }));
      return;
    }

    const chunks = [];
    for await (const chunk of req) {
      chunks.push(chunk);
    }
    const rawBody = Buffer.concat(chunks).toString('utf8');

    let parsed;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      res.writeHead(400, { ...corsHeaders, 'Content-Type': 'application/json' });
      res.end(JSON.stringify(jsonRpcError(null, -32700, 'Parse error')));
      return;
    }

    const response = await handleJsonRpcMessage(parsed, {
      upstreamUrl: config.upstreamUrl,
      fallbackUrl: config.fallbackUrl,
    });

    if (response === null) {
      res.writeHead(202, corsHeaders);
      res.end();
      return;
    }

    res.writeHead(200, { ...corsHeaders, 'Content-Type': 'application/json' });
    res.end(JSON.stringify(response));
  });

  server.listen(config.port, '127.0.0.1', () => {
    process.stderr.write(
      `[${SERVER_NAME}] Streamable HTTP MCP server listening on http://127.0.0.1:${config.port}/mcp (upstream: ${config.upstreamUrl})\n`,
    );
  });
}

const isDirectRun = (() => {
  if (!process.argv[1]) return false;
  try {
    return import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href;
  } catch {
    return true;
  }
})();

if (isDirectRun) {
  const config = parseCliArgs(process.argv.slice(2));
  if (config.version) {
    process.stdout.write(`${SERVER_VERSION}\n`);
    process.exit(0);
  }
  if (config.help) {
    process.stdout.write(
      [
        `${SERVER_NAME} v${SERVER_VERSION}`,
        'Model Context Protocol (MCP) server for Ontoloji.org (CC BY 4.0 Enterprise AI Ontology Reference).',
        '',
        'Usage:',
        '  ontology-mcp                 Start MCP server over stdio (default)',
        '  ontology-mcp --http          Start Streamable HTTP server on 127.0.0.1:3100/mcp',
        '  ontology-mcp --port 3200     Custom port for --http mode',
        '  ontology-mcp --url <url>           Override upstream MCP URL (default: https://ontoloji.org/mcp)',
        '  ontology-mcp --fallback-url <url>  Override corporate-firewall failover URL (default: https://naditu.com/api/ontology-mcp)',
        '  ontology-mcp --version             Print version',
        '  ontology-mcp --help                Print help',
        '',
      ].join('\n'),
    );
    process.exit(0);
  }

  if (config.mode === 'http') {
    startHttpServer(config);
  } else {
    startStdioServer(config);
  }
}
