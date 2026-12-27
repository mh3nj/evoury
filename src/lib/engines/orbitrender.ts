export interface ObjMeshMetrics {
  vertices: number;
  faces: number;
  normals: number;
  uvs: number;
  materialLibs: string[];
  usedMaterials: string[];
  boundsSize: [number, number, number];
  missingTextureWarning: boolean;
  /** Extra glTF/GLB metadata surfaced in the metrics panel when present. */
  format?: "OBJ" | "glTF" | "GLB";
  meshes?: number;
  materials?: number;
}

export type ModelFormat = "obj" | "gltf" | "glb" | "unknown";

export interface ModelGeometry {
  format: ModelFormat;
  vertices: [number, number, number][];
  faces: number[][];
  metrics: ObjMeshMetrics;
}

/** Parse Wavefront .obj text to report geometry complexity and missing texture/MTL references. */
export function parseObjMetrics(objText: string): ObjMeshMetrics {
  let vertices = 0;
  let faces = 0;
  let normals = 0;
  let uvs = 0;
  const materialLibs: string[] = [];
  const usedMaterials = new Set<string>();
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  for (const raw of objText.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("v ")) {
      const p = line.split(/\s+/).slice(1).map(Number);
      if (p.length >= 3 && p.every(Number.isFinite)) {
        vertices++;
        minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
        minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
        minZ = Math.min(minZ, p[2]); maxZ = Math.max(maxZ, p[2]);
      }
    } else if (line.startsWith("vn ")) {
      normals++;
    } else if (line.startsWith("vt ")) {
      uvs++;
    } else if (line.startsWith("f ")) {
      faces++;
    } else if (line.startsWith("mtllib ")) {
      materialLibs.push(line.slice(7).trim());
    } else if (line.startsWith("usemtl ")) {
      usedMaterials.add(line.slice(7).trim());
    }
  }

  const boundsSize: [number, number, number] =
    vertices > 0
      ? [
          Number((maxX - minX).toFixed(2)),
          Number((maxY - minY).toFixed(2)),
          Number((maxZ - minZ).toFixed(2)),
        ]
      : [0, 0, 0];

  const missingTextureWarning = usedMaterials.size > 0 && materialLibs.length === 0;
  return {
    vertices,
    faces,
    normals,
    uvs,
    materialLibs,
    usedMaterials: Array.from(usedMaterials),
    boundsSize,
    missingTextureWarning,
    format: "OBJ",
  };
}

/** Parse OBJ text into renderable vertices + faces (triangulating n-gons fan-style). */
export function parseObjGeometry(objText: string): ModelGeometry {
  const vertices: [number, number, number][] = [];
  const faces: number[][] = [];
  for (const raw of objText.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith("v ")) {
      const p = line.split(/\s+/).slice(1).map(Number);
      if (p.length >= 3 && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Number.isFinite(p[2])) {
        vertices.push([p[0], p[1], p[2]]);
      }
    } else if (line.startsWith("f ")) {
      const idxs = line
        .split(/\s+/)
        .slice(1)
        .map((tok) => parseInt(tok.split("/")[0], 10) - 1)
        .filter((n) => Number.isFinite(n) && n >= 0 && n < vertices.length);
      for (let i = 1; i + 1 < idxs.length; i++) {
        faces.push([idxs[0], idxs[i], idxs[i + 1]]);
      }
    }
  }
  return { format: "obj", vertices, faces, metrics: parseObjMetrics(objText) };
}

interface GltfAccessor {
  bufferView?: number;
  byteOffset?: number;
  componentType?: number;
  normalized?: boolean;
  count?: number;
  type?: string;
  sparse?: unknown;
}

interface GltfBufferView {
  buffer?: number;
  byteOffset?: number;
  byteLength?: number;
  byteStride?: number;
}

interface GltfNode {
  mesh?: number;
  children?: number[];
  matrix?: number[];
  translation?: number[];
  rotation?: number[];
  scale?: number[];
}

interface GltfDoc {
  scene?: number;
  scenes?: { nodes?: number[] }[];
  nodes?: GltfNode[];
  meshes?: {
    primitives?: {
      attributes?: Record<string, number>;
      indices?: number;
      material?: number;
      mode?: number;
    }[];
  }[];
  accessors?: GltfAccessor[];
  bufferViews?: GltfBufferView[];
  buffers?: { uri?: string; byteLength?: number }[];
  materials?: { name?: string }[];
  images?: { uri?: string; bufferView?: number; mimeType?: string; name?: string }[];
}

const COMPONENT_SIZE: Record<number, number> = {
  5120: 1,
  5121: 1,
  5122: 2,
  5123: 2,
  5125: 4,
  5126: 4,
};

const TYPE_COMPONENTS: Record<string, number> = {
  SCALAR: 1,
  VEC2: 2,
  VEC3: 3,
  VEC4: 4,
  MAT2: 4,
  MAT3: 9,
  MAT4: 16,
};

