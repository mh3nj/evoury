import type {
  ArchiveLevel,
  ConvertDefaults,
  ConvertRunOptions,
  KaelovunEngine,
  SolidMode,
  UnifiedArchivePrefs,
  VerifyLevel,
} from "../types/evoury";

const FORMATS = ["rar", "7z", "zip", "smallest"] as const;
const LEVELS = ["fast", "normal", "best"] as const;
const SOLID_MODES = ["solid", "type", "off"] as const;
const VERIFY_LEVELS = ["standard", "paranoid"] as const;
const ENGINES = ["adobe", "affinity"] as const;
const AFTER_VALUES = ["keep", "recycle"] as const;
const NAMING_MODES = ["manual", "automation"] as const;

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function has(record: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key) && record[key] !== undefined;
}

function pickString(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function pickBool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function pickNumber(value: unknown, fallback: number, min?: number, max?: number): number {
  const num = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
  if (!Number.isFinite(num)) return fallback;
  if (min !== undefined && num < min) return min;
  if (max !== undefined && num > max) return max;
  return num;
}

function pickEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  if (typeof value === "string") {
    const lowered = value.toLowerCase() as T;
    if (allowed.includes(lowered)) return lowered;
  }
  return fallback;
}

/**
 * Merge the sidecar's effective settings snapshot into Evoury's archive
 * preferences. Evoury-only fields (interactive naming default, inbox watcher,
 * cleanup debug switch) stay from the local base.
 */
export function mapKaelovunSettingsToPrefs(
  base: UnifiedArchivePrefs,
  payload: unknown,
): UnifiedArchivePrefs {
  const event = asRecord(payload);
  if (!event) return base;
  const effective = asRecord(event.effective);
  if (!effective) return base;

  const profile = asRecord(effective.ARCHIVE_PROFILE);
  const next: UnifiedArchivePrefs = { ...base, convertDefaults: { ...base.convertDefaults } };

  if (profile) {
    if (has(profile, "format")) next.format = pickEnum(profile.format, FORMATS, base.format);
    if (has(profile, "level")) next.level = pickEnum(profile.level, LEVELS, base.level);
    if (has(profile, "solid")) next.solid = pickEnum(profile.solid, SOLID_MODES, base.solid);
    if (has(profile, "dict_mb")) next.dictMb = Math.round(pickNumber(profile.dict_mb, base.dictMb, 1, 1024));
    if (has(profile, "recovery_pct")) next.recoveryPct = Math.round(pickNumber(profile.recovery_pct, base.recoveryPct, 0, 10));
    if (has(profile, "store_precompressed")) next.storePrecompressed = pickBool(profile.store_precompressed, base.storePrecompressed);
    if (has(profile, "threads")) next.threads = Math.round(pickNumber(profile.threads, base.threads, 0, 64));
    if (has(profile, "test")) next.test = pickBool(profile.test, base.test);
    if (has(profile, "verify")) next.verify = pickEnum(profile.verify, VERIFY_LEVELS, base.verify);
    if (has(profile, "write_sidecar")) next.writeSidecar = pickBool(profile.write_sidecar, base.writeSidecar);
    if (has(profile, "export_previews")) next.exportPreviews = pickBool(profile.export_previews, base.exportPreviews);
    if (has(profile, "max_extract_gb")) next.maxExtractGb = pickNumber(profile.max_extract_gb, base.maxExtractGb, 0.001, 100000);
    if (has(profile, "max_ratio")) next.maxRatio = pickNumber(profile.max_ratio, base.maxRatio, 2, 1000000);
    if (has(profile, "ratio_floor_mb")) next.ratioFloorMb = pickNumber(profile.ratio_floor_mb, base.ratioFloorMb, 1, 1000000);
    if (has(profile, "max_files")) next.maxFiles = Math.round(pickNumber(profile.max_files, base.maxFiles, 1, 100000000));
  }

  if (has(effective, "AFTER_CONVERT")) {
    next.afterConvert = pickEnum(effective.AFTER_CONVERT, AFTER_VALUES, base.afterConvert);
  }
  if (has(effective, "NAMING_MODE")) {
    next.namingMode = pickEnum(effective.NAMING_MODE, NAMING_MODES, base.namingMode);
  }
  if (has(effective, "ENGINE")) {
    next.engine = pickEnum(effective.ENGINE, ENGINES, base.engine) as KaelovunEngine;
  }
  if (has(effective, "SEVENZIP_PATH")) {
    next.sevenzipPath = pickString(effective.SEVENZIP_PATH, base.sevenzipPath);
  }
  if (has(effective, "WORKSPACE_DIR")) {
    next.workspacePath = pickString(effective.WORKSPACE_DIR, base.workspacePath);
  }
  const convert = asRecord(effective.CONVERT_DEFAULTS);
  if (convert) {
    const defaults: ConvertDefaults = { ...base.convertDefaults };
    if (has(convert, "only_if_smaller")) defaults.onlyIfSmaller = pickBool(convert.only_if_smaller, defaults.onlyIfSmaller);
    if (has(convert, "recursive")) defaults.recursive = pickBool(convert.recursive, defaults.recursive);
    if (has(convert, "paranoid")) defaults.paranoid = pickBool(convert.paranoid, defaults.paranoid);
    if (has(convert, "output_dir")) defaults.outputDir = pickString(convert.output_dir, defaults.outputDir);
    next.convertDefaults = defaults;
  }
  return next;
}

