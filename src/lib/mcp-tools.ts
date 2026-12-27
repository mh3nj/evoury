import { detectDuplicates, formatBytes, getAssetLicenseSummary } from "./catalog-logic";
import { paginate } from "./pagination";
import { searchAssetsFTS } from "./search";
import type { Asset, NoteCategory, StudioNote, TaskItem, TaskPriority } from "../types/evoury";
import type { WorkspaceSection } from "../store/useEvouryStore";

export interface McpToolSchema {
  name: string;
  description: string;
  mutating: boolean;
  inputSchema: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
}

export const EVOURY_MCP_TOOLS: McpToolSchema[] = [
  {
    name: "evoury_get_library_stats",
    description: "Return total package count, storage bytes, integrity breakdown, favorites, notes, and task counts.",
    mutating: false,
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "evoury_search_assets",
    description: "Search asset names, tags, folders, and embedded archive file manifests using Evoury FTS queries.",
    mutating: false,
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search string or operator (e.g. contains:ttf, poster)" },
        limit: { type: "number", description: "Maximum number of results (default 10)" },
      },
      required: ["query"],
    },
  },
  {
    name: "evoury_list_assets",
    description: "List assets with pagination to avoid oversized responses.",
    mutating: false,
    inputSchema: {
      type: "object",
      properties: {
        page: { type: "number", description: "1-based page number" },
        pageSize: { type: "number", description: "Items per page (default 10)" },
        includeTrashed: { type: "boolean", description: "Include Recycle Bin assets" },
      },
    },
  },
  {
    name: "evoury_get_asset",
    description: "Inspect full details, archive entries, dominant palette, and license summary for one asset by ID or exact name.",
    mutating: false,
    inputSchema: {
      type: "object",
      properties: {
        assetIdOrName: { type: "string", description: "Asset ID or name" },
      },
      required: ["assetIdOrName"],
    },
  },
  {
    name: "evoury_update_asset_tags",
    description: "Add a tag to one or more assets.",
    mutating: true,
    inputSchema: {
      type: "object",
      properties: {
        assetIds: { type: "array", items: { type: "string" }, description: "Target asset IDs" },
        tag: { type: "string", description: "Tag string to add" },
      },
      required: ["assetIds", "tag"],
    },
  },
  {
    name: "evoury_set_asset_rating",
    description: "Set star rating (0 to 5) on an asset.",
    mutating: true,
    inputSchema: {
      type: "object",
      properties: {
        assetId: { type: "string" },
        rating: { type: "number", minimum: 0, maximum: 5 },
      },
      required: ["assetId", "rating"],
    },
  },
  {
    name: "evoury_toggle_favorite",
    description: "Toggle favorite status for an asset.",
    mutating: true,
    inputSchema: {
      type: "object",
      properties: { assetId: { type: "string" } },
      required: ["assetId"],
    },
  },
  {
    name: "evoury_rename_asset",
    description: "Rename an asset package.",
    mutating: true,
    inputSchema: {
      type: "object",
      properties: {
        assetId: { type: "string" },
        newName: { type: "string" },
      },
      required: ["assetId", "newName"],
    },
  },
  {
    name: "evoury_stack_versions",
    description: "Stack two assets together as version slides on one card.",
    mutating: true,
    inputSchema: {
      type: "object",
      properties: {
        sourceId: { type: "string" },
        targetId: { type: "string" },
      },
      required: ["sourceId", "targetId"],
    },
  },
  {
    name: "evoury_find_duplicates",
    description: "Detect exact CRC duplicates, archive overlaps, and shared embedded files.",
    mutating: false,
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "evoury_verify_integrity",
    description: "Run an integrity verification sweep on all or selected asset IDs.",
    mutating: true,
    inputSchema: {
      type: "object",
      properties: {
        assetIds: { type: "array", items: { type: "string" }, description: "Optional asset IDs" },
      },
    },
  },
  {
    name: "evoury_list_notes",
    description: "List studio notes with pagination.",
    mutating: false,
    inputSchema: {
      type: "object",
      properties: {
        page: { type: "number" },
        pageSize: { type: "number" },
      },
    },
  },
  {
    name: "evoury_create_note",
    description: "Create a new studio note inside Evoury.",
    mutating: true,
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
    description: "List studio tasks filtered optionally by completion status.",
    mutating: false,
    inputSchema: {
      type: "object",
      properties: {
        filter: { type: "string", enum: ["all", "open", "done"] },
      },
    },
  },
  {
    name: "evoury_create_task",
    description: "Create a new studio task inside Evoury.",
    mutating: true,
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
    mutating: true,
    inputSchema: {
      type: "object",
      properties: { taskId: { type: "string" } },
      required: ["taskId"],
    },
  },
  {
    name: "evoury_navigate_to",
    description: "Switch the active Evoury workspace tab (library, assistant, notes, tasks, kaelovun, engines, duplicates, health, fonts_licenses, automation, settings).",
    mutating: true,
    inputSchema: {
      type: "object",
      properties: { section: { type: "string" } },
      required: ["section"],
    },
  },
  {
    name: "evoury_kaelovun_plan",
    description: "Trigger a dry-run Kaelovun processing plan for queued inbox items.",
    mutating: true,
    inputSchema: { type: "object", properties: {} },
  },
];

