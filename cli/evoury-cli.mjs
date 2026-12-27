#!/usr/bin/env node
/**
 * Evoury v2.0.0 CLI
 * Local asset catalog inspection, search, duplicate audit, integrity check,
 * and MCP schema export. Supports human-readable output and --json mode.
 */

import fs from "node:fs";
import path from "node:path";

const VERSION = "2.0.0";

const MCP_TOOL_NAMES = [
  { name: "evoury_get_library_stats", mutating: false, description: "Return total package count, storage bytes, integrity breakdown, favorites, notes, and task counts." },
  { name: "evoury_search_assets", mutating: false, description: "Search asset names, tags, folders, and embedded archive file manifests using FTS queries." },
  { name: "evoury_list_assets", mutating: false, description: "List assets with pagination to avoid oversized responses." },
  { name: "evoury_get_asset", mutating: false, description: "Inspect full details, archive entries, dominant palette, and license summary for one asset." },
  { name: "evoury_update_asset_tags", mutating: true, description: "Add a tag to one or more assets." },
  { name: "evoury_set_asset_rating", mutating: true, description: "Set star rating (0 to 5) on an asset." },
  { name: "evoury_toggle_favorite", mutating: true, description: "Toggle favorite status for an asset." },
  { name: "evoury_rename_asset", mutating: true, description: "Rename an asset package." },
  { name: "evoury_stack_versions", mutating: true, description: "Stack two assets together as version slides on one card." },
  { name: "evoury_find_duplicates", mutating: false, description: "Detect exact CRC duplicates, archive overlaps, and shared embedded files." },
  { name: "evoury_verify_integrity", mutating: true, description: "Run an integrity verification sweep on all or selected asset IDs." },
  { name: "evoury_list_notes", mutating: false, description: "List studio notes with pagination." },
  { name: "evoury_create_note", mutating: true, description: "Create a new studio note inside Evoury." },
  { name: "evoury_list_tasks", mutating: false, description: "List studio tasks filtered optionally by completion status." },
  { name: "evoury_create_task", mutating: true, description: "Create a new studio task inside Evoury." },
  { name: "evoury_toggle_task", mutating: true, description: "Toggle a task between open and done." },
  { name: "evoury_navigate_to", mutating: true, description: "Switch the active Evoury workspace tab." },
  { name: "evoury_kaelovun_plan", mutating: true, description: "Trigger a dry-run Kaelovun processing plan for queued inbox items." },
];

function parseArgs(argv) {
  const args = { flags: new Set(), options: {}, positionals: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--") {
      args.positionals.push(...argv.slice(i + 1));
      break;
    }
    if (token.startsWith("--")) {
      const key = token.slice(2);
      if (["catalog", "server", "page", "page-size", "limit", "filter"].includes(key) && argv[i + 1]) {
        args.options[key] = argv[i + 1];
        i += 1;
      } else {
        args.flags.add(key);
      }
    } else if (token === "-v") {
      args.flags.add("version");
    } else if (token === "-h") {
      args.flags.add("help");
    } else {
      args.positionals.push(token);
    }
  }
  return args;
}

function loadCatalog(catalogPath) {
  const target = catalogPath ? path.resolve(catalogPath) : path.resolve(process.cwd(), "evoury-catalog.json");
  if (!fs.existsSync(target)) {
    return { source: null, assets: [], notes: [], tasks: [] };
  }
  const raw = fs.readFileSync(target, "utf8");
  const parsed = JSON.parse(raw);
  return {
    source: target,
    assets: Array.isArray(parsed.assets) ? parsed.assets : [],
    notes: Array.isArray(parsed.notes) ? parsed.notes : [],
    tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
  };
}

function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = n / 1024;
  let idx = 0;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  return `${value.toFixed(1)} ${units[idx]}`;
}

function findDuplicates(assets) {
  const live = assets.filter((a) => !a.trashed);
  const byCrc = new Map();
  for (const a of live) {
    const key = a.contentSignature || a.crc32 || null;
    if (!key) continue;
    const list = byCrc.get(key) || [];
    list.push(a);
    byCrc.set(key, list);
  }
  const groups = [];
  for (const [sig, members] of byCrc.entries()) {
    if (members.length < 2) continue;
    const sorted = [...members].sort((a, b) => (a.fileSize || 0) - (b.fileSize || 0));
    const wastedBytes = sorted.slice(1).reduce((s, m) => s + (m.fileSize || 0), 0);
    groups.push({
      id: `crc-${sig}`,
      kind: "exact",
      signature: sig,
      assetIds: members.map((m) => m.id),
      wastedBytes,
    });
  }
  return groups;
}

