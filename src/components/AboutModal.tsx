import { useEffect } from "react";
import { X } from "lucide-react";
import { EvouryLogo } from "./Logo";
import { getStrings } from "../lib/i18n";
import { APP_CREDITS, EVOURY_VERSION_TAG, KAELOVUN_VERSION_TAG, MCP_PROTOCOL_VERSION } from "../lib/version";
import { useEvouryStore } from "../store/useEvouryStore";

export function AboutModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const language = useEvouryStore((s) => s.language);
  const t = getStrings(language);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0, 0, 0, 0.34)", backdropFilter: "blur(6px)" }}
      role="dialog"
      aria-modal="true"
      aria-label={t.aboutTitle}
      onClick={onClose}
    >
      <div
        className="mac-sheet mac-animate-sheet w-full max-w-sm overflow-hidden p-6 text-center space-y-5 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t.ariaCloseAbout}
          className="absolute top-3 end-3 w-6 h-6 rounded-md flex items-center justify-center mac-hover-row cursor-pointer"
          style={{ color: "var(--evoury-text-dim)" }}
        >
          <X className="w-3.5 h-3.5" strokeWidth={1.7} />
        </button>

        <div className="flex flex-col items-center gap-2.5 pt-2">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center"
            style={{ background: "var(--evoury-bg)", boxShadow: "var(--mac-shadow-md)" }}
          >
            <EvouryLogo size={40} />
          </div>
          <div className="space-y-0.5">
            <h2 className="text-[22px] font-bold tracking-tight" style={{ color: "var(--evoury-text)" }}>
              Evoury
            </h2>
            <p className="text-[12px]" style={{ color: "var(--evoury-text-dim)" }}>
              {t.aboutVersion} {EVOURY_VERSION_TAG}
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-[100px_1fr] gap-x-3 gap-y-1.5 text-[11.5px] leading-[17px] text-start">
          <dt className="text-end font-medium" style={{ color: "var(--evoury-text-dim)" }}>{t.aboutCoreApp}</dt>
          <dd className="tabular-nums" style={{ color: "var(--evoury-text)" }}>Rust / Tauri {EVOURY_VERSION_TAG}</dd>

          <dt className="text-end font-medium" style={{ color: "var(--evoury-text-dim)" }}>{t.aboutPipeline}</dt>
          <dd className="tabular-nums" style={{ color: "var(--evoury-text)" }}>Kaelovun {KAELOVUN_VERSION_TAG} (Python)</dd>

          <dt className="text-end font-medium" style={{ color: "var(--evoury-text-dim)" }}>{t.aboutMcp}</dt>
          <dd className="tabular-nums" style={{ color: "var(--evoury-text)" }}>JSON-RPC {MCP_PROTOCOL_VERSION}</dd>

          <dt className="text-end font-medium" style={{ color: "var(--evoury-text-dim)" }}>{t.aboutCli}</dt>
          <dd style={{ color: "var(--evoury-text)" }}>evoury-cli {EVOURY_VERSION_TAG}</dd>

          <dt className="text-end font-medium" style={{ color: "var(--evoury-text-dim)" }}>{t.aboutLicense}</dt>
          <dd style={{ color: "var(--evoury-text)" }}>{t.aboutLicenseName}</dd>
        </dl>

        <p
          className="text-[11.5px] leading-relaxed px-2 pt-3"
          style={{ borderTop: "0.5px solid var(--mac-hairline)", color: "var(--evoury-text-dim)" }}
        >
          developed by {APP_CREDITS.author}(
          <a
            href={APP_CREDITS.authorUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:opacity-80"
            style={{ color: "var(--evoury-text)" }}
          >
            {APP_CREDITS.authorDomain}
          </a>
          ) from {APP_CREDITS.studio}(
          <a
            href={APP_CREDITS.studioUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:opacity-80"
            style={{ color: "var(--evoury-text)" }}
          >
            {APP_CREDITS.studioDomain}
          </a>
          ) and brand identity design of {APP_CREDITS.brand}(
          <a
            href={APP_CREDITS.brandUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:opacity-80"
            style={{ color: "var(--evoury-text)" }}
          >
            {APP_CREDITS.brandDomain}
          </a>
          ).
        </p>

        <button type="button" onClick={onClose} className="mac-btn px-5">
          {t.aboutDone}
        </button>
      </div>
    </div>
  );
}
