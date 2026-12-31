import test from "node:test";
import assert from "node:assert/strict";
import {
  colorDistance,
  computeReorderStackMember,
  computeSetStackCover,
  computeSmartTags,
  computeStackMerge,
  computeUnstackAsset,
  detectDuplicates,
  extractEmbeddedFonts,
  findAutoStackSuggestions,
  findSimilarAssets,
  formatBytes,
  groupVersionStacks,
  hammingDistanceHex,
  makeStableKey,
  matchesDominantColor,
  mergeAssetMetadata,
  nameSimilarity,
  normalizeHexColor,
  paletteSimilarity,
  parseVersionInfo,
  pickKeepCandidate,
  sliceHydratedPage,
} from "./catalog-logic";
import { dhashFromPixels, paletteFromPixels } from "./palette";
import { searchAssetsFTS } from "./search";
import {
  INITIAL_PIPELINE_STATE,
  appendArchiveReport,
  normalizeInbox,
  parseNdjsonChunk,
  parseNdjsonLine,
  reducePipelineEvent,
  serializeNamingReply,
  toKaelovunReport,
  upsertInboxItem,
} from "./kaelovun-protocol";
import type { Asset, InboxItem, KaelovunEvent } from "../types/evoury";

function makeAsset(overrides: Partial<Asset> = {}): Asset {
  const name = overrides.name ?? "Sample Pack";
  return {
    id: overrides.id ?? "a1",
    stableKey: overrides.stableKey ?? makeStableKey(overrides.folder ?? "Mockups", name),
    name,
    folder: overrides.folder ?? "Mockups",
    rootId: "root-1",
    archivePath: `/lib/Mockups/${name}.7z`,
    archiveFormat: overrides.archiveFormat ?? "7z",
    fileSize: overrides.fileSize ?? 100_000,
    sourceSize: overrides.sourceSize ?? 200_000,
    modifiedAt: overrides.modifiedAt ?? "2026-10-01T12:00:00Z",
    previewUrl: "/preview.jpg",
    viewerKind: "image",
    hasSidecar: overrides.hasSidecar ?? true,
    contents: overrides.contents ?? [
      { path: "SOURCE/hero.psd", size: 120_000, category: "transformable", crc32: "AAAAAAAA" },
      { path: "FONTS/Roboto-Regular.ttf", size: 60_000, category: "preservable", crc32: "BBBBBBBB" },
      {
        path: "LICENSE/LICENSE.txt",
        size: 1_200,
        category: "license_doc",
        crc32: "CCCCCCCC",
        sampleContent: "Royalty-free commercial use license.",
      },
    ],
    integrity: overrides.integrity ?? "verified",
    lastVerifiedAt: "2026-10-01T12:00:00Z",
    dominantColors: overrides.dominantColors ?? ["#2A4B5C"],
    phash: overrides.phash ?? "0f0f0f0f",
    tags: overrides.tags ?? [],
    autoTags: overrides.autoTags ?? [],
    rating: overrides.rating ?? 0,
    favorite: overrides.favorite ?? false,
    notes: overrides.notes ?? "",
    collectionIds: overrides.collectionIds ?? [],
    projectIds: overrides.projectIds ?? [],
    customFields: {},
    stackKey: overrides.stackKey ?? null,
    versionLabel: overrides.versionLabel ?? null,
    versionOrder: overrides.versionOrder ?? 0,
  };
}

test("stableKey ignores archive format so RAR->7z keeps metadata", () => {
  assert.equal(makeStableKey("Fonts/Sans", "Inter Pack.rar"), makeStableKey("fonts/sans", "Inter Pack.7z"));
});

