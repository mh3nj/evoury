import { useEffect, useState, type CSSProperties } from "react";
import {
  Box,
  FileArchive,
  FileCode2,
  FileText,
  Image as ImageIcon,
  Type,
} from "lucide-react";
import { assetPreviewSrc, assetThumbSrc } from "../lib/preview-url";
import type { ArchiveFormat, Asset } from "../types/evoury";

type PreviewAsset = Pick<Asset, "name" | "archiveFormat" | "previewUrl" | "previewThumbUrl">;

function FormatIcon({
  format,
  className,
}: {
  format: ArchiveFormat;
  className?: string;
}) {
  const props = { className, strokeWidth: 1.4, "aria-hidden": true } as const;
  switch (format) {
    case "image":
      return <ImageIcon {...props} />;
    case "font":
      return <Type {...props} />;
    case "model3d":
      return <Box {...props} />;
    case "code":
      return <FileCode2 {...props} />;
    case "document":
      return <FileText {...props} />;
    default:
      return <FileArchive {...props} />;
  }
}

/**
 * Renders a real asset preview/thumbnail through the Tauri asset protocol and
 * falls back to a clean format icon when no preview exists or the image fails.
 */
export function AssetPreview({
  asset,
  useThumb = true,
  className,
  style,
  alt,
  draggable = false,
  iconClassName = "w-8 h-8",
  emptyLabel,
}: {
  asset: PreviewAsset;
  /** Use `previewThumbUrl` (with fallback to the full preview) when true. */
  useThumb?: boolean;
  className?: string;
  style?: CSSProperties;
  alt?: string;
  draggable?: boolean;
  iconClassName?: string;
  /** Optional caption shown under the fallback icon (for example in the viewer). */
  emptyLabel?: string;
}) {
  const src = useThumb ? assetThumbSrc(asset) : assetPreviewSrc(asset);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    const fallbackClass = className ?? "w-full h-full";
    return (
      <div
        className={`items-center justify-center overflow-hidden ${fallbackClass}`}
        style={{
          background: "color-mix(in srgb, var(--evoury-surface) 62%, var(--evoury-bg))",
          display: "flex",
          ...style,
        }}
        role="img"
        aria-label={asset.name}
      >
        <div className="flex flex-col items-center justify-center gap-2">
          <FormatIcon format={asset.archiveFormat} className={iconClassName} />
          {emptyLabel && (
            <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
              {emptyLabel}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt ?? asset.name}
      loading={useThumb ? "lazy" : undefined}
      decoding="async"
      draggable={draggable}
      referrerPolicy="no-referrer"
      className={className}
      style={style}
      onError={() => setFailed(true)}
    />
  );
}