function printOut(payload, jsonMode, humanLines) {
  if (jsonMode) {
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
  } else {
    process.stdout.write(`${humanLines.join("\n")}\n`);
  }
}

function showHelp() {
  const text = [
    `Evoury CLI v${VERSION}`,
    "",
    "Usage:",
    "  evoury-cli <command> [options]",
    "",
    "Commands:",
    "  stats                 Show library package, storage, integrity, note, and task counts",
    "  list                  List assets with pagination (--page, --page-size)",
    "  search <query>        Search asset names, tags, folders, and archive contents (--limit)",
    "  get <id-or-name>      Show full details for one asset",
    "  duplicates            Report exact CRC duplicate groups",
    "  verify                Report CRC/sidecar integrity status across the catalog",
    "  notes                 List studio notes",
    "  tasks                 List studio tasks (--filter all|open|done)",
    "  mcp-tools             List all 18 Evoury MCP tool definitions",
    "  kaelovun-plan         Emit a dry-run Kaelovun processing plan envelope",
    "",
    "Options:",
    "  --catalog <file>      Path to an exported Evoury catalog JSON file",
    "  --server <url>        Optional running Evoury server URL",
    "  --json                Emit machine-readable JSON output",
    "  --version, -v         Print version",
    "  --help, -h            Print this help message",
  ];
  process.stdout.write(`${text.join("\n")}\n`);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const jsonMode = args.flags.has("json");

  if (args.flags.has("version")) {
    printOut({ name: "evoury-cli", version: `v${VERSION}` }, jsonMode, [`v${VERSION}`]);
    return;
  }

  const command = args.positionals[0];
  if (!command || args.flags.has("help")) {
    showHelp();
    return;
  }

  if (command === "mcp-tools") {
    printOut(
      { version: VERSION, count: MCP_TOOL_NAMES.length, tools: MCP_TOOL_NAMES },
      jsonMode,
      MCP_TOOL_NAMES.map((t) => `${t.name} [${t.mutating ? "write" : "read"}] - ${t.description}`),
    );
    return;
  }

  const catalog = loadCatalog(args.options.catalog);
  const live = catalog.assets.filter((a) => !a.trashed);

  switch (command) {
    case "stats": {
      const totalBytes = live.reduce((s, a) => s + (a.fileSize || 0), 0);
      const verified = live.filter((a) => a.integrity === "verified").length;
      const dups = findDuplicates(live);
      const payload = {
        version: VERSION,
        catalogSource: catalog.source,
        totalPackages: live.length,
        trashedPackages: catalog.assets.length - live.length,
        storageBytes: totalBytes,
        storageFormatted: formatBytes(totalBytes),
        verifiedCount: verified,
        duplicateGroups: dups.length,
        notesCount: catalog.notes.length,
        openTasksCount: catalog.tasks.filter((t) => !t.done).length,
      };
      printOut(payload, jsonMode, [
        `Evoury v${VERSION} (${catalog.source ?? "no catalog file loaded"})`,
        `Packages: ${payload.totalPackages} (${payload.storageFormatted})`,
        `Verified: ${payload.verifiedCount} | Duplicates: ${payload.duplicateGroups}`,
        `Notes: ${payload.notesCount} | Open tasks: ${payload.openTasksCount}`,
      ]);
      return;
    }

    case "list": {
      const page = Math.max(1, Number.parseInt(args.options.page ?? "1", 10) || 1);
      const pageSize = Math.max(1, Math.min(200, Number.parseInt(args.options["page-size"] ?? "24", 10) || 24));
      const start = (page - 1) * pageSize;
      const items = live.slice(start, start + pageSize);
      const totalPages = Math.max(1, Math.ceil(live.length / pageSize));
      const payload = {
        page,
        pageSize,
        totalPages,
        totalItems: live.length,
        items: items.map((a) => ({
          id: a.id,
          name: a.name,
          format: a.archiveFormat,
          size: a.fileSize,
          integrity: a.integrity,
          folder: a.folder,
        })),
      };
      printOut(payload, jsonMode, [
        `Page ${page} of ${totalPages} (${live.length} total)`,
        ...items.map((a) => `- ${a.name}.${a.archiveFormat} [${a.integrity}] ${formatBytes(a.fileSize)}`),
      ]);
      return;
    }

    case "search": {
      const query = args.positionals.slice(1).join(" ").trim().toLowerCase();
      const limit = Math.max(1, Math.min(100, Number.parseInt(args.options.limit ?? "20", 10) || 20));
      const hits = live.filter((a) => {
        if (!query) return true;
        const hay = [
          a.name,
          a.folder,
          ...(a.tags || []),
          ...(a.autoTags || []),
          ...((a.contents || []).map((c) => c.path)),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(query);
      }).slice(0, limit);
      printOut(
        { query, count: hits.length, results: hits.map((a) => ({ id: a.id, name: a.name, format: a.archiveFormat, folder: a.folder })) },
        jsonMode,
        hits.length ? hits.map((a) => `- ${a.name}.${a.archiveFormat} (${a.folder})`) : ["No matching assets."],
      );
      return;
    }

    case "get": {
      const needle = args.positionals.slice(1).join(" ").trim().toLowerCase();
      const found = catalog.assets.find(
        (a) => String(a.id || "").toLowerCase() === needle || String(a.name || "").toLowerCase() === needle,
      );
      if (!found) {
        printOut({ error: `Asset not found: ${needle}` }, true, []);
        process.exitCode = 1;
        return;
      }
      printOut(found, jsonMode, [
        `${found.name}.${found.archiveFormat}`,
        `Folder: ${found.folder} | Size: ${formatBytes(found.fileSize)} | Integrity: ${found.integrity}`,
        `Tags: ${(found.tags || []).join(", ") || "none"}`,
        `Entries: ${(found.contents || []).length}`,
      ]);
      return;
    }

    case "duplicates": {
      const groups = findDuplicates(live);
      printOut(
        { count: groups.length, groups },
        jsonMode,
        groups.length
          ? groups.map((g) => `- ${g.id}: ${g.assetIds.join(", ")} (wasted ${formatBytes(g.wastedBytes)})`)
          : ["No exact CRC duplicates detected."],
      );
      return;
    }

    case "verify": {
      const checked = live.map((a) => ({
        id: a.id,
        name: a.name,
        integrity: a.integrity,
        hasSidecar: Boolean(a.hasSidecar),
      }));
      const flagged = checked.filter((c) => c.integrity !== "verified");
      printOut(
        { version: VERSION, mode: "verify-only", total: checked.length, flaggedCount: flagged.length, items: checked },
        jsonMode,
        [
          `Verified ${checked.length - flagged.length} of ${checked.length} packages.`,
          ...flagged.map((f) => `! ${f.name}: ${f.integrity} (sidecar: ${f.hasSidecar ? "yes" : "no"})`),
        ],
      );
      return;
    }

    case "notes": {
      printOut(
        { count: catalog.notes.length, notes: catalog.notes },
        jsonMode,
        catalog.notes.length ? catalog.notes.map((n) => `- [${n.category}] ${n.title}`) : ["No notes."],
      );
      return;
    }

    case "tasks": {
      const filter = args.options.filter || "all";
      const items = catalog.tasks.filter((t) => (filter === "open" ? !t.done : filter === "done" ? t.done : true));
      printOut(
        { filter, count: items.length, tasks: items },
        jsonMode,
        items.length ? items.map((t) => `- [${t.done ? "x" : " "}] (${t.priority}) ${t.title}`) : ["No tasks."],
      );
      return;
    }

    case "kaelovun-plan": {
      const plan = {
        event: "summary",
        version: VERSION,
        mode: "plan",
        server: args.options.server ?? null,
        candidateCount: live.filter((a) => !a.hasSidecar || a.integrity !== "verified").length,
        command: "kaelovun-cli --plan --json",
      };
      printOut(plan, jsonMode, [
        `Kaelovun v${VERSION} dry-run plan`,
        `Candidates needing sidecar or verification: ${plan.candidateCount}`,
        `Invoke with desktop sidecar: ${plan.command}`,
      ]);
      return;
    }

    default:
      process.stderr.write(`Unknown command: ${command}\nRun evoury-cli --help for usage.\n`);
      process.exitCode = 1;
  }
}

main();
