import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { formatBytes } from "../lib/catalog-logic";
import { getStrings } from "../lib/i18n";
import { serializeNamingReply } from "../lib/kaelovun-protocol";
import { findHistoryPrefixMatch, recallHistoryName } from "../lib/name-history";
import { useEvouryStore } from "../store/useEvouryStore";
import type { NamingPromptState } from "../types/evoury";
import { AssetPreview } from "./AssetPreview";

export function NamingHandoffModal({
  prompt,
  onReply,
}: {
  prompt: NamingPromptState;
  onReply: (action: "name" | "nameRest" | "skip" | "cancel", value?: string) => void;
}) {
  const language = useEvouryStore((s) => s.language);
  const nameHistory = useEvouryStore((s) => s.nameHistory);
  const t = getStrings(language);
  const [name, setName] = useState(prompt.defaultName);
  const [historyIndex, setHistoryIndex] = useState<number | null>(null);
  const draftRef = useRef(prompt.defaultName);

  useEffect(() => {
    setName(prompt.defaultName);
    setHistoryIndex(null);
    draftRef.current = prompt.defaultName;
  }, [prompt.jobId, prompt.defaultName]);

  const handleChange = (value: string) => {
    setName(value);
    setHistoryIndex(null);
    draftRef.current = value;
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      if (e.altKey || e.ctrlKey || e.metaKey || nameHistory.length === 0) return;
      e.preventDefault();
      const direction = e.key === "ArrowUp" ? "up" : "down";
      if (direction === "up" && historyIndex === null) {
        draftRef.current = name;
      }
      const recalled = recallHistoryName(nameHistory, historyIndex, direction, draftRef.current);
      setHistoryIndex(recalled.index);
      if (recalled.value !== null) setName(recalled.value);
      return;
    }
    if (e.key === "Tab") {
      if (e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
      const match = findHistoryPrefixMatch(nameHistory, name);
      if (!match) return;
      e.preventDefault();
      setName(match);
      setHistoryIndex(null);
      draftRef.current = match;
      return;
    }
    if (e.key === "Enter" && name.trim()) onReply("name", name.trim());
  };

  const previewJson = serializeNamingReply({ action: "name", jobId: prompt.jobId, value: name });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0, 0, 0, 0.36)", backdropFilter: "blur(6px)" }}
      role="dialog"
      aria-modal="true"
      aria-label={t.namingTitle}
    >
      <div className="mac-sheet mac-animate-sheet w-full max-w-2xl overflow-hidden">
        <div className="px-5 py-3.5" style={{ borderBottom: "0.5px solid var(--mac-hairline)" }}>
          <h2 className="text-[15px] font-semibold tracking-tight" style={{ color: "var(--evoury-text)" }}>
            {t.namingTitle}
          </h2>
          <p className="text-[11px] mt-0.5" style={{ color: "var(--evoury-text-dim)" }}>
            {t.namingPaused}: <span className="font-mono">{prompt.sourceFile}</span>
          </p>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-5 gap-5">
          <div className="md:col-span-2 rounded-lg overflow-hidden" style={{ boxShadow: "var(--mac-shadow-sm)", background: "var(--evoury-bg)" }}>
            <AssetPreview
              asset={{
                name: prompt.defaultName,
                archiveFormat: "image",
                previewUrl: prompt.previewUrl,
                previewThumbUrl: prompt.previewThumbUrl,
              }}
              useThumb
              alt={prompt.defaultName}
              className="w-full h-44 object-contain"
              iconClassName="w-10 h-10"
            />
            <div className="px-3 py-2 text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
              Preview: AVIF. Archive: .{prompt.targetFormat}
            </div>
          </div>

          <div className="md:col-span-3 flex flex-col gap-3">
            <label className="space-y-1">
              <span className="text-[12px] font-medium" style={{ color: "var(--evoury-text)" }}>
                {t.namingFinalName}
              </span>
              <input
                type="text"
                autoFocus
                value={name}
                onChange={(e) => handleChange(e.target.value)}
                onKeyDown={handleKeyDown}
                className="mac-input w-full h-8 px-3 text-[13px]"
              />
              <span
                className="block text-[10px] leading-snug pt-0.5"
                style={{ color: "var(--evoury-text-tertiary)" }}
              >
                {t.namingHistoryHint}
              </span>
            </label>

            <div className="space-y-1">
              <div className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
                {t.namingEntries} ({prompt.detectedFiles.length})
              </div>
              <div
                className="rounded-lg overflow-auto max-h-28 text-[11px]"
                style={{ background: "var(--evoury-bg)", boxShadow: "var(--mac-edge-ring)" }}
              >
                {prompt.detectedFiles.map((f, i) => (
                  <div
                    key={f.path}
                    className="px-2.5 py-1.5 flex items-center justify-between gap-2"
                    style={{ borderTop: i > 0 ? "0.5px solid var(--mac-hairline)" : undefined }}
                  >
                    <span className="font-mono truncate" style={{ color: "var(--evoury-text)" }}>{f.path}</span>
                    <span className="tabular-nums shrink-0" style={{ color: "var(--evoury-text-dim)" }}>{formatBytes(f.size)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div
              className="text-[10px] font-mono truncate px-2.5 py-1.5 rounded-md"
              style={{ background: "var(--evoury-bg)", boxShadow: "var(--mac-edge-ring)", color: "var(--evoury-text-dim)" }}
            >
              stdin: {previewJson}
            </div>
          </div>
        </div>

        <div
          className="px-5 py-3 flex items-center justify-between gap-3"
          style={{ borderTop: "0.5px solid var(--mac-hairline)", background: "color-mix(in srgb, var(--evoury-bg) 55%, var(--evoury-surface))" }}
        >
          <button type="button" onClick={() => onReply("cancel")} className="mac-btn" style={{ color: "var(--evoury-error)" }}>
            {t.namingCancel}
          </button>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => onReply("nameRest", name.trim() || prompt.defaultName)}
              className="mac-btn"
            >
              {t.namingUseDefaultsRest}
            </button>
            <button type="button" onClick={() => onReply("skip")} className="mac-btn">
              {t.namingSkip}
            </button>
            <button
              type="button"
              onClick={() => onReply("name", name.trim() || prompt.defaultName)}
              className="mac-btn-primary"
            >
              {t.namingConfirm}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