test("version parsing and stacking group Pack_v1, Pack_v2, Pack_final", () => {
  const v1 = parseVersionInfo("Brand_Deck_v1");
  const v2 = parseVersionInfo("Brand_Deck_v2");
  const fin = parseVersionInfo("Brand_Deck_final");
  assert.equal(v1.stackKey, v2.stackKey);
  assert.equal(v2.stackKey, fin.stackKey);
  assert.ok(fin.versionOrder > v2.versionOrder && v2.versionOrder > v1.versionOrder);

  const a1 = makeAsset({ id: "1", name: "Brand_Deck_v1", ...v1 });
  const a2 = makeAsset({ id: "2", name: "Brand_Deck_final", ...fin });
  const stacks = groupVersionStacks([a1, a2], true);
  assert.equal(stacks.length, 1);
  assert.equal(stacks[0].primary.id, "2");
  assert.equal(stacks[0].isStacked, true);
});

test("computeSmartTags detects fonts, PSD, license tier, and unverified status", () => {
  const asset = makeAsset({ integrity: "unverified" });
  const tags = computeSmartTags(asset);
  assert.ok(tags.includes("Has Fonts"));
  assert.ok(tags.includes("Contains PSD"));
  assert.ok(tags.includes("Commercial OK"));
  assert.ok(tags.includes("Unverified"));

  const noLic = makeAsset({
    contents: [{ path: "src/poster.psd", size: 5000, category: "transformable" }],
  });
  assert.ok(computeSmartTags(noLic).includes("Missing License"));
});

test("searchAssetsFTS finds files inside archive manifests and supports operators", () => {
  const a = makeAsset({ id: "a", name: "Box Mockup", archiveFormat: "7z", rating: 5 });
  const b = makeAsset({
    id: "b",
    name: "Poster Set",
    archiveFormat: "rar",
    contents: [{ path: "poster.ai", size: 1000, category: "transformable" }],
    autoTags: ["Missing License"],
  });
  a.autoTags = computeSmartTags(a);
  const hits = searchAssetsFTS([a, b], "Roboto.ttf");
  assert.equal(hits.length, 1);
  assert.equal(hits[0].asset.id, "a");
  assert.equal(hits[0].matchedInside[0], "FONTS/Roboto-Regular.ttf");

  assert.equal(searchAssetsFTS([a, b], "format:rar").length, 1);
  assert.equal(searchAssetsFTS([a, b], "rating>=4").length, 1);
  assert.equal(searchAssetsFTS([a, b], "has:font").length, 1);
  assert.equal(searchAssetsFTS([a, b], "has:license").length, 1);
});

test("detectDuplicates finds exact duplicates, picks 7z, and merges metadata", () => {
  const a = makeAsset({
    id: "a",
    name: "Lamp",
    archiveFormat: "rar",
    fileSize: 90_000,
    tags: ["client-a"],
    rating: 3,
    favorite: false,
    collectionIds: ["c1"],
  });
  const b = makeAsset({
    id: "b",
    name: "Lamp Copy",
    archiveFormat: "7z",
    fileSize: 75_000,
    tags: ["hero"],
    rating: 5,
    favorite: true,
    collectionIds: ["c2"],
  });
  const dupes = detectDuplicates([a, b]);
  assert.ok(dupes.some((d) => d.kind === "exact" && d.similarityPct === 100));
  const keep = pickKeepCandidate([a, b], "7z");
  assert.equal(keep.id, "b");
  const merged = mergeAssetMetadata(keep, [a]);
  assert.equal(merged.rating, 5);
  assert.equal(merged.favorite, true);
  assert.ok(merged.tags.includes("client-a") && merged.tags.includes("hero"));
  assert.ok(merged.collectionIds.includes("c1") && merged.collectionIds.includes("c2"));
});

test("extractEmbeddedFonts aggregates shared fonts across packages", () => {
  const fonts = extractEmbeddedFonts([
    makeAsset({ id: "a" }),
    makeAsset({ id: "b" }),
  ]);
  assert.equal(fonts[0].fileName, "Roboto-Regular.ttf");
  assert.equal(fonts[0].assetIds.length, 2);
});

test("hammingDistanceHex and formatBytes work accurately", () => {
  assert.equal(hammingDistanceHex("0f0f", "0f0e"), 1);
  assert.equal(hammingDistanceHex("0000", "ffff"), 16);
  assert.equal(formatBytes(1024 * 1024 * 12), "12 MB");
});

