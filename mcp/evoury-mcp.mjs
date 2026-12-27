#!/usr/bin/env node
/**
 * Evoury v2.0.0 MCP Server (stdio JSON-RPC 2.0)
 * Exposes all 18 Evoury catalog, curation, notes, tasks, and Kaelovun tools
 * to compatible desktop and local AI clients without external dependencies.
 */

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

const VERSION = "2.0.0";
const PROTOCOL_VERSION = "2024-11-05";

const TOOLS = [
  {
    name: "evoury_get_library_stats",
    description: "Return total package count, storage bytes, integrity breakdown, favorites, notes, and task counts.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "evoury_search_assets",
    description: "Search asset names, tags, folders, and embedded archive file manifests.",
    inputSchema: {
      type: "object",
      properties: { query: { type: "string" }, limit: { type: "number" } },
      required: ["query"],
    },
  },
  {
    name: "evoury_list_assets",
    description: "List assets with pagination.",
    inputSchema: {
      type: "object",
      properties: { page: { type: "number" }, pageSize: { type: "number" }, includeTrashed: { type: "boolean" } },
    },
  },
  {
    name: "evoury_get_asset",
    description: "Inspect full details for one asset by ID or name.",
    inputSchema: {
      type: "object",
      properties: { assetIdOrName: { type: "string" } },
      required: ["assetIdOrName"],
    },
  },
  {
    name: "evoury_update_asset_tags",
    description: "Add a tag to one or more assets.",
    inputSchema: {
      type: "object",
      properties: { assetIds: { type: "array", items: { type: "string" } }, tag: { type: "string" } },
      required: ["assetIds", "tag"],
    },
  },
  {
    name: "evoury_set_asset_rating",
    description: "Set star rating (0 to 5) on an asset.",
    inputSchema: {
      type: "object",
      properties: { assetId: { type: "string" }, rating: { type: "number", minimum: 0, maximum: 5 } },
      required: ["assetId", "rating"],
    },
  },
  {
    name: "evoury_toggle_favorite",
    description: "Toggle favorite status for an asset.",
    inputSchema: {
      type: "object",
      properties: { assetId: { type: "string" } },
      required: ["assetId"],
    },
  },
  {
    name: "evoury_rename_asset",
    description: "Rename an asset package.",
    inputSchema: {
      type: "object",
      properties: { assetId: { type: "string" }, newName: { type: "string" } },
      required: ["assetId", "newName"],
    },
  },
  {
    name: "evoury_stack_versions",
    description: "Stack two assets together as version slides on one card.",
    inputSchema: {
      type: "object",
      properties: { sourceId: { type: "string" }, targetId: { type: "string" } },
      required: ["sourceId", "targetId"],
    },
  },
  {
    name: "evoury_find_duplicates",
    description: "Detect exact CRC duplicates across the catalog.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "evoury_verify_integrity",
    description: "Report integrity verification status for all or selected asset IDs.",
    inputSchema: {
      type: "object",
      properties: { assetIds: { type: "array", items: { type: "string" } } },
    },
  },
  {
    name: "evoury_list_notes",
    description: "List studio notes with pagination.",
    inputSchema: {
      type: "object",
      properties: { page: { type: "number" }, pageSize: { type: "number" } },
    },
  },
  {
    name: "evoury_create_note",
    description: "Create a new studio note inside the catalog file.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        body: { type: "string" },
        category: { type: "string", enum: ["general", "brief", "direction", "license"] },
      },
      required: ["title", "body"],
    },
  },
  {
    name: "evoury_list_tasks",
    description: "List studio tasks filtered by completion status.",
    inputSchema: {
      type: "object",
      properties: { filter: { type: "string", enum: ["all", "open", "done"] } },
    },
  },
  {
    name: "evoury_create_task",
    description: "Create a new studio task inside the catalog file.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        priority: { type: "string", enum: ["high", "normal", "low"] },
        dueDate: { type: "string" },
      },
      required: ["title"],
    },
  },
  {
    name: "evoury_toggle_task",
    description: "Toggle a task between open and done.",
    inputSchema: {
      type: "object",
      properties: { taskId: { type: "string" } },
      required: ["taskId"],
    },
  },
  {
    name: "evoury_navigate_to",
    description: "Switch the active Evoury workspace tab when attached to the desktop host.",
    inputSchema: {
      type: "object",
      properties: { section: { type: "string" } },
      required: ["section"],
    },
  },
  {
    name: "evoury_kaelovun_plan",
    description: "Generate a dry-run Kaelovun processing plan envelope.",
    inputSchema: { type: "object", properties: {} },
  },
];

