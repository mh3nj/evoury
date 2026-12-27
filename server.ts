import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer as createViteServer } from "vite";
import { EVOURY_VERSION, MCP_PROTOCOL_VERSION } from "./src/lib/version";
import { EVOURY_MCP_TOOLS } from "./src/lib/mcp-tools";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === "production";

const ALLOWED_CLOUD_HOSTS = new Set([
  "api.openai.com",
  "api.anthropic.com",
  "generativelanguage.googleapis.com",
  "api.x.ai",
  "api.deepseek.com",
  "openrouter.ai",
  "api.groq.com",
  "api.mistral.ai",
  "api.together.xyz",
]);

function isBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (
    h === "localhost" ||
    h === "127.0.0.1" ||
    h === "::1" ||
    h === "0.0.0.0" ||
    h === "169.254.169.254" ||
    h.endsWith(".local") ||
    h.endsWith(".internal")
  ) {
    return true;
  }
  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

function validateCloudEndpoint(rawUrl: string): { ok: true; url: URL } | { ok: false; error: string } {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") {
      return { ok: false, error: "Server proxy only allows HTTPS endpoints. Connect to local LLMs directly from the desktop app or browser." };
    }
    if (isBlockedHost(parsed.hostname)) {
      return { ok: false, error: "Blocked private or loopback host on the server proxy." };
    }
    if (!ALLOWED_CLOUD_HOSTS.has(parsed.hostname.toLowerCase())) {
      return { ok: false, error: `Host "${parsed.hostname}" is not on the server proxy allowlist.` };
    }
    return { ok: true, url: parsed };
  } catch {
    return { ok: false, error: "Invalid endpoint URL." };
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      name: "Evoury",
      version: EVOURY_VERSION,
      mcpProtocol: MCP_PROTOCOL_VERSION,
      toolsCount: EVOURY_MCP_TOOLS.length,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.get("/api/mcp/tools", (_req, res) => {
    res.json({
      protocolVersion: MCP_PROTOCOL_VERSION,
      server: { name: "evoury-mcp", version: EVOURY_VERSION },
      tools: EVOURY_MCP_TOOLS,
    });
  });

  app.post("/api/mcp", (req, res) => {
    const { jsonrpc, id, method, params } = req.body ?? {};
    if (jsonrpc !== "2.0" || typeof method !== "string") {
      res.status(400).json({
        jsonrpc: "2.0",
        id: id ?? null,
        error: { code: -32600, message: "Invalid JSON-RPC 2.0 request" },
      });
      return;
    }

    if (method === "initialize") {
      res.json({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: MCP_PROTOCOL_VERSION,
          serverInfo: { name: "evoury-mcp", version: EVOURY_VERSION },
          capabilities: { tools: { listChanged: false }, resources: { listChanged: false } },
        },
      });
      return;
    }

    if (method === "tools/list") {
      res.json({
        jsonrpc: "2.0",
        id,
        result: {
          tools: EVOURY_MCP_TOOLS.map((t) => ({
            name: t.name,
            description: t.description,
            inputSchema: t.inputSchema,
          })),
        },
      });
      return;
    }

    if (method === "resources/list") {
      res.json({
        jsonrpc: "2.0",
        id,
        result: {
          resources: [
            {
              uri: "evoury://library/stats",
              name: "Evoury Library Stats",
              mimeType: "application/json",
            },
            {
              uri: "evoury://docs/cli-mcp",
              name: "Evoury CLI and MCP Specification",
              mimeType: "text/markdown",
            },
          ],
        },
      });
      return;
    }

    if (method === "tools/call") {
      const toolName = String(params?.name ?? "");
      const exists = EVOURY_MCP_TOOLS.some((t) => t.name === toolName);
      if (!exists) {
        res.status(404).json({
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: `Unknown tool: ${toolName}` },
        });
        return;
      }
      res.json({
        jsonrpc: "2.0",
        id,
        result: {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                ok: true,
                note: "HTTP MCP schema validated. For live SQLite catalog mutations, run mcp/evoury-mcp.mjs --stdio or enable the desktop Rust MCP bridge.",
                tool: toolName,
                arguments: params?.arguments ?? {},
              }),
            },
          ],
        },
      });
      return;
    }

    res.status(404).json({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  });

  app.post("/api/ai/chat", async (req, res) => {
    const body = req.body ?? {};
    const providerId = String(body.providerId ?? "");
    const protocol = body.protocol === "anthropic" ? "anthropic" : "openai_compatible";
    const endpoint = String(body.endpoint ?? "");
    const payload = body.payload;
    let apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";

    if (!endpoint || !payload || typeof payload !== "object") {
      res.status(400).json({ error: "Missing endpoint or payload." });
      return;
    }

    const check = validateCloudEndpoint(endpoint);
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }

    if (!apiKey && providerId === "gemini" && process.env.GEMINI_API_KEY) {
      apiKey = process.env.GEMINI_API_KEY;
    }

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    if (protocol === "anthropic") {
      if (apiKey) headers["x-api-key"] = apiKey;
      headers["anthropic-version"] = "2023-06-01";
    } else if (apiKey) {
      headers["Authorization"] = `Bearer ${apiKey}`;
    }

    if (providerId === "openrouter") {
      headers["HTTP-Referer"] = process.env.APP_URL || "https://dahgan.com";
      headers["X-Title"] = `Evoury v${EVOURY_VERSION}`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45_000);

    try {
      const upstream = await fetch(check.url.toString(), {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const text = await upstream.text();
      let json: unknown = null;
      try {
        json = JSON.parse(text);
      } catch {
        json = { raw: text };
      }

      res.status(upstream.status).json(json);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Upstream request failed.";
      res.status(502).json({ error: message });
    } finally {
      clearTimeout(timer);
    }
  });

  if (IS_PROD) {
    const distDir = path.join(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Evoury v${EVOURY_VERSION} server listening on http://localhost:${PORT}`);
  });
}

void startServer();