test("kaelovun NDJSON protocol parses events, pauses for name, and sanitizes reply", () => {
  const chunk = [
    "noise stderr line",
    JSON.stringify({ event: "start", jobId: "j1", stage: "Discover" }),
    JSON.stringify({ event: "awaiting_name", jobId: "j1", defaultName: "My Pack" }),
  ].join("\n");
  const events = parseNdjsonChunk(chunk);
  assert.equal(events.length, 2);
  let state = INITIAL_PIPELINE_STATE;
  for (const ev of events) {
    state = reducePipelineEvent(state, ev);
  }
  assert.equal(state.running, true);
  assert.equal(state.awaitingName, true);
  const reply = JSON.parse(
    serializeNamingReply({ action: "name", jobId: "j1", value: "Bad/Name:Here*" }),
  );
  assert.equal(reply.value, "Bad_Name_Here_");
});

test("pipeline reducer distinguishes success, failure, warnings, and cancellation", () => {
  const started = reducePipelineEvent(INITIAL_PIPELINE_STATE, {
    event: "start",
    jobId: "j1",
    timestamp: "t0",
    stage: "Discover",
  });
  assert.equal(started.status, "running");

  const withError = reducePipelineEvent(started, {
    event: "error",
    jobId: "j1",
    timestamp: "t1",
    message: "7-Zip failed to create archive",
  });
  assert.equal(withError.status, "failed");
  assert.equal(withError.stage, "Failed");

  const failedSummary = reducePipelineEvent(withError, {
    event: "summary",
    jobId: "j1",
    timestamp: "t2",
    summary: { processed: 0, failed: 1, warnings: 0, savedBytes: 0, durationSec: 122.27 },
  });
  assert.equal(failedSummary.status, "failed");
  assert.equal(failedSummary.stage, "Failed");
  assert.equal(failedSummary.running, false);
  assert.equal(failedSummary.pct, started.pct);
  assert.equal(failedSummary.lastSummary?.failed, 1);

  const summaryOnlyFailure = reducePipelineEvent(started, {
    event: "summary",
    jobId: "j1",
    timestamp: "t2",
    summary: { processed: 0, failed: 1, warnings: 0, savedBytes: 0, durationSec: 1 },
  });
  assert.equal(summaryOnlyFailure.status, "failed");

  const withWarning = reducePipelineEvent(started, {
    event: "warning",
    jobId: "j1",
    timestamp: "t1",
    message: "SAVE_TO_TEMPORARY_ARCHIVE_ERROR fallback used",
  });
  assert.equal(withWarning.warnings.length, 1);
  assert.equal(withWarning.status, "running");
  const completed = reducePipelineEvent(withWarning, {
    event: "summary",
    jobId: "j1",
    timestamp: "t2",
    summary: { processed: 2, failed: 0, warnings: 1, savedBytes: 2048, durationSec: 4 },
  });
  assert.equal(completed.status, "completed");
  assert.equal(completed.stage, "Completed");
  assert.equal(completed.pct, 100);

  const cancelled = reducePipelineEvent(started, {
    event: "cancelled",
    jobId: "j1",
    timestamp: "t1",
    message: "Ingest cancelled.",
  });
  assert.equal(cancelled.status, "cancelled");
  assert.equal(cancelled.stage, "Cancelled");
  assert.equal(cancelled.running, false);
});

function inboxItem(overrides: Partial<InboxItem> = {}): InboxItem {
  return {
    id: overrides.id ?? "i1",
    fileName: overrides.fileName ?? "poster.psd",
    size: 100,
    ext: "psd",
    detectedType: "design",
    addedAt: "2026-01-01T00:00:00.000Z",
    status: "queued",
    ...overrides,
  };
}