/** Build the settings patch written to Kaelovun's settings.json. */
export function prefsToKaelovunSettings(prefs: UnifiedArchivePrefs): Record<string, unknown> {
  return {
    ARCHIVE_PROFILE: {
      format: prefs.format,
      level: prefs.level,
      solid: prefs.solid,
      dict_mb: prefs.dictMb,
      recovery_pct: prefs.recoveryPct,
      store_precompressed: prefs.storePrecompressed,
      threads: prefs.threads,
      test: prefs.test,
      verify: prefs.verify,
      write_sidecar: prefs.writeSidecar,
      export_previews: prefs.exportPreviews,
      max_extract_gb: prefs.maxExtractGb,
      max_ratio: prefs.maxRatio,
      ratio_floor_mb: prefs.ratioFloorMb,
      max_files: prefs.maxFiles,
    },
    AFTER_CONVERT: prefs.afterConvert,
    NAMING_MODE: prefs.namingMode,
    ENGINE: prefs.engine,
    CONVERT_DEFAULTS: {
      only_if_smaller: prefs.convertDefaults.onlyIfSmaller,
      recursive: prefs.convertDefaults.recursive,
      paranoid: prefs.convertDefaults.paranoid,
      output_dir: prefs.convertDefaults.outputDir.trim(),
    },
    // Path keys are always sent: blank clears a stored override.
    SEVENZIP_PATH: prefs.sevenzipPath.trim(),
    WORKSPACE_DIR: prefs.workspacePath.trim(),
  };
}

