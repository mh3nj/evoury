import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  AI_PROVIDER_PRESETS,
  buildChatEndpoint,
  calculateCostUsd,
  estimateTokens,
  isLoopbackUrl,
  safeParseJsonArgs,
} from "./ai-providers";
import { TRANSLATIONS, getShortcutActionLabel, isRtlLanguage } from "./i18n";
import { EVOURY_MCP_TOOLS, executeEvouryTool, toAnthropicTools, toOpenAITools } from "./mcp-tools";
import { clampPage, paginate } from "./pagination";
import {
  DEFAULT_SHORTCUTS,
  findShortcutConflict,
  formatComboParts,
  matchesShortcut,
  normalizeCombo,
} from "./shortcuts";
import { EVOURY_VERSION, EVOURY_VERSION_TAG, KAELOVUN_VERSION_TAG } from "./version";
import type { Asset } from "../types/evoury";

describe("Evoury v2.0.0 version constants", () => {
  it("reports v2.0.0 across Evoury and Kaelovun", () => {
    assert.equal(EVOURY_VERSION, "2.0.0");
    assert.equal(EVOURY_VERSION_TAG, "v2.0.0");
    assert.equal(KAELOVUN_VERSION_TAG, "v2.0.0");
  });
});

describe("i18n completeness and quality", () => {
  const enKeys = Object.keys(TRANSLATIONS.en).sort();

  it("maintains exact key parity across en, fa, and de", () => {
    assert.deepEqual(Object.keys(TRANSLATIONS.fa).sort(), enKeys);
    assert.deepEqual(Object.keys(TRANSLATIONS.de).sort(), enKeys);
  });

  it("contains no empty values and no em dashes in any language", () => {
    for (const [lang, dict] of Object.entries(TRANSLATIONS)) {
      for (const [key, value] of Object.entries(dict)) {
        assert.equal(typeof value, "string", `${lang}.${key} must be string`);
        assert.ok(value.trim().length > 0, `${lang}.${key} must not be empty`);
        assert.ok(!value.includes("\u2014"), `${lang}.${key} contains em dash`);
      }
    }
  });

  it("marks Farsi as RTL and others as LTR", () => {
    assert.equal(isRtlLanguage("fa"), true);
    assert.equal(isRtlLanguage("en"), false);
    assert.equal(isRtlLanguage("de"), false);
  });

  it("displays PolyForm Non-Commercial v1.0.0 in Info across languages", () => {
    assert.equal(TRANSLATIONS.en.aboutLicenseName, "PolyForm Non-Commercial v1.0.0");
    assert.ok(TRANSLATIONS.fa.aboutLicenseName.includes("PolyForm Non-Commercial v1.0.0"));
    assert.ok(TRANSLATIONS.de.aboutLicenseName.includes("PolyForm Non-Commercial v1.0.0"));
  });

  it("labels the open-archive shortcut actions", () => {
    assert.equal(
      getShortcutActionLabel("open_archive", "fallback", TRANSLATIONS.en),
      TRANSLATIONS.en.sc_open_archive,
    );
    assert.equal(
      getShortcutActionLabel("open_stack_archives", "fallback", TRANSLATIONS.en),
      TRANSLATIONS.en.sc_open_stack_archives,
    );
  });
});

describe("pagination helpers", () => {
  it("clamps pages safely", () => {
    assert.equal(clampPage(-5, 4), 1);
    assert.equal(clampPage(99, 4), 4);
    assert.equal(clampPage(Number.NaN, 4), 1);
    assert.equal(clampPage(2, 0), 1);
  });

  it("paginates non-empty and empty arrays accurately", () => {
    const empty = paginate([], 1, 12);
    assert.equal(empty.totalItems, 0);
    assert.equal(empty.totalPages, 1);
    assert.equal(empty.startIndex, 0);
    assert.equal(empty.endIndex, 0);

    const nums = Array.from({ length: 25 }, (_, i) => i + 1);
    const p2 = paginate(nums, 2, 12);
    assert.equal(p2.page, 2);
    assert.equal(p2.totalPages, 3);
    assert.equal(p2.startIndex, 13);
    assert.equal(p2.endIndex, 24);
    assert.deepEqual(p2.items, Array.from({ length: 12 }, (_, i) => i + 13));

    const p3 = paginate(nums, 9, 12);
    assert.equal(p3.page, 3);
    assert.deepEqual(p3.items, [25]);
  });
});