test("normalizeInbox drops pathless desktop rows, dedupes, and resets transient states", () => {
  const desktopRows = normalizeInbox(
    [
      inboxItem({ id: "a", path: "C:\\Work\\poster.psd", status: "processing" }),
      inboxItem({ id: "b", path: "c:/work/POSTER.PSD", status: "failed", error: "old" }),
      inboxItem({ id: "c", fileName: "missing-path.psd" }),
      inboxItem({ id: "d", path: "C:\\Work\\other.psd", status: "awaiting_name" }),
    ],
    true,
  );
  assert.deepEqual(
    desktopRows.map((i) => [i.id, i.status]),
    [
      ["a", "queued"],
      ["d", "queued"],
    ],
  );

  const webRows = normalizeInbox(
    [inboxItem({ id: "w1" }), inboxItem({ id: "w2" })],
    false,
  );
  assert.deepEqual(webRows.map((i) => i.id), ["w1"]);
});

test("normalizeInbox preserves skipped rows and revives them when re-added", () => {
  const skipped = inboxItem({
    id: "s1",
    path: "C:\\Work\\poster.psd",
    status: "skipped",
  });
  assert.equal(normalizeInbox([skipped], true)[0].status, "skipped");
  const revived = upsertInboxItem(
    [skipped],
    inboxItem({ id: "s2", path: "c:/work/poster.psd", status: "queued" }),
  );
  assert.equal(revived.length, 1);
  assert.equal(revived[0].id, "s1");
  assert.equal(revived[0].status, "queued");
});

test("upsertInboxItem ignores active duplicates and revives failed rows", () => {
  const queued = inboxItem({ id: "old", path: "C:\\Work\\poster.psd", status: "queued" });
  const duplicate = inboxItem({ id: "new", path: "c:/work/poster.psd", status: "queued" });
  const unchanged = upsertInboxItem([queued], duplicate);
  assert.equal(unchanged.length, 1);
  assert.equal(unchanged[0].id, "old");

  const failed = inboxItem({
    id: "old",
    path: "C:\\Work\\poster.psd",
    status: "failed",
    error: "7-Zip failed",
  });
  const revived = upsertInboxItem([failed], duplicate);
  assert.equal(revived.length, 1);
  assert.equal(revived[0].id, "old");
  assert.equal(revived[0].status, "queued");
  assert.equal(revived[0].error, undefined);

  const added = upsertInboxItem([failed], inboxItem({ id: "other", path: "C:\\Work\\new.psd" }));
  assert.equal(added.length, 2);
});

test("hydration page slice covers the overlap between first page and larger pages", () => {
  const rows = Array.from({ length: 998 }, (_, i) => i);
  const hover = sliceHydratedPage(rows.slice(0, 750), 1, 250);
  assert.deepEqual(hover, rows.slice(250, 750));
  const second = sliceHydratedPage(rows.slice(750, 998), 2, 250);
  assert.equal(second.length, 248);
  const merged = [...rows.slice(0, 250), ...hover, ...second];
  assert.equal(merged.length, 998);
  assert.deepEqual(merged, rows);
});

test("manual stacking supports drag-merge, cover pinning, reordering, and clean unstack", () => {
  const a = makeAsset({ id: "a", name: "Lamp Shot" });
  const b = makeAsset({ id: "b", name: "Ceramic Texture" });
  const c = makeAsset({ id: "c", name: "Stationery" });

  // Merge a onto b -> creates manual stack with b as cover
  const merged1 = computeStackMerge([a, b, c], "a", "b");
  assert.ok(merged1.stackKey);
  let stacks = groupVersionStacks(merged1.assets, true);
  assert.equal(stacks.length, 2);
  const stack1 = stacks.find((s) => s.isStacked)!;
  assert.equal(stack1.primary.id, "b");
  assert.equal(stack1.members.length, 2);

  // Merge c into same stack
  const merged2 = computeStackMerge(merged1.assets, "c", "b");
  stacks = groupVersionStacks(merged2.assets, true);
  assert.equal(stacks.length, 1);
  assert.equal(stacks[0].members.length, 3);

  // Pin c as cover -> moves c to slide 0
  const covered = computeSetStackCover(merged2.assets, "c");
  stacks = groupVersionStacks(covered, true);
  assert.equal(stacks[0].primary.id, "c");

  // Reorder c down (+1) -> c moves to slide 1
  const reordered = computeReorderStackMember(covered, "c", 1);
  stacks = groupVersionStacks(reordered, true);
  assert.equal(stacks[0].members[1].id, "c");

  // Unstack a -> b & c remain stacked; then unstack b -> unwraps lone c cleanly
  const un1 = computeUnstackAsset(reordered, "a");
  stacks = groupVersionStacks(un1, true);
  assert.equal(stacks.length, 2);
  const un2 = computeUnstackAsset(un1, "b");
  stacks = groupVersionStacks(un2, true);
  assert.equal(stacks.length, 3);
  assert.ok(stacks.every((s) => !s.isStacked));
});

