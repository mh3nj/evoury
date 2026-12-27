/**
 * Preview URL helpers.
 *
 * Catalog assets store real file paths on disk (for example a Kaelovun
 * `Name.avif` preview and its `Name.thumb.avif` thumbnail). A webview cannot
 * load a raw disk path in `<img src>`, so every preview render site converts
 * the path through Tauri's asset protocol at render time.
 */

export interface PreviewRef {
  path?: string | null;
  /** Small grid thumbnail (Kaelovun's `Name.thumb.avif`), when one exists. */
  thumb?: string | null;
}

interface TauriInternalsLike {
  invoke?: (...args: unknown[]) => unknown;
  convertFileSrc?: (filePath: string, protocol?: string) => string;
}

function getTauriInternals(): TauriInternalsLike | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { __TAURI_INTERNALS__?: TauriInternalsLike }).__TAURI_INTERNALS__;
}

/** Older v2 builds wrote fake SVG placeholder cards into `preview_url`. */
export function isLegacyPlaceholderPreview(value: string | null | undefined): boolean {
  return typeof value === "string" && value.trim().toLowerCase().startsWith("data:image/svg+xml");
}

function isPassThroughUrl(value: string): boolean {
  return /^(?:https?:|data:|blob:|asset:)/i.test(value);
}

function isWindowsAbsolutePath(value: string): boolean {
  return /^[A-Za-z]:[\\/]/.test(value) || value.startsWith("\\\\");
}

/**
 * Convert a stored preview path to a URL the webview can load.
 * Returns `null` when there is no usable preview (missing path, legacy SVG
 * placeholder, or a disk path in web-only mode).
 */
export function previewSrc(path?: string | null): string | null {
  if (typeof path !== "string") return null;
  const raw = path.trim();
  if (!raw) return null;
  if (isLegacyPlaceholderPreview(raw)) return null;
  if (isPassThroughUrl(raw)) return raw;

  const internals = getTauriInternals();
  const desktop = Boolean(internals?.invoke);
  if (!desktop) {
    // Web mode cannot read local disk files. Relative/static web paths (for
    // example `/preview.jpg`) still work as normal URLs.
    if (isWindowsAbsolutePath(raw)) return null;
    if (raw.startsWith("\\\\")) return null;
    return raw;
  }

  if (typeof internals?.convertFileSrc === "function") {
    try {
      return internals.convertFileSrc(raw);
    } catch {
      // Fall through to the manual asset-protocol URL.
    }
  }

  const encoded = encodeURIComponent(raw);
  return isWindowsAbsolutePath(raw)
    ? `http://asset.localhost/${encoded}`
    : `asset://localhost/${encoded}`;
}

/** The small thumbnail when there is one, otherwise the full preview. */
export function thumbSrc(preview?: PreviewRef | null): string | null {
  if (!preview) return null;
  return previewSrc(preview.thumb || preview.path);
}

type AssetPreviewFields = {
  previewUrl?: string | null;
  previewThumbUrl?: string | null;
};

/** Full-size preview URL for an asset. */
export function assetPreviewSrc(asset?: AssetPreviewFields | null): string | null {
  return previewSrc(asset?.previewUrl);
}

/** Grid/list thumbnail URL for an asset, falling back to the full preview. */
export function assetThumbSrc(asset?: AssetPreviewFields | null): string | null {
  return thumbSrc(
    asset ? { path: asset.previewUrl, thumb: asset.previewThumbUrl } : null,
  );
}

/** True when the asset has a real preview path (not empty, not a legacy placeholder). */
export function hasPreview(asset?: AssetPreviewFields | null): boolean {
  const raw = asset?.previewUrl;
  return Boolean(raw && raw.trim() && !isLegacyPlaceholderPreview(raw));
}
