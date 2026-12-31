import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_ARCHIVE_PREFS } from "../data/seed";
import {
  buildKaelovunConvertJobOptions,
  buildKaelovunIngestOptions,
  mapKaelovunSettingsToPrefs,
  prefsToKaelovunSettings,
  sanitizeArchivePrefsPatch,
} from "./kaelovun-settings";
import {
  NAME_HISTORY_LIMIT,
  findHistoryPrefixMatch,
  mergeNameHistory,
  parseNameHistoryEvent,
  recallHistoryName,
} from "./name-history";
import type { UnifiedArchivePrefs } from "../types/evoury";

function prefs(overrides: Partial<UnifiedArchivePrefs> = {}): UnifiedArchivePrefs {
  return {
    ...DEFAULT_ARCHIVE_PREFS,
    convertDefaults: { ...DEFAULT_ARCHIVE_PREFS.convertDefaults },
    ...overrides,
  };
}

describe("Kaelovun settings mapping", () => {
  it("hydrates archive preferences from a sidecar settings snapshot", () => {
    const base = prefs({
      interactiveNaming: false,
      autoWatchInbox: true,
      scheduleIntegrityHours: 6,
      keepOriginalOnConvert: false,
      noCleanup: true,
    });
    const mapped = mapKaelovunSettingsToPrefs(base, {
      event: "settings_state",
      stored: {},
      effective: {
        ARCHIVE_PROFILE: {
          format: "zip",
          level: "fast",
          solid: "type",
          dict_mb: 128,
          recovery_pct: 3,
          store_precompressed: false,
          threads: 8,
          test: false,
          verify: "standard",
          write_sidecar: false,
          export_previews: false,
          max_extract_gb: 50,
          max_ratio: 120,
          ratio_floor_mb: 256,
          max_files: 10000,
        },
        AFTER_CONVERT: "recycle",
        NAMING_MODE: "automation",
        ENGINE: "affinity",
        SEVENZIP_PATH: "D:/Tools/7z.exe",
        WORKSPACE_DIR: "D:/Work",
        CONVERT_DEFAULTS: {
          only_if_smaller: false,
          recursive: false,
          paranoid: true,
          output_dir: "D:/Out",
        },
      },
    });
    assert.equal(mapped.format, "zip");
    assert.equal(mapped.level, "fast");
    assert.equal(mapped.solid, "type");
    assert.equal(mapped.dictMb, 128);
    assert.equal(mapped.recoveryPct, 3);
    assert.equal(mapped.storePrecompressed, false);
    assert.equal(mapped.threads, 8);
    assert.equal(mapped.test, false);
    assert.equal(mapped.verify, "standard");
    assert.equal(mapped.writeSidecar, false);
    assert.equal(mapped.exportPreviews, false);
    assert.equal(mapped.maxExtractGb, 50);
    assert.equal(mapped.maxRatio, 120);
    assert.equal(mapped.ratioFloorMb, 256);
    assert.equal(mapped.maxFiles, 10000);
    assert.equal(mapped.afterConvert, "recycle");
    assert.equal(mapped.namingMode, "automation");
    assert.equal(mapped.engine, "affinity");
    assert.equal(mapped.sevenzipPath, "D:/Tools/7z.exe");
    assert.equal(mapped.workspacePath, "D:/Work");
    assert.deepEqual(mapped.convertDefaults, {
      onlyIfSmaller: false,
      recursive: false,
      paranoid: true,
      outputDir: "D:/Out",
    });
    // Evoury-only fields stay local.
    assert.equal(mapped.interactiveNaming, false);
    assert.equal(mapped.autoWatchInbox, true);
    assert.equal(mapped.scheduleIntegrityHours, 6);
    assert.equal(mapped.keepOriginalOnConvert, false);
    assert.equal(mapped.noCleanup, true);
  });

  it("clamps and ignores malformed effective snapshot values", () => {
    const base = prefs();
    const mapped = mapKaelovunSettingsToPrefs(base, {
      effective: {
        ARCHIVE_PROFILE: {
          format: "tar",
          level: "turbo",
          dict_mb: 999999,
          recovery_pct: -5,
          max_extract_gb: "not-a-number",
          max_files: 0,
          threads: "12",
        },
        AFTER_CONVERT: "delete",
        ENGINE: "gimp",
      },
    });
    assert.equal(mapped.format, base.format);
    assert.equal(mapped.level, base.level);
    assert.equal(mapped.dictMb, 1024);
    assert.equal(mapped.recoveryPct, 0);
    assert.equal(mapped.maxExtractGb, base.maxExtractGb);
    assert.equal(mapped.maxFiles, 1);
    assert.equal(mapped.threads, 12);
    assert.equal(mapped.afterConvert, base.afterConvert);
    assert.equal(mapped.engine, base.engine);
    assert.equal(mapKaelovunSettingsToPrefs(base, null), base);
    assert.equal(mapKaelovunSettingsToPrefs(base, { effective: null }), base);
  });

  it("serializes prefs to sidecar settings including blank path overrides", () => {
    const values = prefsToKaelovunSettings(
      prefs({
        format: "smallest",
        engine: "affinity",
        sevenzipPath: "  ",
        workspacePath: " D:/Temp/K  ",
        convertDefaults: {
          onlyIfSmaller: false,
          recursive: false,
          paranoid: true,
          outputDir: " D:/Out ",
        },
      }),
    );
    assert.deepEqual(values.SEVENZIP_PATH, "");
    assert.equal(values.WORKSPACE_DIR, "D:/Temp/K");
    assert.equal(values.ENGINE, "affinity");
    assert.deepEqual(values.CONVERT_DEFAULTS, {
      only_if_smaller: false,
      recursive: false,
      paranoid: true,
      output_dir: "D:/Out",
    });
    const profile = values.ARCHIVE_PROFILE as Record<string, unknown>;
    assert.equal(profile.format, "smallest");
    assert.equal(profile.dict_mb, 64);
    assert.equal(profile.ratio_floor_mb, 512);
  });

  it("sanitizes partial prefs patches without touching absent keys", () => {
    const base = prefs();
    const patch = sanitizeArchivePrefsPatch(
      {
        format: "tar" as never,
        dictMb: 5000,
        threads: -3,
        verify: "standard",
        sevenzipPath: "C:/7z.exe",
        convertDefaults: {
          outputDir: "D:/Out",
          paranoid: true,
        } as never,
      },
      base,
    );
    assert.equal(patch.format, base.format);
    assert.equal(patch.dictMb, 1024);
    assert.equal(patch.threads, 0);
    assert.equal(patch.verify, "standard");
    assert.equal(patch.sevenzipPath, "C:/7z.exe");
    assert.deepEqual(patch.convertDefaults, {
      onlyIfSmaller: true,
      recursive: true,
      paranoid: true,
      outputDir: "D:/Out",
    });
    assert.equal("workspacePath" in patch, false);
    assert.equal("level" in patch, false);
  });

  it("builds ingest and convert job options matching the sidecar contract", () => {
    const ingest = buildKaelovunIngestOptions(
      prefs({ format: "7z", noCleanup: true, interactiveNaming: false }),
      "  D:/Out  ",
    );
    assert.deepEqual(ingest, {
      engine: "adobe",
      format: "7z",
      level: "best",
      verify: "paranoid",
      writeSidecar: true,
      interactiveName: false,
      outputDir: "D:/Out",
      noCleanup: true,
    });
    assert.deepEqual(
      buildKaelovunIngestOptions(prefs(), "   "),
      {
        engine: "adobe",
        format: "smallest",
        level: "best",
        verify: "paranoid",
        writeSidecar: true,
        interactiveName: true,
      },
    );

    const convert = buildKaelovunConvertJobOptions({
      inputs: ["D:/In/a.psd"],
      target: "smallest",
      level: "normal",
      verify: "standard",
      writeSidecar: false,
      original: "keep",
      onlyIfSmaller: false,
      recursive: false,
      password: "secret",
      dryRun: true,
      outputDir: " D:/Out ",
      noCleanup: true,
    });
    assert.deepEqual(convert, {
      format: "smallest",
      level: "normal",
      verify: "standard",
      writeSidecar: false,
      original: "keep",
      allowLarger: true,
      noRecursive: true,
      plan: true,
      password: "secret",
      outputDir: "D:/Out",
      noCleanup: true,
    });
    const minimal = buildKaelovunConvertJobOptions({
      inputs: ["D:/In/a.psd"],
      target: "zip",
      level: "best",
      verify: "paranoid",
      writeSidecar: true,
      original: "recycle",
      onlyIfSmaller: true,
      recursive: true,
      password: "",
      dryRun: false,
      outputDir: "",
      noCleanup: false,
    });
    assert.equal("password" in minimal, false);
    assert.equal("outputDir" in minimal, false);
    assert.equal("noCleanup" in minimal, false);
    assert.equal(minimal.allowLarger, false);
    assert.equal(minimal.noRecursive, false);
    assert.equal(minimal.plan, false);
  });
});