test("drag version linking preserves both asset names and target cover", () => {
  const dragged = makeAsset({ id: "d1", name: "Aurora Poster Draft" });
  const target = makeAsset({ id: "t1", name: "Aurora Poster Final" });

  const merged = computeStackMerge([dragged, target], "d1", "t1");
  const byId = new Map(merged.assets.map((a) => [a.id, a]));
  assert.equal(byId.get("d1")?.name, "Aurora Poster Draft");
  assert.equal(byId.get("t1")?.name, "Aurora Poster Final");
  assert.equal(byId.get("t1")?.stackCover, true);
  assert.equal(byId.get("d1")?.stackCover, false);
  assert.equal(byId.get("d1")?.stackKey, merged.stackKey);
  assert.equal(byId.get("t1")?.stackKey, merged.stackKey);

  const stacks = groupVersionStacks(merged.assets, true);
  assert.equal(stacks.length, 1);
  assert.equal(stacks[0].primary.id, "t1");
  assert.equal(stacks[0].members.length, 2);
  assert.deepEqual(
    stacks[0].members.map((m) => m.name).sort(),
    ["Aurora Poster Draft", "Aurora Poster Final"],
  );
});

test("findAutoStackSuggestions detects unstacked exact and pHash matches and respects dismissals", () => {
  const base = makeAsset({ id: "p1", name: "Hero Packaging", phash: "0000ffff", archiveFormat: "7z" });
  const copy = makeAsset({ id: "p2", name: "Hero Packaging Copy", phash: "0000fffe", archiveFormat: "rar" });
  const diff = makeAsset({
    id: "p3",
    name: "Unrelated Lamp",
    phash: "ffff0000",
    sourceSize: 999,
    contents: [{ path: "lamp.obj", size: 999, category: "preservable", crc32: "99999999" }],
  });

  const found = findAutoStackSuggestions([base, copy, diff], []);
  assert.equal(found.length, 1);
  assert.equal(found[0].reason, "identical_crc");
  assert.equal(found[0].targetId, "p1"); // prefers 7z as target cover

  const dismissed = findAutoStackSuggestions([base, copy, diff], [found[0].id]);
  assert.equal(dismissed.length, 0);

  const alreadyStacked = findAutoStackSuggestions(
    [
      { ...base, stackKey: "hero" },
      { ...copy, stackKey: "hero" },
      diff,
    ],
    [],
  );
  assert.equal(alreadyStacked.length, 0);
});