/** Validate and clamp a partial preferences update coming from the UI. */
export function sanitizeArchivePrefsPatch(
  patch: Partial<UnifiedArchivePrefs>,
  base: UnifiedArchivePrefs,
): Partial<UnifiedArchivePrefs> {
  const out: Partial<UnifiedArchivePrefs> = {};
  if (patch.engine !== undefined) out.engine = pickEnum(patch.engine, ENGINES, base.engine);
  if (patch.format !== undefined) out.format = pickEnum(patch.format, FORMATS, base.format);
  if (patch.level !== undefined) out.level = pickEnum<ArchiveLevel>(patch.level, LEVELS, base.level);
  if (patch.solid !== undefined) out.solid = pickEnum<SolidMode>(patch.solid, SOLID_MODES, base.solid);
  if (patch.dictMb !== undefined) out.dictMb = Math.round(pickNumber(patch.dictMb, base.dictMb, 1, 1024));
  if (patch.recoveryPct !== undefined) out.recoveryPct = Math.round(pickNumber(patch.recoveryPct, base.recoveryPct, 0, 10));
  if (patch.storePrecompressed !== undefined) out.storePrecompressed = Boolean(patch.storePrecompressed);
  if (patch.test !== undefined) out.test = Boolean(patch.test);
  if (patch.verify !== undefined) out.verify = pickEnum<VerifyLevel>(patch.verify, VERIFY_LEVELS, base.verify);
  if (patch.writeSidecar !== undefined) out.writeSidecar = Boolean(patch.writeSidecar);
  if (patch.exportPreviews !== undefined) out.exportPreviews = Boolean(patch.exportPreviews);
  if (patch.interactiveNaming !== undefined) out.interactiveNaming = Boolean(patch.interactiveNaming);
  if (patch.autoWatchInbox !== undefined) out.autoWatchInbox = Boolean(patch.autoWatchInbox);
  if (patch.scheduleIntegrityHours !== undefined) {
    out.scheduleIntegrityHours = Math.round(pickNumber(patch.scheduleIntegrityHours, base.scheduleIntegrityHours, 0, 8760));
  }
  if (patch.keepOriginalOnConvert !== undefined) out.keepOriginalOnConvert = Boolean(patch.keepOriginalOnConvert);
  if (patch.afterConvert !== undefined) out.afterConvert = pickEnum(patch.afterConvert, AFTER_VALUES, base.afterConvert);
  if (patch.namingMode !== undefined) out.namingMode = pickEnum(patch.namingMode, NAMING_MODES, base.namingMode);
  if (patch.maxExtractGb !== undefined) out.maxExtractGb = pickNumber(patch.maxExtractGb, base.maxExtractGb, 0.001, 100000);
  if (patch.maxRatio !== undefined) out.maxRatio = pickNumber(patch.maxRatio, base.maxRatio, 2, 1000000);
  if (patch.ratioFloorMb !== undefined) out.ratioFloorMb = pickNumber(patch.ratioFloorMb, base.ratioFloorMb, 1, 1000000);
  if (patch.maxFiles !== undefined) out.maxFiles = Math.round(pickNumber(patch.maxFiles, base.maxFiles, 1, 100000000));
  if (patch.threads !== undefined) out.threads = Math.round(pickNumber(patch.threads, base.threads, 0, 64));
  if (patch.sevenzipPath !== undefined) out.sevenzipPath = String(patch.sevenzipPath ?? "");
  if (patch.workspacePath !== undefined) out.workspacePath = String(patch.workspacePath ?? "");
  if (patch.noCleanup !== undefined) out.noCleanup = Boolean(patch.noCleanup);
  if (patch.convertDefaults !== undefined && patch.convertDefaults && typeof patch.convertDefaults === "object") {
    const incoming = patch.convertDefaults;
    out.convertDefaults = {
      onlyIfSmaller:
        typeof incoming.onlyIfSmaller === "boolean"
          ? incoming.onlyIfSmaller
          : base.convertDefaults.onlyIfSmaller,
      recursive:
        typeof incoming.recursive === "boolean" ? incoming.recursive : base.convertDefaults.recursive,
      paranoid:
        typeof incoming.paranoid === "boolean" ? incoming.paranoid : base.convertDefaults.paranoid,
      outputDir:
        typeof incoming.outputDir === "string" ? incoming.outputDir : base.convertDefaults.outputDir,
    };
  }
  return out;
}

/** Sidecar process job options for archive ingest. */
export function buildKaelovunIngestOptions(
  prefs: UnifiedArchivePrefs,
  outputDir?: string,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  const trimmedOut = outputDir?.trim();
  return {
    engine: prefs.engine,
    format: prefs.format,
    level: prefs.level,
    verify: prefs.verify,
    writeSidecar: prefs.writeSidecar,
    interactiveName: prefs.interactiveNaming,
    ...(trimmedOut ? { outputDir: trimmedOut } : {}),
    ...(prefs.noCleanup ? { noCleanup: true } : {}),
    ...extra,
  };
}

/** Sidecar process job options for archive conversion (one-shot or session). */
export function buildKaelovunConvertJobOptions(
  options: ConvertRunOptions,
): Record<string, unknown> {
  const outputDir = options.outputDir.trim();
  return {
    format: options.target,
    level: options.level,
    verify: options.verify,
    writeSidecar: options.writeSidecar,
    original: options.original,
    allowLarger: !options.onlyIfSmaller,
    noRecursive: !options.recursive,
    plan: options.dryRun,
    ...(options.password ? { password: options.password } : {}),
    ...(outputDir ? { outputDir } : {}),
    ...(options.noCleanup ? { noCleanup: true } : {}),
  };
}