function getCatalogPath() {
  const idx = process.argv.indexOf("--catalog");
  if (idx !== -1 && process.argv[idx + 1]) {
    return path.resolve(process.argv[idx + 1]);
  }
  return path.resolve(process.cwd(), "evoury-catalog.json");
}

const catalogPath = getCatalogPath();

function readState() {
  if (!fs.existsSync(catalogPath)) {
    return { assets: [], notes: [], tasks: [] };
  }
  const parsed = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
  return {
    assets: Array.isArray(parsed.assets) ? parsed.assets : [],
    notes: Array.isArray(parsed.notes) ? parsed.notes : [],
    tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
  };
}

function writeState(state) {
  fs.writeFileSync(catalogPath, JSON.stringify(state, null, 2), "utf8");
}

function runTool(name, args = {}) {
  const state = readState();
  const live = state.assets.filter((a) => !a.trashed);

  switch (name) {
    case "evoury_get_library_stats":
      return {
        version: VERSION,
        catalogPath,
        totalPackages: live.length,
        trashedPackages: state.assets.length - live.length,
        favorites: live.filter((a) => a.favorite).length,
        verifiedCount: live.filter((a) => a.integrity === "verified").length,
        notesCount: state.notes.length,
        openTasksCount: state.tasks.filter((t) => !t.done).length,
      };
    case "evoury_search_assets": {
      const q = String(args.query ?? "").trim().toLowerCase();
      const limit = Math.min(50, Math.max(1, Number(args.limit ?? 10)));
      const matches = live
        .filter((a) => JSON.stringify(a).toLowerCase().includes(q))
        .slice(0, limit)
        .map((a) => ({ id: a.id, name: a.name, format: a.archiveFormat, folder: a.folder }));
      return { query: q, count: matches.length, results: matches };
    }
    case "evoury_list_assets": {
      const source = args.includeTrashed ? state.assets : live;
      const page = Math.max(1, Number(args.page ?? 1));
      const pageSize = Math.max(1, Math.min(100, Number(args.pageSize ?? 10)));
      const start = (page - 1) * pageSize;
      return {
        page,
        totalPages: Math.max(1, Math.ceil(source.length / pageSize)),
        totalItems: source.length,
        items: source.slice(start, start + pageSize),
      };
    }
    case "evoury_get_asset": {
      const needle = String(args.assetIdOrName ?? "").trim().toLowerCase();
      const found = state.assets.find(
        (a) => String(a.id || "").toLowerCase() === needle || String(a.name || "").toLowerCase() === needle,
      );
      return found ?? { error: `Asset not found: ${needle}` };
    }
    case "evoury_update_asset_tags": {
      const ids = Array.isArray(args.assetIds) ? args.assetIds.map(String) : [];
      const tag = String(args.tag ?? "").trim();
      if (!ids.length || !tag) return { error: "Provide assetIds and tag." };
      for (const asset of state.assets) {
        if (ids.includes(asset.id)) {
          asset.tags = Array.from(new Set([...(asset.tags || []), tag]));
        }
      }
      if (fs.existsSync(catalogPath)) writeState(state);
      return { ok: true, addedTag: tag, count: ids.length };
    }
    case "evoury_set_asset_rating": {
      const asset = state.assets.find((a) => a.id === String(args.assetId ?? ""));
      if (!asset) return { error: "Asset not found." };
      asset.rating = Math.min(5, Math.max(0, Math.round(Number(args.rating ?? 0))));
      writeState(state);
      return { ok: true, assetId: asset.id, rating: asset.rating };
    }
    case "evoury_toggle_favorite": {
      const asset = state.assets.find((a) => a.id === String(args.assetId ?? ""));
      if (!asset) return { error: "Asset not found." };
      asset.favorite = !asset.favorite;
      writeState(state);
      return { ok: true, assetId: asset.id, favorite: asset.favorite };
    }
    case "evoury_rename_asset": {
      const asset = state.assets.find((a) => a.id === String(args.assetId ?? ""));
      const newName = String(args.newName ?? "").trim();
      if (!asset || !newName) return { error: "Provide valid assetId and newName." };
      asset.name = newName;
      writeState(state);
      return { ok: true, assetId: asset.id, newName };
    }
    case "evoury_stack_versions": {
      const src = state.assets.find((a) => a.id === String(args.sourceId ?? ""));
      const tgt = state.assets.find((a) => a.id === String(args.targetId ?? ""));
      if (!src || !tgt) return { error: "Source or target asset not found." };
      const groupId = tgt.stackId || `stack-${tgt.id}`;
      tgt.stackId = groupId;
      src.stackId = groupId;
      writeState(state);
      return { ok: true, stackId: groupId };
    }
    case "evoury_find_duplicates": {
      const byCrc = new Map();
      for (const a of live) {
        const key = a.contentSignature || a.crc32 || null;
        if (!key) continue;
        byCrc.set(key, [...(byCrc.get(key) || []), a.id]);
      }
      const groups = [...byCrc.entries()]
        .filter(([, ids]) => ids.length > 1)
        .map(([sig, assetIds]) => ({ id: `crc-${sig}`, kind: "exact", assetIds }));
      return { count: groups.length, groups };
    }
    case "evoury_verify_integrity": {
      const filterIds = Array.isArray(args.assetIds) ? args.assetIds.map(String) : null;
      const targets = filterIds ? live.filter((a) => filterIds.includes(a.id)) : live;
      return {
        ok: true,
        mode: "verify-only",
        checked: targets.length,
        flagged: targets.filter((a) => a.integrity !== "verified").map((a) => a.id),
      };
    }
    case "evoury_list_notes": {
      const page = Math.max(1, Number(args.page ?? 1));
      const pageSize = Math.max(1, Math.min(100, Number(args.pageSize ?? 10)));
      const start = (page - 1) * pageSize;
      return {
        page,
        totalItems: state.notes.length,
        items: state.notes.slice(start, start + pageSize),
      };
    }
    case "evoury_create_note": {
      const note = {
        id: `note-${Date.now()}`,
        title: String(args.title ?? "Untitled").trim(),
        body: String(args.body ?? "").trim(),
        category: String(args.category ?? "general"),
        pinned: false,
        updatedAt: new Date().toISOString(),
      };
      state.notes.unshift(note);
      if (fs.existsSync(catalogPath)) writeState(state);
      return { ok: true, note };
    }
    case "evoury_list_tasks": {
      const filter = String(args.filter ?? "all");
      const items = state.tasks.filter((t) => (filter === "open" ? !t.done : filter === "done" ? t.done : true));
      return { count: items.length, items };
    }
    case "evoury_create_task": {
      const task = {
        id: `task-${Date.now()}`,
        title: String(args.title ?? "").trim(),
        priority: String(args.priority ?? "normal"),
        dueDate: args.dueDate ? String(args.dueDate) : undefined,
        done: false,
      };
      state.tasks.unshift(task);
      if (fs.existsSync(catalogPath)) writeState(state);
      return { ok: true, task };
    }
    case "evoury_toggle_task": {
      const task = state.tasks.find((t) => t.id === String(args.taskId ?? ""));
      if (!task) return { error: "Task not found." };
      task.done = !task.done;
      writeState(state);
      return { ok: true, taskId: task.id, done: task.done };
    }
    case "evoury_navigate_to":
      return { ok: true, section: String(args.section ?? "library"), note: "Handled live by the desktop host." };
    case "evoury_kaelovun_plan":
      return { ok: true, mode: "plan", command: "kaelovun-cli --plan --json", version: VERSION };
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

function send(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

function handleRequest(req) {
  const { id, method, params } = req;

  if (method === "notifications/initialized" || method === "initialized") {
    return;
  }

  if (method === "initialize") {
    send({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: { listChanged: false }, resources: { listChanged: false } },
        serverInfo: { name: "evoury-mcp", version: VERSION },
      },
    });
    return;
  }

  if (method === "ping") {
    send({ jsonrpc: "2.0", id, result: {} });
    return;
  }

  if (method === "tools/list") {
    send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
    return;
  }

  if (method === "resources/list") {
    send({
      jsonrpc: "2.0",
      id,
      result: {
        resources: [
          {
            uri: "evoury://catalog/stats",
            name: "Evoury Library Stats",
            mimeType: "application/json",
            description: "Summary statistics for the active Evoury catalog.",
          },
        ],
      },
    });
    return;
  }

  if (method === "resources/read") {
    const stats = runTool("evoury_get_library_stats");
    send({
      jsonrpc: "2.0",
      id,
      result: {
        contents: [
          {
            uri: params?.uri ?? "evoury://catalog/stats",
            mimeType: "application/json",
            text: JSON.stringify(stats, null, 2),
          },
        ],
      },
    });
    return;
  }

  if (method === "tools/call") {
    try {
      const result = runTool(params?.name, params?.arguments ?? {});
      send({
        jsonrpc: "2.0",
        id,
        result: { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] },
      });
    } catch (err) {
      send({
        jsonrpc: "2.0",
        id,
        result: {
          isError: true,
          content: [{ type: "text", text: err instanceof Error ? err.message : String(err) }],
        },
      });
    }
    return;
  }

  if (id !== undefined) {
    send({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const msg = JSON.parse(trimmed);
    handleRequest(msg);
  } catch {
    send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
  }
});