test("findAutoStackSuggestions never treats missing pHashes as 100 percent matches", () => {
  const assetA = makeAsset({
    id: "n1",
    name: "Quarterly Invoice",
    folder: "Finance",
    dominantColors: [],
    phash: "",
    contents: [{ path: "invoice.pdf", size: 400, category: "license_doc", crc32: "11111111" }],
  });
  const assetB = makeAsset({
    id: "n2",
    name: "Ceramic Teapot Study",
    folder: "Renders",
    dominantColors: [],
    phash: "",
    contents: [{ path: "teapot.obj", size: 900, category: "preservable", crc32: "22222222" }],
  });
  assert.equal(findAutoStackSuggestions([assetA, assetB], []).length, 0);

  // Two versioned names in the same folder with matching palettes still qualify.
  const versionedA = makeAsset({
    id: "v1",
    name: "Aurora Poster",
    folder: "Posters",
    dominantColors: ["#A66544", "#E4DDD2"],
    phash: "",
    contents: [{ path: "a.psd", size: 500, category: "transformable", crc32: "AAAA1111" }],
  });
  const versionedB = makeAsset({
    id: "v2",
    name: "Aurora Poster v2",
    folder: "Posters",
    dominantColors: ["#A66544", "#E4DDD2"],
    phash: "",
    archiveFormat: "rar",
    contents: [{ path: "b.psd", size: 520, category: "transformable", crc32: "BBBB2222" }],
  });
  const suggestions = findAutoStackSuggestions([versionedA, versionedB], []);
  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].reason, "visual_match");
  assert.equal(suggestions[0].targetId, "v1");
  assert.ok(suggestions[0].similarityPct >= 84);
});

test("findAutoStackSuggestions uses bucketed candidates in large libraries", () => {
  const fillers: Asset[] = [];
  for (let i = 0; i < 1600; i++) {
    fillers.push(
      makeAsset({
        id: `filler-${i}`,
        name: `Catalog Item ${i}`,
        folder: `Folder ${i % 20}`,
        phash: "",
        dominantColors: [],
        sourceSize: 10_000 + i,
        contents: [{ path: `file-${i}.psd`, size: 100 + i, category: "transformable", crc32: `A${i}` }],
      }),
    );
  }
  const crcA = makeAsset({
    id: "bucket-crc-a",
    name: "Zeta Mockup",
    folder: "Zeta",
    archiveFormat: "7z",
    sourceSize: 777,
    contents: [{ path: "scene.psd", size: 777, category: "transformable", crc32: "DEADBEEF" }],
  });
  const crcB = makeAsset({
    id: "bucket-crc-b",
    name: "Zeta Mockup Copy",
    folder: "Zeta",
    archiveFormat: "rar",
    sourceSize: 777,
    contents: [{ path: "scene.psd", size: 777, category: "transformable", crc32: "DEADBEEF" }],
  });
  const visualA = makeAsset({
    id: "bucket-visual-a",
    name: "Omega Light",
    folder: "Omega",
    archiveFormat: "7z",
    sourceSize: 900,
    phash: "0000000000000000",
    contents: [{ path: "omega-a.psd", size: 900, category: "transformable", crc32: "AAAA0001" }],
  });
  const visualB = makeAsset({
    id: "bucket-visual-b",
    name: "Omega Light Alt",
    folder: "Omega",
    archiveFormat: "rar",
    sourceSize: 950,
    phash: "0000000000000001",
    contents: [{ path: "omega-b.psd", size: 950, category: "transformable", crc32: "AAAA0002" }],
  });

  const started = Date.now();
  const found = findAutoStackSuggestions(
    [...fillers, crcA, crcB, visualA, visualB],
    [],
  );
  const elapsed = Date.now() - started;
  const byPair = new Set(found.map((s) => `${s.targetId}+${s.sourceId}`));
  assert.ok(byPair.has("bucket-crc-a+bucket-crc-b"));
  assert.ok(
    byPair.has("bucket-visual-b+bucket-visual-a") || byPair.has("bucket-visual-a+bucket-visual-b"),
  );
  assert.ok(elapsed < 2000, `bucketed suggestions took ${elapsed}ms`);
});