export function toOpenAITools() {
  return EVOURY_MCP_TOOLS.map((t) => ({
    type: "function" as const,
    function: {
      name: t.name,
      description: t.description,
      parameters: t.inputSchema,
    },
  }));
}

export function toAnthropicTools() {
  return EVOURY_MCP_TOOLS.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: t.inputSchema,
  }));
}

export interface EvouryToolContext {
  assets: Asset[];
  notes: StudioNote[];
  tasks: TaskItem[];
  addTagToAssets: (ids: string[], tag: string) => void;
  setRating: (id: string, rating: number) => void;
  toggleFavorite: (id: string) => void;
  updateAsset: (id: string, patch: Partial<Asset>, label?: string) => void;
  stackAssets: (sourceId: string, targetId: string) => void;
  runIntegritySweep: (ids?: string[]) => Promise<void>;
  addNote: (title: string, category?: NoteCategory, assetId?: string | null, projectId?: string | null) => string;
  updateNote: (id: string, patch: Partial<StudioNote>) => void;
  addTask: (input: { title: string; priority: TaskPriority; dueDate?: string; assetId?: string | null; projectId?: string | null }) => void;
  toggleTask: (id: string) => void;
  setSection: (section: WorkspaceSection) => void;
  runDryRunPlan: (assetIds?: string[]) => Promise<void>;
}

const VALID_SECTIONS: WorkspaceSection[] = [
  "library",
  "assistant",
  "notes",
  "tasks",
  "kaelovun",
  "engines",
  "duplicates",
  "health",
  "fonts_licenses",
  "automation",
  "settings",
];

