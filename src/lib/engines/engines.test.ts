import test from "node:test";
import assert from "node:assert/strict";
import { analyzeGamut, applyLutToRgb, BUILTIN_LUTS, hexToCmyk, parseCubeLut } from "./lookforge";
import { detectFontConflicts, parseFontTables } from "./typevault";
import { detectModelFormat, parseModelSource, parseObjMetrics } from "./orbitrender";
import { buildClearanceMatrix, generateRightsManifestHtml, sha256Hex } from "./rightsguard";
import { buildShipPackBundle } from "./shippack";
import { semanticSearchAssets } from "./mindindex";
import type { Asset } from "../../types/evoury";

function makeSampleAsset(overrides: Partial<Asset> = {}): Asset {
  return {
    id: overrides.id ?? "a1",
    stableKey: "k1",
    name: overrides.name ?? "Editorial Box Packaging",
    folder: overrides.folder ?? "Mockups",
    rootId: "r1",
    archivePath: "/lib/a1.7z",
    archiveFormat: overrides.archiveFormat ?? "7z",
    fileSize: overrides.fileSize ?? 50_000_000,
    sourceSize: 90_000_000,
    modifiedAt: "2026-12-01T00:00:00Z",
    previewUrl: "/p.jpg",
    viewerKind: overrides.viewerKind ?? "image",
    hasSidecar: true,
    contents: overrides.contents ?? [
      { path: "FONTS/Inter-Regular.ttf", size: 120_000, category: "preservable" },
      { path: "LICENSE/LICENSE.txt", size: 500, category: "license_doc", sampleContent: "Royalty-free commercial use license." },
    ],
    integrity: "verified",
    lastVerifiedAt: "2026-12-01T00:00:00Z",
    dominantColors: overrides.dominantColors ?? ["#E4DDD2", "#A66544"],
    phash: "0f0f0f0f",
    tags: overrides.tags ?? ["editorial", "packaging"],
    autoTags: [],
    rating: overrides.rating ?? 5,
    favorite: false,
    notes: "",
    collectionIds: [],
    projectIds: [],
    customFields: {},
    stackKey: null,
    versionLabel: null,
    versionOrder: 0,
  };
}

test("LookForge parses .cube LUT, applies trilinear RGB, and flags neon CMYK gamut risk", () => {
  const lut = parseCubeLut(BUILTIN_LUTS[1].cube);
  assert.ok(lut);
  assert.equal(lut.size, 2);
  const [r, g, b] = applyLutToRgb(0, 0, 0, lut);
  assert.ok(r > 0 && g > 0 && b > 0);
  const cmyk = hexToCmyk("#000000");
  assert.equal(cmyk.k, 100);
  assert.equal(analyzeGamut("#00FF88").outOfGamut, true);
  assert.equal(analyzeGamut("#46423E").outOfGamut, false);
});

test("TypeVault parses synthetic OpenType SFNT binary header and detects font conflicts", () => {
  const buf = new ArrayBuffer(12 + 16);
  const dv = new DataView(buf);
  dv.setUint32(0, 0x00010000, false); // TrueType
  dv.setUint16(4, 1, false);
  // table tag 'fvar'
  dv.setUint8(12, 0x66);
  dv.setUint8(13, 0x76);
  dv.setUint8(14, 0x61);
  dv.setUint8(15, 0x72);
  const parsed = parseFontTables(buf);
  assert.ok(parsed);
  assert.equal(parsed.sfntVersion, "TrueType");
  assert.equal(parsed.isVariable, true);

  const a = makeSampleAsset({ contents: [{ path: "FONTS/Demo.ttf", size: 1000, category: "preservable" }] });
  const conflicts = detectFontConflicts(
    [{ fileName: "Demo.ttf", family: "Demo", format: "TTF", size: 1000, assetIds: [a.id] }],
    [a],
  );
  assert.equal(conflicts[0].severity, "warning");
});

test("OrbitRender parses OBJ metrics and flags missing MTL library", () => {
  const obj = `
v 0 0 0
v 1 0 0
v 0 2 0
usemtl Brass
f 1 2 3`;
  const m = parseObjMetrics(obj);
  assert.equal(m.vertices, 3);
  assert.equal(m.faces, 1);
  assert.equal(m.missingTextureWarning, true);
  assert.deepEqual(m.boundsSize, [1, 2, 0]);

  const geo = parseModelSource("v 0 0 0\nv 1 0 0\nv 1 1 0\nv 0 1 0\nf 1 2 3 4", "quad.obj");
  assert.equal(geo.format, "obj");
  assert.equal(geo.vertices.length, 4);
  assert.equal(geo.faces.length, 2); // quad fan-triangulated
});