test("perceptual color helpers normalize hex, respect Delta-E thresholds, and drive color: search", () => {
  assert.equal(normalizeHexColor("#abc"), "#AABBCC");
  assert.equal(normalizeHexColor("a66544"), "#A66544");
  assert.equal(normalizeHexColor("#zzzzzz"), null);
  assert.equal(colorDistance("#A66544", "#A66544"), 0);
  assert.ok(colorDistance("#000000", "#FFFFFF") > 90);

  const terracotta = makeAsset({
    id: "c1",
    name: "Terracotta Box",
    dominantColors: ["#A66544", "#E4DDD2"],
  });
  const teal = makeAsset({
    id: "c2",
    name: "Teal Box",
    dominantColors: ["#2A4B5C"],
  });
  assert.equal(matchesDominantColor(terracotta, "#A66544"), true);
  assert.equal(matchesDominantColor(terracotta, "#2A4B5C", 10), false);
  assert.equal(matchesDominantColor(terracotta, "#A86847", 8), true);
  assert.equal(matchesDominantColor(terracotta, "#A86847", 1), false);

  const hitsDefault = searchAssetsFTS([terracotta, teal], "color:#A66544");
  assert.deepEqual(hitsDefault.map((h) => h.asset.id), ["c1"]);
  const hitsBroad = searchAssetsFTS([terracotta, teal], "color:#A86847~20");
  assert.deepEqual(hitsBroad.map((h) => h.asset.id), ["c1"]);
  const hitsTight = searchAssetsFTS([terracotta, teal], "color:#000000~25");
  assert.equal(hitsTight.length, 0);
  const hitsBoth = searchAssetsFTS([terracotta, teal], "color:#A66544 color:#2A4B5C");
  assert.equal(hitsBoth.length, 0);
});

test("palette and name similarity helpers separate close versions from unrelated assets", () => {
  assert.ok(paletteSimilarity(["#A66544", "#E4DDD2"], ["#A9684A", "#E6DFD4"]) > 0.9);
  assert.ok(paletteSimilarity(["#A66544", "#E4DDD2"], ["#2A4B5C", "#000000"]) < 0.4);
  assert.equal(paletteSimilarity([], ["#A66544"]), 0);
  assert.ok(nameSimilarity("Hero Packaging", "Hero Packaging Copy") > 0.9);
  assert.ok(nameSimilarity("Hero Packaging v1", "Hero Packaging v2") > 0.9);
  assert.ok(nameSimilarity("Hero Packaging", "Ceramic Teapot Render") < 0.2);

  const base = makeAsset({
    id: "s1",
    name: "Aurora Poster Final",
    folder: "Posters",
    dominantColors: ["#A66544", "#E4DDD2"],
    phash: "0000ffff",
  });
  const close = makeAsset({
    id: "s2",
    name: "Aurora Poster Draft",
    folder: "Posters",
    dominantColors: ["#A9684A", "#E6DFD4"],
    phash: "0000fffe",
  });
  const unrelated = makeAsset({
    id: "s3",
    name: "Teapot Render",
    folder: "Renders",
    dominantColors: ["#2A4B5C", "#000000"],
    phash: "ffff0000",
    contents: [{ path: "teapot.obj", size: 900, category: "preservable", crc32: "99999999" }],
  });
  const similar = findSimilarAssets(base, [base, close, unrelated]);
  assert.equal(similar[0].asset.id, "s2");
  assert.equal(similar.some((s) => s.asset.id === "s3"), false);
});

test("kaelovun reducer tracks queue pause/resume and resets paused state on new jobs", () => {
  const paused = reducePipelineEvent(
    { ...INITIAL_PIPELINE_STATE, running: true, status: "running", jobId: "j1" },
    { event: "queue_paused", jobId: "j1", timestamp: "2026-01-01T00:00:00Z" },
  );
  assert.equal(paused.paused, true);
  assert.equal(paused.running, true);
  const resumed = reducePipelineEvent(paused, {
    event: "queue_resumed",
    jobId: "j1",
    timestamp: "2026-01-01T00:00:01Z",
  });
  assert.equal(resumed.paused, false);
  const started = reducePipelineEvent(paused, {
    event: "start",
    jobId: "j2",
    timestamp: "2026-01-01T00:00:02Z",
  });
  assert.equal(started.paused, false);
  assert.equal(started.running, true);
  assert.equal(started.jobId, "j2");
  const cancelled = reducePipelineEvent(
    { ...paused, running: true },
    { event: "cancelled", jobId: "j1", timestamp: "2026-01-01T00:00:03Z" },
  );
  assert.equal(cancelled.paused, false);
  assert.equal(cancelled.running, false);
  assert.equal(cancelled.status, "cancelled");
});