function decodeBase64(data: string): Uint8Array | null {
  try {
    if (typeof atob !== "function") return null;
    const binary = atob(data);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function readAccessor(
  doc: GltfDoc,
  buffers: (Uint8Array | null)[],
  accessorIndex: number | undefined,
): { values: number[]; count: number; itemSize: number } | null {
  if (accessorIndex === undefined || accessorIndex === null) return null;
  const accessor = doc.accessors?.[accessorIndex];
  if (!accessor || accessor.bufferView === undefined) return null;
  const view = doc.bufferViews?.[accessor.bufferView];
  if (!view || view.buffer === undefined) return null;
  const buf = buffers[view.buffer];
  if (!buf) return null;
  const componentSize = COMPONENT_SIZE[accessor.componentType ?? 0];
  const itemSize = TYPE_COMPONENTS[accessor.type ?? ""] ?? 0;
  const count = accessor.count ?? 0;
  if (!componentSize || !itemSize || count <= 0) return null;

  const stride = view.byteStride && view.byteStride > 0 ? view.byteStride : componentSize * itemSize;
  const base = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const accessorSpan = stride * (count - 1) + componentSize * itemSize;
  if (base < 0 || base + accessorSpan > buf.byteLength) return null;
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const values = new Array<number>(count * itemSize);
  const componentType = accessor.componentType;
  const normalized = Boolean(accessor.normalized);

  let out = 0;
  for (let i = 0; i < count; i++) {
    const elementBase = base + i * stride;
    for (let c = 0; c < itemSize; c++) {
      const offset = elementBase + c * componentSize;
      let value: number;
      switch (componentType) {
        case 5120: value = dv.getInt8(offset); if (normalized) value = Math.max(value / 127, -1); break;
        case 5121: value = dv.getUint8(offset); if (normalized) value = value / 255; break;
        case 5122: value = dv.getInt16(offset, true); if (normalized) value = Math.max(value / 32767, -1); break;
        case 5123: value = dv.getUint16(offset, true); if (normalized) value = value / 65535; break;
        case 5125: value = dv.getUint32(offset, true); break;
        case 5126: value = dv.getFloat32(offset, true); break;
        default: return null;
      }
      values[out++] = value;
    }
  }
  return { values, count, itemSize };
}

function identityMat4(): number[] {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

function mulMat4(a: number[], b: number[]): number[] {
  const out = new Array<number>(16).fill(0);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += a[k * 4 + r] * b[c * 4 + k];
      out[c * 4 + r] = sum;
    }
  }
  return out;
}

function nodeLocalMatrix(node: GltfNode): number[] {
  if (Array.isArray(node.matrix) && node.matrix.length === 16) {
    return node.matrix.map((v) => Number(v) || 0);
  }
  const [tx, ty, tz] = node.translation ?? [0, 0, 0];
  const [x, y, z, w] = node.rotation ?? [0, 0, 0, 1];
  const [sx, sy, sz] = node.scale ?? [1, 1, 1];
  const xx = x * x, yy = y * y, zz = z * z;
  const xy = x * y, xz = x * z, yz = y * z;
  const wx = w * x, wy = w * y, wz = w * z;
  return [
    (1 - 2 * (yy + zz)) * sx, 2 * (xy + wz) * sx, 2 * (xz - wy) * sx, 0,
    2 * (xy - wz) * sy, (1 - 2 * (xx + zz)) * sy, 2 * (yz + wx) * sy, 0,
    2 * (xz + wy) * sz, 2 * (yz - wx) * sz, (1 - 2 * (xx + yy)) * sz, 0,
    tx, ty, tz, 1,
  ];
}

function transformPoint(m: number[], p: [number, number, number]): [number, number, number] {
  return [
    m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
    m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
    m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
  ];
}

function parseGltfDocument(
  doc: GltfDoc,
  binChunk: Uint8Array | null,
  format: "glTF" | "GLB",
): ModelGeometry {
  const buffers: (Uint8Array | null)[] = (doc.buffers ?? []).map((buffer, idx) => {
    if (idx === 0 && binChunk && !buffer.uri) return binChunk;
    if (buffer.uri && buffer.uri.startsWith("data:")) {
      const comma = buffer.uri.indexOf(",");
      if (comma < 0) return null;
      const header = buffer.uri.slice(0, comma);
      const payload = buffer.uri.slice(comma + 1);
      return header.includes(";base64") ? decodeBase64(payload) : null;
    }
    return null;
  });
  if (buffers.length === 0 && binChunk) buffers.push(binChunk);

  const usedMaterials = new Set<string>();
  const vertices: [number, number, number][] = [];
  const faces: number[][] = [];
  let normals = 0;
  let uvs = 0;
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  const visitMesh = (meshIndex: number, world: number[]) => {
    const mesh = doc.meshes?.[meshIndex];
    if (!mesh) return;
    for (const primitive of mesh.primitives ?? []) {
      const attrs = primitive.attributes ?? {};
      const posAccessor = doc.accessors?.[attrs.POSITION ?? -1];
      const posData = readAccessor(doc, buffers, attrs.POSITION);
      const normalAccessor = doc.accessors?.[attrs.NORMAL ?? -1];
      const uvAccessor = doc.accessors?.[attrs.TEXCOORD_0 ?? -1];
      const indexData = readAccessor(doc, buffers, primitive.indices);

      if (primitive.material !== undefined) {
        const matName = doc.materials?.[primitive.material]?.name;
        usedMaterials.add(matName || `material_${primitive.material}`);
      }
      normals += normalAccessor?.count ?? 0;
      uvs += uvAccessor?.count ?? 0;

      const declaredPosCount = posAccessor?.count ?? 0;
      const declaredFaces = primitive.indices !== undefined
        ? Math.floor((doc.accessors?.[primitive.indices]?.count ?? 0) / 3)
        : Math.floor(declaredPosCount / 3);

      if (!posData || posData.itemSize < 3) {
        // No readable vertex buffer (for example an external .bin reference):
        // still report declared counts so metadata inspection stays useful.
        if (declaredPosCount > 0) {
          const base = vertices.length;
          for (let i = 0; i < declaredPosCount; i++) vertices.push([0, 0, 0]);
          for (let f = 0; f < declaredFaces; f++) {
            faces.push([base + f * 3, base + f * 3 + 1, base + f * 3 + 2]);
          }
        }
        continue;
      }

      const base = vertices.length;
      const posCount = posData.count;
      for (let i = 0; i < posCount; i++) {
        const raw: [number, number, number] = [
          posData.values[i * posData.itemSize] ?? 0,
          posData.values[i * posData.itemSize + 1] ?? 0,
          posData.values[i * posData.itemSize + 2] ?? 0,
        ];
        const p = transformPoint(world, raw);
        minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
        minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
        minZ = Math.min(minZ, p[2]); maxZ = Math.max(maxZ, p[2]);
        vertices.push(p);
      }

      const mode = primitive.mode ?? 4;
      const indices: number[] = [];
      if (indexData) {
        for (let i = 0; i < indexData.count; i++) indices.push(indexData.values[i] ?? 0);
      } else {
        for (let i = 0; i < posCount; i++) indices.push(i);
      }
      if (mode === 4) {
        for (let i = 0; i + 2 < indices.length; i += 3) {
          const a = indices[i], b = indices[i + 1], c = indices[i + 2];
          if (a < posCount && b < posCount && c < posCount) {
            faces.push([base + a, base + b, base + c]);
          }
        }
      } else if (mode === 5 || mode === 6) {
        for (let i = 0; i + 2 < indices.length; i++) {
          const tri = mode === 5
            ? (i % 2 === 0 ? [indices[i], indices[i + 1], indices[i + 2]] : [indices[i + 1], indices[i], indices[i + 2]])
            : [indices[0], indices[i + 1], indices[i + 2]];
          if (tri.every((idx) => idx < posCount)) faces.push([base + tri[0], base + tri[1], base + tri[2]]);
        }
      }
    }
  };

  // Traverse scene graph with accumulated transforms.
  const nodes = doc.nodes ?? [];
  const visited = new Set<number>();
  const walk = (nodeIndex: number, parent: number[]) => {
    const node = nodes[nodeIndex];
    if (!node || visited.has(nodeIndex)) return;
    visited.add(nodeIndex);
    const world = mulMat4(parent, nodeLocalMatrix(node));
    if (node.mesh !== undefined) visitMesh(node.mesh, world);
    for (const child of node.children ?? []) walk(child, world);
  };
  const scene = doc.scenes?.[doc.scene ?? 0] ?? doc.scenes?.[0];
  if (scene?.nodes?.length) {
    for (const root of scene.nodes) walk(root, identityMat4());
  }
  // Meshes not referenced from a scene are still useful for inspection/rendering.
  for (let i = 0; i < nodes.length; i++) {
    if (!visited.has(i) && nodes[i].mesh !== undefined) walk(i, identityMat4());
  }
  if (!scene?.nodes?.length && nodes.length === 0) {
    (doc.meshes ?? []).forEach((_, idx) => visitMesh(idx, identityMat4()));
  }

  const externalUris = (doc.images ?? [])
    .map((img) => img.uri)
    .filter((uri): uri is string => typeof uri === "string" && uri.length > 0 && !uri.startsWith("data:"));
  const materialLibs = externalUris.length > 0 ? externalUris : (doc.buffers ?? [])
    .map((b) => b.uri)
    .filter((uri): uri is string => typeof uri === "string" && uri.length > 0 && !uri.startsWith("data:"));

  const hasBounds = vertices.some((v) => Number.isFinite(v[0]));
  const boundsSize: [number, number, number] = hasBounds
    ? [
        Number((maxX - minX).toFixed(2)),
        Number((maxY - minY).toFixed(2)),
        Number((maxZ - minZ).toFixed(2)),
      ]
    : [0, 0, 0];

  return {
    format: format === "GLB" ? "glb" : "gltf",
    vertices,
    faces,
    metrics: {
      vertices: vertices.length,
      faces: faces.length,
      normals,
      uvs,
      materialLibs,
      usedMaterials: Array.from(usedMaterials),
      boundsSize,
      // External URIs are normal for glTF/GLB; only missing references warn.
      // (External resources are listed in materialLibs for inspection.)
      missingTextureWarning: false,
      format,
      meshes: doc.meshes?.length ?? 0,
      materials: doc.materials?.length ?? 0,
    },
  };
}

function parseGlbBuffer(bytes: Uint8Array): { doc: GltfDoc; bin: Uint8Array | null } {
  if (bytes.byteLength < 20) throw new Error("Invalid GLB container");
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error("Invalid GLB magic");
  const version = dv.getUint32(4, true);
  if (version !== 2) throw new Error(`Unsupported GLB version ${version}`);
  let offset = 12;
  let doc: GltfDoc | null = null;
  let bin: Uint8Array | null = null;
  while (offset + 8 <= bytes.byteLength) {
    const chunkLength = dv.getUint32(offset, true);
    const chunkType = dv.getUint32(offset + 4, true);
    const start = offset + 8;
    const end = start + chunkLength;
    if (end > bytes.byteLength) break;
    if (chunkType === 0x4e4f534a) {
      const text = new TextDecoder("utf-8").decode(bytes.subarray(start, end)).replace(/\0+$/g, "").trim();
      doc = JSON.parse(text) as GltfDoc;
    } else if (chunkType === 0x004e4942) {
      bin = bytes.subarray(start, end);
    }
    offset = end;
  }
  if (!doc) throw new Error("GLB is missing its JSON chunk");
  return { doc, bin };
}

function parseGltfJson(text: string): GltfDoc {
  const clean = text.replace(/^\uFEFF/, "").trim();
  if (!clean.startsWith("{")) throw new Error("Invalid glTF JSON");
  const doc = JSON.parse(clean) as GltfDoc;
  if (!doc || typeof doc !== "object") throw new Error("Invalid glTF document");
  return doc;
}

/** Detect model format from a file name or raw content. */
export function detectModelFormat(source: string | ArrayBuffer | Uint8Array, fileName?: string): ModelFormat {
  const lower = (fileName ?? "").toLowerCase();
  if (lower.endsWith(".obj")) return "obj";
  if (lower.endsWith(".gltf")) return "gltf";
  if (lower.endsWith(".glb")) return "glb";
  if (typeof source === "string") {
    const head = source.trimStart();
    if (head.startsWith("{")) return "gltf";
    return "obj";
  }
  const bytes = source instanceof Uint8Array ? source : new Uint8Array(source);
  if (bytes.byteLength >= 4) {
    const magic = new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, true);
    if (magic === 0x46546c67) return "glb";
  }
  return "unknown";
}