describe("Kaelovun naming history helpers", () => {
  it("dedupes, moves to the end, and caps at the original limit", () => {
    assert.deepEqual(mergeNameHistory(["Alpha", "Beta"], "Alpha"), ["Beta", "Alpha"]);
    assert.deepEqual(mergeNameHistory(["Alpha"], "   "), ["Alpha"]);
    assert.equal(NAME_HISTORY_LIMIT, 200);
    const many = Array.from({ length: 205 }, (_, i) => `Name ${i}`);
    const merged = mergeNameHistory(many, "Newest");
    assert.equal(merged.length, 200);
    assert.equal(merged[0], "Name 6");
    assert.equal(merged[merged.length - 1], "Newest");
  });

  it("parses name history events and ignores unrelated payloads", () => {
    assert.deepEqual(
      parseNameHistoryEvent({ event: "name_history", names: [" Alpha ", "", 42, "Beta"] }),
      ["Alpha", "Beta"],
    );
    assert.equal(parseNameHistoryEvent({ event: "other", names: ["A"] }), null);
    assert.equal(parseNameHistoryEvent({ event: "name_history", names: "A" }), null);
    assert.equal(parseNameHistoryEvent(null), null);
  });

  it("recalls history newest-first and restores the saved draft", () => {
    const history = ["Old", "Middle", "Newest"];
    const first = recallHistoryName(history, null, "up", "Draft");
    assert.deepEqual(first, { index: 2, value: "Newest" });
    const second = recallHistoryName(history, first.index, "up", "Draft");
    assert.deepEqual(second, { index: 1, value: "Middle" });
    const third = recallHistoryName(history, second.index, "up", "Draft");
    assert.deepEqual(third, { index: 0, value: "Old" });
    const pinned = recallHistoryName(history, third.index, "up", "Draft");
    assert.deepEqual(pinned, { index: 0, value: "Old" });
    const down1 = recallHistoryName(history, 0, "down", "Draft");
    assert.deepEqual(down1, { index: 1, value: "Middle" });
    const down2 = recallHistoryName(history, down1.index, "down", "Draft");
    assert.deepEqual(down2, { index: 2, value: "Newest" });
    const draft = recallHistoryName(history, down2.index, "down", "Draft");
    assert.deepEqual(draft, { index: null, value: "Draft" });
    assert.deepEqual(recallHistoryName([], null, "up", "Draft"), { index: null, value: null });
    assert.deepEqual(recallHistoryName([], null, "down", "Draft"), { index: null, value: "Draft" });
  });

  it("completes a prefix with the most recent matching earlier name", () => {
    const history = ["Brand Kit 2024", "brand kit old", "Other"];
    assert.equal(findHistoryPrefixMatch(history, "brand"), "brand kit old");
    assert.equal(findHistoryPrefixMatch(history, "Brand Kit 2024"), null);
    assert.equal(findHistoryPrefixMatch(history, ""), null);
    assert.equal(findHistoryPrefixMatch(history, "missing"), null);
  });
});