describe("shortcuts helpers", () => {
  it("normalizes modifier ordering and aliases", () => {
    assert.equal(normalizeCombo("shift+cmd+k"), "Ctrl+Shift+K");
    assert.equal(normalizeCombo("meta+z"), "Ctrl+Z");
    assert.equal(normalizeCombo("spacebar"), "Space");
  });

  it("matches events and formats keycaps", () => {
    assert.equal(
      matchesShortcut({ key: "z", ctrlKey: true, metaKey: false, shiftKey: false, altKey: false }, "Ctrl+Z"),
      true,
    );
    assert.equal(
      matchesShortcut({ key: "ArrowRight", ctrlKey: false, metaKey: false, shiftKey: true, altKey: false }, "Shift+ArrowRight"),
      true,
    );
    assert.deepEqual(formatComboParts("Shift+ArrowLeft"), ["\u21E7", "\u2190"]);
  });

  it("detects conflicts excluding the edited binding", () => {
    const conflict = findShortcutConflict(DEFAULT_SHORTCUTS, "open_notes", "cmd+k");
    assert.equal(conflict?.id, "cmd_palette");
    assert.equal(findShortcutConflict(DEFAULT_SHORTCUTS, "cmd_palette", "Ctrl+K"), null);
  });

  it("includes default open archive and open all stack archives shortcuts", () => {
    const openArchive = DEFAULT_SHORTCUTS.find((s) => s.id === "open_archive");
    const openStack = DEFAULT_SHORTCUTS.find((s) => s.id === "open_stack_archives");
    assert.equal(openArchive?.keys, "Ctrl+O");
    assert.equal(openStack?.keys, "Ctrl+Shift+O");
    assert.equal(findShortcutConflict(DEFAULT_SHORTCUTS, "open_archive", "Ctrl+O"), null);
    assert.equal(findShortcutConflict(DEFAULT_SHORTCUTS, "open_stack_archives", "Ctrl+Shift+O"), null);
    assert.equal(
      matchesShortcut(
        { key: "o", ctrlKey: true, metaKey: false, shiftKey: false, altKey: false },
        "Ctrl+O",
      ),
      true,
    );
    assert.equal(
      matchesShortcut(
        { key: "O", ctrlKey: true, metaKey: false, shiftKey: true, altKey: false },
        "Ctrl+Shift+O",
      ),
      true,
    );
  });
});

describe("AI providers helpers", () => {
  it("includes 11 local, cloud, and custom presets", () => {
    assert.equal(AI_PROVIDER_PRESETS.length, 11);
    assert.ok(AI_PROVIDER_PRESETS.some((p) => p.id === "ollama"));
    assert.ok(AI_PROVIDER_PRESETS.some((p) => p.id === "atomic_chat"));
    assert.ok(AI_PROVIDER_PRESETS.some((p) => p.id === "openrouter"));
  });

  it("detects loopback URLs and builds endpoints", () => {
    assert.equal(isLoopbackUrl("http://localhost:11434/v1"), true);
    assert.equal(isLoopbackUrl("http://127.0.0.1:1234/v1"), true);
    assert.equal(isLoopbackUrl("https://api.openai.com/v1"), false);
    assert.equal(buildChatEndpoint("http://localhost:11434/v1/", "openai_compatible"), "http://localhost:11434/v1/chat/completions");
    assert.equal(buildChatEndpoint("https://api.anthropic.com/v1", "anthropic"), "https://api.anthropic.com/v1/messages");
  });

  it("estimates tokens, calculates cost, and safely parses JSON args", () => {
    assert.equal(estimateTokens(""), 0);
    assert.equal(estimateTokens("12345678"), 2);
    assert.equal(calculateCostUsd(1_000_000, 1_000_000, 0.5, 2.0), 2.5);
    assert.deepEqual(safeParseJsonArgs('{"query":"font"}'), { query: "font" });
    assert.deepEqual(safeParseJsonArgs("not-json"), {});
  });
});

describe("MCP tool registry and execution", () => {
  it("exports exactly 18 tools for OpenAI and Anthropic formats", () => {
    assert.equal(EVOURY_MCP_TOOLS.length, 18);
    assert.equal(toOpenAITools().length, 18);
    assert.equal(toAnthropicTools().length, 18);
    const names = new Set(EVOURY_MCP_TOOLS.map((t) => t.name));
    assert.equal(names.size, 18);
  });

  it("executes library stats against mock store context", async () => {
    const sampleAsset = {
      id: "a1",
      name: "Poster Pack",
      folder: "Branding",
      archiveFormat: "7z",
      archivePath: "/vault/poster.7z",
      fileSize: 1024,
      sourceSize: 2048,
      integrity: "verified",
      hasSidecar: true,
      favorite: true,
      rating: 5,
      trashed: false,
      tags: ["poster"],
      autoTags: [],
      dominantColors: [],
      previewUrl: "",
      viewerKind: "image",
      contents: [],
      updatedAt: new Date().toISOString(),
    } as unknown as Asset;

    const raw = await executeEvouryTool("evoury_get_library_stats", {}, {
      assets: [sampleAsset],
      notes: [],
      tasks: [],
      addTagToAssets: () => {},
      setRating: () => {},
      toggleFavorite: () => {},
      updateAsset: () => {},
      stackAssets: () => {},
      runIntegritySweep: async () => {},
      addNote: () => "n1",
      updateNote: () => {},
      addTask: () => {},
      toggleTask: () => {},
      setSection: () => {},
      runDryRunPlan: async () => {},
    });

    const parsed = JSON.parse(raw);
    assert.equal(parsed.version, "2.0.0");
    assert.equal(parsed.totalPackages, 1);
    assert.equal(parsed.favorites, 1);
    assert.equal(parsed.verifiedCount, 1);
  });
});