test("kaelovun reports normalize sidecar events and dedupe newest-first", () => {
  const reportEvent: KaelovunEvent = {
    event: "report",
    jobId: "job-1",
    timestamp: "2026-01-01T00:00:00Z",
    name: "Brand Pack",
    assetName: "Brand Pack",
    source: "D:/In/Brand.psd",
    archive: "D:/Out/Brand Pak.7z",
    format: "7z",
    sourceBytes: "2048",
    archiveBytes: 1024,
    transformed: 3,
    files: 12,
    seconds: 1.5,
    retries: 1,
    warnings: ["one warning", 42],
    ok: true,
    status: "converted",
    detail: "done",
    message: "ok",
  } as unknown as KaelovunEvent;
  const normalized = toKaelovunReport(reportEvent);
  assert.ok(normalized);
  assert.equal(normalized?.name, "Brand Pack");
  assert.equal(normalized?.archive, "D:/Out/Brand Pak.7z");
  assert.equal(normalized?.sourceBytes, 2048);
  assert.equal(normalized?.archiveBytes, 1024);
  assert.equal(normalized?.files, 12);
  assert.equal(normalized?.transformed, 3);
  assert.deepEqual(normalized?.warnings, ["one warning"]);
  assert.equal(normalized?.ok, true);

  const outputOnly = toKaelovunReport({
    event: "report",
    jobId: "job-2",
    timestamp: "2026-01-01T00:00:01Z",
    output: "D:/Out/Other.zip",
    ok: false,
  } as unknown as KaelovunEvent);
  assert.equal(outputOnly?.archive, "D:/Out/Other.zip");
  assert.equal(outputOnly?.name, "Other.zip");
  assert.equal(outputOnly?.ok, false);
  assert.equal(toKaelovunReport({ event: "progress", jobId: "x", timestamp: "" }), null);

  const first = appendArchiveReport([], normalized!);
  const second = appendArchiveReport(first, outputOnly!);
  assert.equal(second.length, 2);
  assert.equal(second[0].jobId, "job-2");
  const duplicate = appendArchiveReport(second, { ...normalized! });
  assert.equal(duplicate.length, 2);
  assert.equal(duplicate[0].jobId, "job-1");
  const capped = appendArchiveReport(duplicate, { ...outputOnly!, jobId: "job-3", archive: "D:/Out/Third.zip" }, 2);
  assert.equal(capped.length, 2);
  assert.equal(capped[0].jobId, "job-3");
  assert.equal(parseNdjsonLine('{"event":"settings_state","stored":{}}'), null);
});

test("paletteFromPixels and dhashFromPixels derive deterministic colors and perceptual hashes", () => {
  const red = [255, 0, 0, 255];
  const blue = [0, 0, 255, 255];
  const pixels = new Uint8ClampedArray([...red, ...red, ...red, ...blue]);
  const palette = paletteFromPixels(pixels, 4);
  assert.equal(palette[0], "#FF0000");
  assert.ok(palette.includes("#0000FF"));
  assert.ok(palette.length <= 2);

  // 9x8 grayscale grid where only the leftmost pixel of each row is bright:
  // each row encodes one bit "10000000" = 0x80.
  const grayPixels = new Uint8ClampedArray(9 * 8 * 4);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 9; x++) {
      const i = (y * 9 + x) * 4;
      const v = x === 0 ? 255 : 0;
      grayPixels[i] = v;
      grayPixels[i + 1] = v;
      grayPixels[i + 2] = v;
      grayPixels[i + 3] = 255;
    }
  }
  assert.equal(dhashFromPixels(grayPixels, 9, 8), "8080808080808080");
  assert.match(dhashFromPixels(grayPixels, 9, 8), /^[0-9a-f]{16}$/);
});
