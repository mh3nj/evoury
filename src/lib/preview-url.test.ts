import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  assetPreviewSrc,
  assetThumbSrc,
  hasPreview,
  isLegacyPlaceholderPreview,
  previewSrc,
  thumbSrc,
} from "./preview-url";

function installDesktop(convertFileSrc?: (filePath: string, protocol?: string) => string) {
  (globalThis as { window?: unknown }).window = {
    __TAURI_INTERNALS__: {
      invoke: async () => null,
      ...(convertFileSrc ? { convertFileSrc } : {}),
    },
  };
}

describe("preview-url helpers", () => {
  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
  });

  it("rejects empty paths and legacy placeholder cards", () => {
    assert.equal(previewSrc(null), null);
    assert.equal(previewSrc(""), null);
    assert.equal(previewSrc("data:image/svg+xml;charset=utf-8,%3Csvg%3E"), null);
    assert.equal(previewSrc("data:image/svg+xml;base64,abc"), null);
    assert.equal(isLegacyPlaceholderPreview("data:image/svg+xml,..."), true);
    assert.equal(isLegacyPlaceholderPreview("D:/Vault/Pack.avif"), false);
    assert.equal(hasPreview({ previewUrl: "data:image/svg+xml;charset=utf-8,x" }), false);
    assert.equal(hasPreview({ previewUrl: "D:/Vault/Pack.avif" }), true);
    assert.equal(hasPreview({ previewUrl: "" }), false);
  });

  it("passes through web URLs and hides disk paths in web mode", () => {
    assert.equal(previewSrc("https://cdn.example.com/a.png"), "https://cdn.example.com/a.png");
    assert.equal(previewSrc("http://localhost:5173/a.png"), "http://localhost:5173/a.png");
    assert.equal(previewSrc("blob:https://example.com/id"), "blob:https://example.com/id");
    assert.equal(previewSrc("data:image/png;base64,aaaa"), "data:image/png;base64,aaaa");
    assert.equal(previewSrc("/preview.jpg"), "/preview.jpg");
    assert.equal(previewSrc("C:\\Library\\Pack.avif"), null);
    assert.equal(previewSrc("\\\\server\\share\\Pack.avif"), null);
  });

  it("uses Tauri convertFileSrc when available", () => {
    installDesktop(
      (path: string, protocol = "asset") => `${protocol}://converted/${encodeURIComponent(path)}`,
    );
    const pack = "C:\\Library\\Pack.avif";
    const thumb = "C:\\Library\\Pack.thumb.avif";
    assert.equal(previewSrc(pack), "asset://converted/" + encodeURIComponent(pack));
    assert.equal(
      thumbSrc({ path: pack, thumb }),
      "asset://converted/" + encodeURIComponent(thumb),
    );
    assert.equal(
      thumbSrc({ path: pack, thumb: null }),
      "asset://converted/" + encodeURIComponent(pack),
    );
    assert.equal(
      assetThumbSrc({ previewUrl: pack, previewThumbUrl: thumb }),
      "asset://converted/" + encodeURIComponent(thumb),
    );
    assert.equal(
      assetPreviewSrc({ previewUrl: pack, previewThumbUrl: thumb }),
      "asset://converted/" + encodeURIComponent(pack),
    );
    assert.equal(thumbSrc({ path: pack }), "asset://converted/" + encodeURIComponent(pack));
    assert.equal(thumbSrc(null), null);
  });

  it("falls back to the asset protocol URL shape when convertFileSrc is missing", () => {
    installDesktop();
    assert.equal(
      previewSrc("C:\\Library\\Pack.avif"),
      "http://asset.localhost/" + encodeURIComponent("C:\\Library\\Pack.avif"),
    );
    assert.equal(
      previewSrc("/home/me/Pack.avif"),
      "asset://localhost/" + encodeURIComponent("/home/me/Pack.avif"),
    );
  });
});
