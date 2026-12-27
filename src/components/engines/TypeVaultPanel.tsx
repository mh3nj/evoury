import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Type, Upload, XCircle } from "lucide-react";
import { extractEmbeddedFonts, formatBytes } from "../../lib/catalog-logic";
import { detectFontConflicts, parseFontTables, type ParsedFontTables } from "../../lib/engines/typevault";
import { getStrings } from "../../lib/i18n";
import { useEvouryStore } from "../../store/useEvouryStore";

export function TypeVaultPanel() {
  const { assets, projects, activeFontsByProject, toggleProjectFont, showToast, language } = useEvouryStore();
  const t = getStrings(language);
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.id ?? "");
  const [parsedFont, setParsedFont] = useState<{ fileName: string; info: ParsedFontTables } | null>(null);
  const [loadedFamily, setLoadedFamily] = useState<string | null>(null);

  const liveAssets = useMemo(() => assets.filter((a) => !a.trashed), [assets]);
  const fonts = useMemo(() => extractEmbeddedFonts(liveAssets), [liveAssets]);
  const conflicts = useMemo(() => detectFontConflicts(fonts, liveAssets), [fonts, liveAssets]);
  const activeSet = new Set(activeFontsByProject[selectedProjectId] ?? []);

  const handleInspectFile = async (file: File) => {
    const buf = await file.arrayBuffer();
    const info = parseFontTables(buf);
    if (!info) {
      showToast(t.typevaultParseError, "error");
      return;
    }
    setParsedFont({ fileName: file.name, info });
    try {
      const fam = `TypeVault_${Date.now()}`;
      const face = new FontFace(fam, buf);
      await face.load();
      document.fonts.add(face);
      setLoadedFamily(fam);
      showToast(`${t.typevaultParsedToast} ${file.name} (${info.sfntVersion})`, "success");
    } catch {
      setLoadedFamily(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-8 py-6" style={{ background: "var(--evoury-bg)" }}>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Type className="w-5 h-5" style={{ color: "var(--evoury-accent)" }} />
              <h1 className="font-display text-xl font-semibold" style={{ color: "var(--evoury-text)" }}>
                TypeVault
              </h1>
            </div>
            <p className="text-xs" style={{ color: "var(--evoury-text-dim)" }}>
              {t.typevaultSubtitle}
            </p>
          </div>
          <label
            className="px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            style={{ background: "var(--evoury-accent)", color: "var(--evoury-accent-fg)" }}
          >
            <Upload className="w-3.5 h-3.5" /> {t.typevaultInspectBtn}
            <input
              type="file"
              accept=".ttf,.otf,.woff,.woff2"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleInspectFile(f);
              }}
            />
          </label>
        </div>

        {/* Parsed Binary OpenType Inspector */}
        {parsedFont && (
          <div
            className="rounded-xl border p-5 space-y-3"
            style={{ background: "var(--evoury-surface)", borderColor: "var(--evoury-accent)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold" style={{ color: "var(--evoury-text)" }}>
                {parsedFont.fileName} · {parsedFont.info.sfntVersion}
              </div>
              <div className="text-xs tabular-nums" style={{ color: "var(--evoury-text-dim)" }}>
                {parsedFont.info.tableCount} {t.typevaultTablesLabel} · UPM {parsedFont.info.unitsPerEm ?? "n/a"} · {t.typevaultColSize} {parsedFont.info.weightClass ?? "n/a"}
              </div>
            </div>
            {loadedFamily && (
              <div
                className="text-2xl py-2"
                style={{ fontFamily: `"${loadedFamily}", system-ui, sans-serif`, color: "var(--evoury-text)" }}
              >
                Sphinx of black quartz, judge my vow. 0123456789
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-2.5 rounded border" style={{ borderColor: "var(--evoury-border)", background: "var(--evoury-bg)" }}>
                <div style={{ color: "var(--evoury-text-dim)" }}>{t.typevaultVariableFont}</div>
                <div className="font-medium mt-0.5" style={{ color: "var(--evoury-text)" }}>
                  {parsedFont.info.isVariable ? `${t.typevaultYes} (${parsedFont.info.axisTags.join(", ") || `${parsedFont.info.axisCount} ${t.typevaultAxesSuffix}`})` : t.typevaultStatic}
                </div>
              </div>
              <div className="p-2.5 rounded border" style={{ borderColor: "var(--evoury-border)", background: "var(--evoury-bg)" }}>
                <div style={{ color: "var(--evoury-text-dim)" }}>{t.typevaultKerning}</div>
                <div className="font-medium mt-0.5" style={{ color: "var(--evoury-text)" }}>
                  {parsedFont.info.hasKerning ? t.typevaultPresent : t.typevaultNotDetected}
                </div>
              </div>
              <div className="p-2.5 rounded border col-span-2" style={{ borderColor: "var(--evoury-border)", background: "var(--evoury-bg)" }}>
                <div style={{ color: "var(--evoury-text-dim)" }}>{t.typevaultScripts}</div>
                <div className="font-medium mt-0.5 truncate" style={{ color: "var(--evoury-text)" }}>
                  {parsedFont.info.scripts.join(", ")}
                </div>
              </div>
            </div>
            <div className="text-[11px] font-mono break-all" style={{ color: "var(--evoury-text-dim)" }}>
              {t.typevaultTablesPrefix}: {parsedFont.info.tables.join(" · ")}
            </div>
          </div>
        )}

        {/* Per-project Font Activation & Licensing Conflicts */}
        <div
          className="rounded-xl border overflow-hidden"
          style={{ background: "var(--evoury-surface)", borderColor: "var(--evoury-border)" }}
        >
          <div
            className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-3 text-xs"
            style={{ borderColor: "var(--evoury-border)" }}
          >
            <span className="font-semibold" style={{ color: "var(--evoury-text)" }}>
              {t.typevaultEmbeddedHeading} ({fonts.length})
            </span>
            <div className="flex items-center gap-2">
              <span style={{ color: "var(--evoury-text-dim)" }}>{t.typevaultActiveScope}</span>
              <select
                aria-label={t.typevaultScopeAria}
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="rounded border px-2 py-1 outline-none"
                style={{ background: "var(--evoury-bg)", borderColor: "var(--evoury-border)", color: "var(--evoury-text)" }}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr style={{ background: "var(--evoury-bg)", color: "var(--evoury-text-dim)" }}>
                  <th className="text-start px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--evoury-border)" }}>{t.typevaultColFont}</th>
                  <th className="text-start px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--evoury-border)" }}>{t.typevaultColFormat}</th>
                  <th className="text-end px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--evoury-border)" }}>{t.typevaultColSize}</th>
                  <th className="text-start px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--evoury-border)" }}>{t.typevaultColLicense}</th>
                  <th className="text-end px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--evoury-border)" }}>{t.typevaultColActivation}</th>
                </tr>
              </thead>
              <tbody>
                {fonts.map((f) => {
                  const conflict = conflicts.find((c) => c.fontFile === f.fileName);
                  const active = activeSet.has(f.fileName);
                  const conflictText =
                    conflict?.severity === "blocked"
                      ? t.typevaultConflictBlocked
                      : conflict?.severity === "warning"
                        ? t.typevaultConflictWarn
                        : t.typevaultConflictOk;
                  return (
                    <tr key={f.fileName} className="border-b" style={{ borderColor: "var(--evoury-border)" }}>
                      <td className="px-4 py-2.5">
                        <div className="font-medium" style={{ color: "var(--evoury-text)" }}>{f.family}</div>
                        <div className="text-[11px] font-mono" style={{ color: "var(--evoury-text-dim)" }}>
                          {f.fileName} · {f.assetIds.length} {t.typevaultPacksSuffix}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 font-mono" style={{ color: "var(--evoury-text-dim)" }}>{f.format}</td>
                      <td className="px-4 py-2.5 text-end tabular-nums" style={{ color: "var(--evoury-text-dim)" }}>{formatBytes(f.size)}</td>
                      <td className="px-4 py-2.5">
                        <div
                          className="flex items-center gap-1.5"
                          style={{
                            color:
                              conflict?.severity === "blocked"
                                ? "var(--evoury-error)"
                                : conflict?.severity === "warning"
                                  ? "var(--evoury-warning)"
                                  : "var(--evoury-success)",
                          }}
                        >
                          {conflict?.severity === "blocked" ? (
                            <XCircle className="w-3.5 h-3.5 shrink-0" />
                          ) : conflict?.severity === "warning" ? (
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{conflictText}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-end">
                        <button
                          type="button"
                          onClick={() => selectedProjectId && toggleProjectFont(selectedProjectId, f.fileName)}
                          className="px-2.5 py-1 rounded border text-[11px] cursor-pointer"
                          style={{
                            borderColor: active ? "var(--evoury-accent)" : "var(--evoury-border)",
                            background: active ? "var(--evoury-accent-glow)" : "transparent",
                            color: active ? "var(--evoury-accent)" : "var(--evoury-text-dim)",
                          }}
                        >
                          {active ? t.typevaultActiveInProject : t.typevaultActivate}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