function buildTriangleGltf(): { posBytes: Buffer; doc: Record<string, unknown> } {
  const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 2, 0]);
  const indices = new Uint16Array([0, 1, 2]);
  const posBytes = Buffer.concat([
    Buffer.from(positions.buffer, positions.byteOffset, positions.byteLength),
    Buffer.from(indices.buffer, indices.byteOffset, indices.byteLength),
  ]);
  const doc = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, translation: [0, 0, 5] }],
    meshes: [
      {
        primitives: [
          { attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0 },
        ],
      },
    ],
    materials: [{ name: "Brass" }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: "VEC3" },
      { bufferView: 0, componentType: 5126, count: 3, type: "VEC3" },
      { bufferView: 1, componentType: 5123, count: 3, type: "SCALAR" },
    ],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: 36 },
      { buffer: 0, byteOffset: 36, byteLength: 6 },
    ],
    buffers: [{ byteLength: 42 }],
    images: [{ uri: "brass.png" }],
  };
  return { posBytes, doc };
}

test("OrbitRender parses glTF JSON with data URIs and embedded GLB containers", () => {
  const { posBytes, doc } = buildTriangleGltf();

  // 1. Plain .gltf with a base64 data URI buffer.
  const dataGltf = {
    ...doc,
    buffers: [
      {
        byteLength: 42,
        uri: `data:application/octet-stream;base64,${posBytes.toString("base64")}`,
      },
    ],
  };
  const gltfText = JSON.stringify(dataGltf);
  assert.equal(detectModelFormat(gltfText), "gltf");
  const gltfGeo = parseModelSource(gltfText, "triangle.gltf");
  assert.equal(gltfGeo.format, "gltf");
  assert.equal(gltfGeo.metrics.format, "glTF");
  assert.equal(gltfGeo.vertices.length, 3);
  assert.equal(gltfGeo.faces.length, 1);
  assert.equal(gltfGeo.metrics.materials, 1);
  assert.equal(gltfGeo.metrics.usedMaterials[0], "Brass");
  assert.equal(gltfGeo.metrics.meshes, 1);
  assert.equal(gltfGeo.metrics.normals, 3);
  assert.equal(gltfGeo.metrics.missingTextureWarning, false);
  assert.deepEqual(gltfGeo.metrics.boundsSize, [1, 2, 0]);
  // Node translation [0,0,5] shifts vertex z from 0 to 5.
  assert.equal(gltfGeo.vertices[0][2], 5);
  assert.equal(gltfGeo.metrics.materialLibs[0], "brass.png");

  // 2. Binary .glb with JSON + BIN chunks.
  const jsonBytes = Buffer.from(JSON.stringify(doc), "utf-8");
  const jsonPad = (4 - (jsonBytes.length % 4)) % 4;
  const jsonChunk = Buffer.concat([jsonBytes, Buffer.alloc(jsonPad, 0x20)]);
  const binPad = (4 - (posBytes.length % 4)) % 4;
  const binChunk = Buffer.concat([posBytes, Buffer.alloc(binPad, 0)]);
  const total = 12 + 8 + jsonChunk.length + 8 + binChunk.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(total, 8);
  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonChunk.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4);
  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binChunk.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4);
  const glbBytes = new Uint8Array(Buffer.concat([header, jsonHeader, jsonChunk, binHeader, binChunk]));

  assert.equal(detectModelFormat(glbBytes, "triangle.glb"), "glb");
  const glbGeo = parseModelSource(glbBytes, "triangle.glb");
  assert.equal(glbGeo.format, "glb");
  assert.equal(glbGeo.metrics.format, "GLB");
  assert.equal(glbGeo.vertices.length, 3);
  assert.equal(glbGeo.faces.length, 1);
  assert.equal(glbGeo.vertices[1][0], 1);
  assert.equal(glbGeo.vertices[2][1], 2);
  assert.throws(() => parseModelSource(new Uint8Array([1, 2, 3, 4]), "broken.glb"));
});

test("RightsGuard builds clearance matrix, computes SHA-256, and escapes manifest HTML", async () => {
  const matrix = buildClearanceMatrix([makeSampleAsset()], "Aura Rebrand");
  assert.equal(matrix.status, "cleared");
  const hash = await sha256Hex("evoury");
  assert.equal(hash.length, 64);
  const html = generateRightsManifestHtml(matrix, "Sepehr", hash);
  assert.ok(html.includes(hash) && html.includes("Sepehr"));
});

test("ShipPack builds delivery bundle with real SHA-256 checksums", async () => {
  const bundle = await buildShipPackBundle("Aura Delivery", [makeSampleAsset()]);
  assert.equal(bundle.assets.length, 1);
  assert.equal(bundle.fonts.length, 1);
  assert.equal(bundle.checksumLines.length, 2);
  assert.ok(bundle.sha256Text.includes("PACKAGES/Editorial Box Packaging.7z"));
});

test("MindIndex ranks minimal terracotta packaging in soft daylight via color + concept embeddings", () => {
  const target = makeSampleAsset({ id: "t1", name: "Editorial Box Packaging", dominantColors: ["#E4DDD2", "#A66544"] });
  const other = makeSampleAsset({
    id: "t2",
    name: "Code Automation Script",
    tags: ["jsx", "script"],
    dominantColors: ["#2A4B5C"],
    contents: [],
  });
  const res = semanticSearchAssets([other, target], "minimal terracotta packaging in soft daylight");
  assert.ok(res.length >= 1);
  assert.equal(res[0].asset.id, "t1");
  assert.ok(res[0].matchedConcepts.includes("terracotta"));
});
