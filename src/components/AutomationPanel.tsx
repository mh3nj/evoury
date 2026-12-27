import { useState } from "react";
import { Play, Plus } from "lucide-react";
import { SEED_WORKSTATIONS } from "../data/seed";
import { getStrings } from "../lib/i18n";
import { formatComboParts } from "../lib/shortcuts";
import { useEvouryStore } from "../store/useEvouryStore";

export function AutomationPanel() {
  const {
    macros,
    pipelines,
    templates,
    plugins,
    shortcuts,
    activity,
    selectedAssetIds,
    language,
    runMacroOnSelected,
    addMacro,
    togglePipelineStage,
    togglePlugin,
    applyTemplateToAssets,
    applyWorkstation,
  } = useEvouryStore();

  const t = getStrings(language);
  const [tab, setTab] = useState<"pipelines" | "macros" | "templates" | "plugins" | "workstations" | "activity">("pipelines");
  const [macroName, setMacroName] = useState("");
  const [macroAction, setMacroAction] = useState("tag.add");
  const [macroParam, setMacroParam] = useState("verified-release");

  const tabs = [
    ["pipelines", t.autoTabPipelines],
    ["macros", t.autoTabMacros],
    ["templates", t.autoTabTemplates],
    ["plugins", t.autoTabPlugins],
    ["workstations", t.autoTabWorkstations],
    ["activity", t.autoTabActivity],
  ] as const;

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold" style={{ color: "var(--evoury-text)" }}>
          {t.autoTitle}
        </h1>
        <p className="text-sm mt-1" style={{ color: "var(--evoury-text-dim)" }}>
          {t.autoSubtitle}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1 border-b pb-2" style={{ borderColor: "var(--mac-hairline)" }}>
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className="px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer"
            style={{
              background: tab === id ? "var(--evoury-accent-glow)" : "transparent",
              color: tab === id ? "var(--evoury-accent)" : "var(--evoury-text-dim)",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "pipelines" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {pipelines.map((p) => (
            <div key={p.id} className="mac-card p-4 space-y-3">
              <div>
                <div className="text-sm font-semibold" style={{ color: "var(--evoury-text)" }}>{p.name}</div>
                <div className="text-xs mt-0.5" style={{ color: "var(--evoury-text-dim)" }}>{p.description}</div>
              </div>
              <div className="space-y-2 text-xs">
                {p.stages.map((st, idx) => (
                  <label key={st.id} className="flex items-center gap-2.5 cursor-pointer" style={{ color: st.enabled ? "var(--evoury-text)" : "var(--evoury-text-dim)" }}>
                    <input
                      type="checkbox"
                      checked={st.enabled}
                      onChange={() => togglePipelineStage(p.id, st.id)}
                    />
                    <span className="tabular-nums font-mono">{idx + 1}.</span> {st.label}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "macros" && (
        <div className="space-y-4">
          <div className="mac-card p-4 flex flex-wrap items-end gap-3 text-xs">
            <label className="space-y-1">
              <span style={{ color: "var(--evoury-text-dim)" }}>{t.autoMacroName}</span>
              <input
                type="text"
                value={macroName}
                onChange={(e) => setMacroName(e.target.value)}
                placeholder={t.autoMacroName}
                className="mac-input block px-3 h-8"
              />
            </label>
            <label className="space-y-1">
              <span style={{ color: "var(--evoury-text-dim)" }}>{t.autoStepAction}</span>
              <select
                value={macroAction}
                onChange={(e) => setMacroAction(e.target.value)}
                className="mac-input block px-2 h-8"
              >
                <option value="tag.add">tag.add</option>
                <option value="rating.set">rating.set</option>
                <option value="kaelovun.verify">kaelovun.verify</option>
                <option value="kaelovun.convert">kaelovun.convert</option>
              </select>
            </label>
            <label className="space-y-1">
              <span style={{ color: "var(--evoury-text-dim)" }}>{t.autoParameter}</span>
              <input
                type="text"
                value={macroParam}
                onChange={(e) => setMacroParam(e.target.value)}
                className="mac-input block px-3 h-8"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                if (!macroName.trim()) return;
                addMacro(macroName, macroAction, macroParam);
                setMacroName("");
              }}
              className="mac-btn-primary h-8"
            >
              <Plus className="w-3.5 h-3.5" /> {t.autoSaveMacro}
            </button>
          </div>
          <div className="mac-card divide-y" style={{ borderColor: "var(--mac-hairline)" }}>
            {macros.map((m) => (
              <div key={m.id} className="px-4 py-3 flex items-center justify-between gap-4 text-xs">
                <div>
                  <div className="font-semibold" style={{ color: "var(--evoury-text)" }}>{m.name}</div>
                  <div className="font-mono mt-0.5" style={{ color: "var(--evoury-text-dim)" }}>
                    {m.steps.map((s) => `${s.action}(${s.param})`).join(" -> ")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => runMacroOnSelected(m.id)}
                  className="mac-btn whitespace-nowrap"
                >
                  <Play className="w-3 h-3" /> {t.autoRun} ({selectedAssetIds.length})
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "templates" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {templates.map((tpl) => (
            <div key={tpl.id} className="mac-card p-4 space-y-2 text-xs">
              <div className="text-sm font-semibold" style={{ color: "var(--evoury-text)" }}>{tpl.name}</div>
              <div style={{ color: "var(--evoury-text-dim)" }}>
                {t.tags}: {tpl.tags.join(", ")} · {tpl.rating}★
              </div>
              <div style={{ color: "var(--evoury-text-dim)" }}>
                {Object.entries(tpl.customFields).map(([k, v]) => `${k}: ${v}`).join(" · ")}
              </div>
              <button
                type="button"
                onClick={() => applyTemplateToAssets(selectedAssetIds, tpl.id)}
                className="mac-btn mt-2"
                style={{ color: "var(--evoury-accent)" }}
              >
                {t.autoApplySelected} ({selectedAssetIds.length})
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === "plugins" && (
        <div className="mac-card divide-y" style={{ borderColor: "var(--mac-hairline)" }}>
          {plugins.map((pl) => (
            <div key={pl.id} className="px-4 py-3 flex items-center justify-between gap-4 text-xs">
              <div>
                <div className="font-semibold" style={{ color: "var(--evoury-text)" }}>
                  {pl.name} <span className="font-mono font-normal" style={{ color: "var(--evoury-text-dim)" }}>v{pl.version} · {pl.kind}</span>
                </div>
                <div className="mt-0.5" style={{ color: "var(--evoury-text-dim)" }}>{pl.description}</div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer shrink-0" style={{ color: "var(--evoury-text)" }}>
                <input type="checkbox" checked={pl.enabled} onChange={() => togglePlugin(pl.id)} />
                {pl.enabled ? t.autoEnabled : t.autoDisabled}
              </label>
            </div>
          ))}
        </div>
      )}

      {tab === "workstations" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <h2 className="text-sm font-semibold" style={{ color: "var(--evoury-text)" }}>{t.autoWorkstationPresets}</h2>
            {SEED_WORKSTATIONS.map((ws) => (
              <div key={ws.id} className="mac-card p-3.5 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-medium" style={{ color: "var(--evoury-text)" }}>{ws.name}</div>
                  <div style={{ color: "var(--evoury-text-dim)" }}>
                    {ws.viewMode} · {ws.gridSize}px · {ws.stackVersions ? t.stacks : "flat"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => applyWorkstation(ws)}
                  className="mac-btn"
                  style={{ color: "var(--evoury-accent)" }}
                >
                  {t.autoApply}
                </button>
              </div>
            ))}
          </div>
          <div className="space-y-3">
            <h2 className="text-sm font-semibold" style={{ color: "var(--evoury-text)" }}>{t.shortcutsTitle}</h2>
            <div className="mac-card divide-y text-xs" style={{ borderColor: "var(--mac-hairline)" }}>
              {shortcuts.map((sc) => (
                <div key={sc.id} className="px-3.5 py-2 flex items-center justify-between gap-2">
                  <span style={{ color: "var(--evoury-text)" }}>{sc.action}</span>
                  <kbd className="mac-kbd">{formatComboParts(sc.keys).join(" + ")}</kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "activity" && (
        <div className="mac-card divide-y text-xs" style={{ borderColor: "var(--mac-hairline)" }}>
          {activity.map((ev) => (
            <div key={ev.id} className="px-4 py-2.5 flex items-center justify-between gap-4">
              <div>
                <span className="font-medium" style={{ color: "var(--evoury-text)" }}>{ev.action}</span>
                <span style={{ color: "var(--evoury-text-dim)" }}> · {ev.detail}</span>
              </div>
              <span className="tabular-nums shrink-0 font-mono" style={{ color: "var(--evoury-text-dim)" }}>
                {new Date(ev.timestamp).toLocaleTimeString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