export async function executeEvouryTool(
  toolName: string,
  args: Record<string, unknown>,
  ctx: EvouryToolContext,
): Promise<string> {
  const live = ctx.assets.filter((a) => !a.trashed);

  switch (toolName) {
    case "evoury_get_library_stats": {
      const totalBytes = live.reduce((sum, a) => sum + a.fileSize, 0);
      const sourceBytes = live.reduce((sum, a) => sum + a.sourceSize, 0);
      const verified = live.filter((a) => a.integrity === "verified").length;
      const flagged = live.filter((a) => a.integrity !== "verified" && a.integrity !== "unverified").length;
      const dups = detectDuplicates(live);
      return JSON.stringify(
        {
          version: "2.0.0",
          totalPackages: live.length,
          trashedPackages: ctx.assets.length - live.length,
          favorites: live.filter((a) => a.favorite).length,
          archiveSize: formatBytes(totalBytes),
          unpackedSize: formatBytes(sourceBytes),
          verifiedCount: verified,
          flaggedCount: flagged,
          duplicateGroups: dups.length,
          notesCount: ctx.notes.length,
          openTasksCount: ctx.tasks.filter((t) => !t.done).length,
        },
        null,
        2,
      );
    }

    case "evoury_search_assets": {
      const query = String(args.query ?? "").trim();
      const limit = Math.min(50, Math.max(1, Number(args.limit ?? 10)));
      const hits = searchAssetsFTS(live, query).slice(0, limit);
      return JSON.stringify(
        {
          query,
          count: hits.length,
          results: hits.map((h) => ({
            id: h.asset.id,
            name: h.asset.name,
            format: h.asset.archiveFormat,
            size: formatBytes(h.asset.fileSize),
            folder: h.asset.folder,
            integrity: h.asset.integrity,
            rating: h.asset.rating,
            tags: h.asset.tags,
            matchedInside: h.matchedInside,
          })),
        },
        null,
        2,
      );
    }

    case "evoury_list_assets": {
      const includeTrashed = Boolean(args.includeTrashed);
      const source = includeTrashed ? ctx.assets : live;
      const sliced = paginate(source, Number(args.page ?? 1), Number(args.pageSize ?? 10));
      return JSON.stringify(
        {
          page: sliced.page,
          totalPages: sliced.totalPages,
          totalItems: sliced.totalItems,
          items: sliced.items.map((a) => ({
            id: a.id,
            name: a.name,
            format: a.archiveFormat,
            size: formatBytes(a.fileSize),
            integrity: a.integrity,
            favorite: a.favorite,
            rating: a.rating,
          })),
        },
        null,
        2,
      );
    }

    case "evoury_get_asset": {
      const needle = String(args.assetIdOrName ?? "").trim().toLowerCase();
      const found = ctx.assets.find(
        (a) => a.id.toLowerCase() === needle || a.name.toLowerCase() === needle || a.name.toLowerCase().includes(needle),
      );
      if (!found) return JSON.stringify({ error: `Asset not found: ${needle}` });
      const lic = getAssetLicenseSummary(found);
      return JSON.stringify(
        {
          id: found.id,
          name: found.name,
          folder: found.folder,
          format: found.archiveFormat,
          size: formatBytes(found.fileSize),
          integrity: found.integrity,
          favorite: found.favorite,
          rating: found.rating,
          tags: found.tags,
          autoTags: found.autoTags,
          license: lic,
          contents: found.contents.map((c) => ({ path: c.path, size: formatBytes(c.size), category: c.category })),
        },
        null,
        2,
      );
    }

    case "evoury_update_asset_tags": {
      const ids = Array.isArray(args.assetIds) ? args.assetIds.map(String) : [];
      const tag = String(args.tag ?? "").trim();
      if (!ids.length || !tag) return JSON.stringify({ error: "Provide assetIds and tag." });
      ctx.addTagToAssets(ids, tag);
      return JSON.stringify({ ok: true, addedTag: tag, count: ids.length });
    }

    case "evoury_set_asset_rating": {
      const id = String(args.assetId ?? "");
      const rating = Math.min(5, Math.max(0, Math.round(Number(args.rating ?? 0))));
      ctx.setRating(id, rating);
      return JSON.stringify({ ok: true, assetId: id, rating });
    }

    case "evoury_toggle_favorite": {
      const id = String(args.assetId ?? "");
      ctx.toggleFavorite(id);
      return JSON.stringify({ ok: true, assetId: id });
    }

    case "evoury_rename_asset": {
      const id = String(args.assetId ?? "");
      const newName = String(args.newName ?? "").trim();
      if (!id || !newName) return JSON.stringify({ error: "Provide assetId and newName." });
      ctx.updateAsset(id, { name: newName }, `Rename asset to ${newName}`);
      return JSON.stringify({ ok: true, assetId: id, newName });
    }

    case "evoury_stack_versions": {
      const sourceId = String(args.sourceId ?? "");
      const targetId = String(args.targetId ?? "");
      if (!sourceId || !targetId) return JSON.stringify({ error: "Provide sourceId and targetId." });
      ctx.stackAssets(sourceId, targetId);
      return JSON.stringify({ ok: true, sourceId, targetId });
    }

    case "evoury_find_duplicates": {
      const groups = detectDuplicates(live);
      return JSON.stringify(
        {
          count: groups.length,
          groups: groups.map((g) => ({
            id: g.id,
            kind: g.kind,
            label: g.label,
            similarityPct: g.similarityPct,
            wasted: formatBytes(g.wastedBytes),
            assetIds: g.assetIds,
          })),
        },
        null,
        2,
      );
    }

    case "evoury_verify_integrity": {
      const ids = Array.isArray(args.assetIds) ? args.assetIds.map(String) : undefined;
      await ctx.runIntegritySweep(ids);
      return JSON.stringify({ ok: true, swept: ids?.length ?? live.length });
    }

    case "evoury_list_notes": {
      const sliced = paginate(ctx.notes, Number(args.page ?? 1), Number(args.pageSize ?? 10));
      return JSON.stringify(
        {
          page: sliced.page,
          totalPages: sliced.totalPages,
          totalItems: sliced.totalItems,
          items: sliced.items.map((n) => ({ id: n.id, title: n.title, category: n.category, pinned: n.pinned })),
        },
        null,
        2,
      );
    }

    case "evoury_create_note": {
      const title = String(args.title ?? "").trim();
      const body = String(args.body ?? "").trim();
      const cat = String(args.category ?? "general") as NoteCategory;
      if (!title) return JSON.stringify({ error: "Provide title." });
      const validCat = ["general", "brief", "direction", "license"].includes(cat) ? cat : "general";
      const noteId = ctx.addNote(title, validCat);
      if (body && noteId) ctx.updateNote(noteId, { body });
      return JSON.stringify({ ok: true, id: noteId, title, category: validCat });
    }

    case "evoury_list_tasks": {
      const filter = String(args.filter ?? "all");
      const items = ctx.tasks.filter((t) =>
        filter === "open" ? !t.done : filter === "done" ? t.done : true,
      );
      return JSON.stringify({
        count: items.length,
        items: items.map((t) => ({ id: t.id, title: t.title, done: t.done, priority: t.priority, dueDate: t.dueDate })),
      });
    }

    case "evoury_create_task": {
      const title = String(args.title ?? "").trim();
      const prio = String(args.priority ?? "normal") as TaskPriority;
      const due = args.dueDate ? String(args.dueDate) : undefined;
      if (!title) return JSON.stringify({ error: "Provide title." });
      const validPrio = ["high", "normal", "low"].includes(prio) ? prio : "normal";
      ctx.addTask({ title, priority: validPrio, dueDate: due });
      return JSON.stringify({ ok: true, title, priority: validPrio });
    }

    case "evoury_toggle_task": {
      const id = String(args.taskId ?? "");
      ctx.toggleTask(id);
      return JSON.stringify({ ok: true, taskId: id });
    }

    case "evoury_navigate_to": {
      const section = String(args.section ?? "").trim() as WorkspaceSection;
      if (!VALID_SECTIONS.includes(section)) {
        return JSON.stringify({ error: `Invalid section. Choose one of: ${VALID_SECTIONS.join(", ")}` });
      }
      ctx.setSection(section);
      return JSON.stringify({ ok: true, section });
    }

    case "evoury_kaelovun_plan": {
      await ctx.runDryRunPlan();
      return JSON.stringify({ ok: true, mode: "plan" });
    }

    default:
      return JSON.stringify({ error: `Unknown tool: ${toolName}` });
  }
}
