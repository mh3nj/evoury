import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  desktopCommands,
  fromRustAsset,
  fromRustCollection,
  fromRustNote,
  fromRustProject,
  fromRustRoot,
  fromRustSavedSearch,
  fromRustTask,
  isTauriDesktop,
  tauriInvoke,
  toRustAsset,
  toRustCollection,
  toRustNote,
  toRustProject,
  toRustRoot,
  toRustSavedSearch,
  toRustTask,
  type RustAsset,
} from "./tauri-bridge";
import type { Asset, Collection, LibraryRoot, Project, SavedSearch, StudioNote, TaskItem } from "../types/evoury";

describe("tauri-bridge DTO mappers", () => {
  it("round-trips Asset fields across TS and Rust shapes", () => {
    const sample: Asset = {
      id: "asset-1",
      stableKey: "brand::pack",
      name: "Brand Pack",
      folder: "Brand",
      rootId: "root-studio",
      archivePath: "/vault/Brand/Brand Pack.7z",
      archiveFormat: "7z",
      isSplitVolume: false,
      fileSize: 2048,
      sourceSize: 4096,
      modifiedAt: "2026-01-01T12:00:00Z",
      previewUrl: "/previews/pack.png",
      previewThumbUrl: "/previews/pack.thumb.png",
      viewerKind: "archive",
      hasSidecar: true,
      integrity: "crc_mismatch",
      lastVerifiedAt: "2026-01-02T00:00:00Z",
      dominantColors: ["#112233"],
      phash: "abcdef",
      tags: ["branding"],
      autoTags: ["7z", "verified-license"],
      rating: 5,
      favorite: true,
      notes: "Client master",
      collectionIds: ["col-1"],
      projectIds: ["proj-1"],
      customFields: {},
      stackKey: "brand-pack",
      versionLabel: "v2",
      versionOrder: 2,
      trashed: false,
      contents: [
        { path: "SOURCE/logo.ai", size: 1024, category: "transformable", crc32: "AABBCCDD" },
        { path: "FONTS/Inter.ttf", size: 512, category: "preservable" },
        { path: "LICENSE/LICENSE.txt", size: 120, category: "license_doc", sampleContent: "Royalty-free commercial use license." },
      ],
    };

    const rust = toRustAsset(sample);
    assert.equal(rust.libraryId, "root-studio");
    assert.equal(rust.sizeBytes, 2048);
    assert.equal(rust.integrityStatus, "mismatch");
    assert.equal(rust.slideLabel, "v2");
    assert.deepEqual(rust.smartTags, ["7z", "verified-license"]);
    assert.equal(rust.contents[0].category, "design");
    assert.equal(rust.contents[1].category, "font");
    assert.equal(rust.contents[2].category, "document");
    assert.equal(rust.licenseFile, "LICENSE/LICENSE.txt");
    assert.equal(rust.licenseText, "Royalty-free commercial use license.");
    assert.equal(rust.previewThumbUrl, "/previews/pack.thumb.png");

    const back = fromRustAsset(rust);
    assert.equal(back.rootId, sample.rootId);
    assert.equal(back.fileSize, sample.fileSize);
    assert.equal(back.integrity, "crc_mismatch");
    assert.equal(back.versionLabel, "v2");
    assert.equal(back.previewThumbUrl, "/previews/pack.thumb.png");
    assert.deepEqual(back.autoTags, sample.autoTags);
    assert.equal(back.contents[2].sampleContent, "Royalty-free commercial use license.");
  });

  it("maps scanned formats to viewer kinds and drops legacy placeholder previews", () => {
    const image = fromRustAsset({
      id: "img-1",
      name: "Hero",
      folder: "",
      archivePath: "D:/Lib/hero.png",
      archiveFormat: "image",
      sizeBytes: 10,
      previewUrl: "D:/Lib/hero.png",
      previewThumbUrl: "D:/Lib/hero.thumb.avif",
      tags: [],
      smartTags: [],
      rating: 0,
      favorite: false,
      notes: "",
      libraryId: "root-1",
      collectionIds: [],
      projectIds: [],
      contents: [],
      integrityStatus: "unverified",
      lastVerifiedAt: null,
      sidecarPath: null,
      hasSidecar: false,
      isSplitVolume: false,
      dominantColors: [],
      phash: null,
      crc32Root: null,
      sha256: null,
      stackKey: null,
      stackLabel: null,
      slideLabel: null,
      versionOrder: 0,
      licenseText: null,
      licenseFile: null,
      trashed: false,
      trashedAt: null,
      createdAt: "",
      modifiedAt: "",
      history: [],
    });
    assert.equal(image.archiveFormat, "image");
    assert.equal(image.viewerKind, "image");
    assert.equal(image.previewUrl, "D:/Lib/hero.png");
    assert.equal(image.previewThumbUrl, "D:/Lib/hero.thumb.avif");

    const legacy: RustAsset = {
      ...toRustAsset(image),
      previewUrl: "data:image/svg+xml;charset=utf-8,%3Csvg%3E",
      previewThumbUrl: null,
    };
    const cleaned = fromRustAsset(legacy);
    assert.equal(cleaned.previewUrl, "");
    assert.equal(cleaned.previewThumbUrl, undefined);
    assert.equal(
      toRustAsset({ ...image, previewUrl: "data:image/svg+xml;charset=utf-8,x" }).previewUrl,
      null,
    );

    const font = fromRustAsset({ ...toRustAsset(image), archiveFormat: "font" });
    assert.equal(font.archiveFormat, "font");
    assert.equal(font.viewerKind, "font");
    const model = fromRustAsset({ ...toRustAsset(image), archiveFormat: "model3d" });
    assert.equal(model.archiveFormat, "model3d");
    assert.equal(model.viewerKind, "model3d");
    const doc = fromRustAsset({ ...toRustAsset(image), archiveFormat: "document" });
    assert.equal(doc.archiveFormat, "document");
    assert.equal(doc.viewerKind, "code");
  });

  it("round-trips StudioNote JSON envelope and falls back cleanly for plain markdown", () => {
    const note: StudioNote = {
      id: "note-1",
      title: "Handoff notes",
      body: "Check font licenses before export.",
      category: "license",
      pinned: true,
      assetId: "asset-1",
      projectId: "proj-1",
      updatedAt: "2026-01-01T12:00:00Z",
    };

    const rust = toRustNote(note);
    const back = fromRustNote(rust);
    assert.deepEqual(back, note);

    const cliNote = fromRustNote({
      id: "note-cli",
      title: "CLI Note",
      body: "Plain markdown written from evoury-mcp",
      projectId: null,
      assetId: null,
      pinned: false,
      updatedAt: "2026-01-03T00:00:00Z",
    });
    assert.equal(cliNote.category, "general");
    assert.equal(cliNote.body, "Plain markdown written from evoury-mcp");
  });

  it("round-trips LibraryRoot, Collection, Project, TaskItem, and SavedSearch", () => {
    const root: LibraryRoot = { id: "r1", name: "Main", path: "/vault", online: true, lastScanAt: "2026-01-01T00:00:00Z" };
    const rootBack = fromRustRoot(toRustRoot(root));
    assert.equal(rootBack.online, true);
    assert.equal(rootBack.path, "/vault");
    assert.equal(rootBack.lastScanAt, "2026-01-01T00:00:00Z");

    const neverScanned: LibraryRoot = { id: "r2", name: "Fresh", path: "/fresh", online: true, lastScanAt: "" };
    assert.equal(toRustRoot(neverScanned).lastScanAt, null);
    assert.equal(fromRustRoot({ ...toRustRoot(neverScanned), lastScanAt: null }).lastScanAt, "");

    const col: Collection = { id: "c1", name: "Smart", kind: "smart", query: "tag:brand" };
    const colBack = fromRustCollection(toRustCollection(col));
    assert.deepEqual(colBack, col);

    const proj: Project = { id: "p1", name: "Alpha", client: "Acme", status: "review", assetIds: ["a1"] };
    const dummyAsset = fromRustAsset({
      ...toRustAsset({
        id: "a1",
        stableKey: "x::a1",
        name: "A1",
        folder: "X",
        rootId: "r1",
        archivePath: "/a1.7z",
        archiveFormat: "7z",
        fileSize: 10,
        sourceSize: 10,
        modifiedAt: "2026-01-01T00:00:00Z",
        previewUrl: "",
        viewerKind: "archive",
        hasSidecar: false,
        contents: [],
        integrity: "verified",
        lastVerifiedAt: null,
        dominantColors: [],
        phash: "",
        tags: [],
        autoTags: [],
        rating: 0,
        favorite: false,
        notes: "",
        collectionIds: [],
        projectIds: ["p1"],
        customFields: {},
        stackKey: null,
        versionLabel: null,
        versionOrder: 0,
      }),
    });
    const projBack = fromRustProject(toRustProject(proj), [dummyAsset]);
    assert.equal(projBack.status, "review");
    assert.deepEqual(projBack.assetIds, ["a1"]);

    const task: TaskItem = {
      id: "t1",
      title: "Verify checksums",
      done: true,
      priority: "high",
      dueDate: "2026-02-01",
      assetId: null,
      projectId: "p1",
      createdAt: "2026-01-01T00:00:00Z",
    };
    const taskBack = fromRustTask(toRustTask(task));
    assert.deepEqual(taskBack, task);

    const search: SavedSearch = { id: "s1", name: "High rated", query: "rating>=4" };
    assert.deepEqual(fromRustSavedSearch(toRustSavedSearch(search)), search);
  });
});

describe("tauri-bridge runtime guards", () => {
  it("reports non-desktop runtime in Node and rejects invoke outside Tauri", async () => {
    assert.equal(isTauriDesktop(), false);
    await assert.rejects(() => tauriInvoke("get_library_stats"), /Tauri IPC unavailable/);
    assert.equal(Object.keys(desktopCommands).length, 51);
  });
});