/**
 * Parse an OBJ, glTF 2.0 JSON, or binary GLB model into renderable geometry and
 * summary metrics. Throws when a glTF/GLB container is malformed.
 */
export function parseModelSource(
  source: string | ArrayBuffer | Uint8Array,
  fileNameOrFormat?: string,
): ModelGeometry {
  const format = detectModelFormat(source, fileNameOrFormat);
  if (format === "obj" && typeof source === "string") {
    return parseObjGeometry(source);
  }
  if (format === "gltf") {
    const text = typeof source === "string"
      ? source
      : new TextDecoder("utf-8").decode(source instanceof Uint8Array ? source : new Uint8Array(source));
    const doc = parseGltfJson(text);
    return parseGltfDocument(doc, null, "glTF");
  }
  if (format === "glb") {
    if (typeof source === "string") throw new Error("GLB requires binary data");
    const bytes = source instanceof Uint8Array ? source : new Uint8Array(source);
    const { doc, bin } = parseGlbBuffer(bytes);
    return parseGltfDocument(doc, bin, "GLB");
  }
  // Unknown bytes/format: surface as empty geometry rather than crashing the panel.
  return {
    format: "unknown",
    vertices: [],
    faces: [],
    metrics: {
      vertices: 0,
      faces: 0,
      normals: 0,
      uvs: 0,
      materialLibs: [],
      usedMaterials: [],
      boundsSize: [0, 0, 0],
      missingTextureWarning: false,
      format: "OBJ",
    },
  };
}
