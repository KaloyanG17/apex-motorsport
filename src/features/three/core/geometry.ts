"use client";

/** Procedural geometry builders shared by the representative models. */
import * as THREE from "three";

export type SurfaceFn = (u: number, v: number, out: THREE.Vector3) => void;

/**
 * Parametric grid surface over u,v ∈ [0,1] with UVs = (u, v).
 * `closedU` welds the normals along the u seam so closed surfaces shade smoothly.
 */
export function buildSurface(fn: SurfaceFn, uSegs: number, vSegs: number, opts: { closedU?: boolean; flip?: boolean } = {}): THREE.BufferGeometry {
  const cols = uSegs + 1;
  const rows = vSegs + 1;
  const pos = new Float32Array(cols * rows * 3);
  const uv = new Float32Array(cols * rows * 2);
  const p = new THREE.Vector3();
  for (let j = 0; j < rows; j++) {
    const v = j / vSegs;
    for (let i = 0; i < cols; i++) {
      const u = i / uSegs;
      fn(u, v, p);
      const k = j * cols + i;
      pos[k * 3] = p.x;
      pos[k * 3 + 1] = p.y;
      pos[k * 3 + 2] = p.z;
      uv[k * 2] = u;
      uv[k * 2 + 1] = v;
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < vSegs; j++) {
    for (let i = 0; i < uSegs; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      if (opts.flip) idx.push(a, b, c, b, d, c);
      else idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (opts.closedU) {
    const n = g.getAttribute("normal") as THREE.BufferAttribute;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    for (let j = 0; j < rows; j++) {
      const i0 = j * cols;
      const i1 = j * cols + uSegs;
      a.fromBufferAttribute(n, i0);
      b.fromBufferAttribute(n, i1);
      a.add(b).normalize();
      n.setXYZ(i0, a.x, a.y, a.z);
      n.setXYZ(i1, a.x, a.y, a.z);
    }
    n.needsUpdate = true;
  }
  g.computeBoundingSphere();
  return g;
}

export interface LoftSection {
  /** position along the loft axis (z) */
  z: number;
  /** full width (x) */
  w: number;
  /** full height (y) */
  h: number;
  /** centre height */
  y: number;
  /** superellipse exponent: 2 = ellipse, higher = boxier */
  n?: number;
  /** centre x offset */
  x?: number;
  /** flatten bottom (0..1): pulls lower half toward centre-line height for floor-hugging bodies */
  flatBottom?: number;
}

function catmull(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/** Smoothly interpolate a list of sections (sorted by z) at parameter s ∈ [0,1]. */
function sectionAt(sections: LoftSection[], s: number): Required<LoftSection> {
  const segs = sections.length - 1;
  const f = Math.min(segs - 1e-6, Math.max(0, s * segs));
  const i = Math.floor(f);
  const t = f - i;
  const g = (k: number) => sections[Math.max(0, Math.min(sections.length - 1, k))];
  const pick = (key: keyof LoftSection, def: number) =>
    catmull(g(i - 1)[key] ?? def, g(i)[key] ?? def, g(i + 1)[key] ?? def, g(i + 2)[key] ?? def, t) as number;
  return {
    z: pick("z", 0),
    w: Math.max(0.001, pick("w", 0)),
    h: Math.max(0.001, pick("h", 0)),
    y: pick("y", 0),
    n: Math.max(1.6, pick("n", 2.5)),
    x: pick("x", 0),
    flatBottom: Math.min(1, Math.max(0, pick("flatBottom", 0))),
  };
}

/**
 * Lofted body through superellipse cross-sections. u = angle around (0 = +x side, 0.25 = top),
 * v = along length (0 = first section). Ends are capped.
 */
export function buildLoft(sections: LoftSection[], radial = 48, lengthSegs = 64, opts: { cap?: boolean } = {}): THREE.BufferGeometry {
  const sorted = [...sections].sort((a, b) => a.z - b.z);
  const fn: SurfaceFn = (u, v, out) => {
    const s = sectionAt(sorted, v);
    const a = u * Math.PI * 2;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    const e = 2 / s.n;
    const px = Math.sign(c) * Math.pow(Math.abs(c), e) * (s.w / 2);
    let py = Math.sign(sn) * Math.pow(Math.abs(sn), e) * (s.h / 2);
    if (py < 0 && s.flatBottom > 0) py *= 1 - s.flatBottom * 0.6;
    out.set(s.x + px, s.y + py, s.z);
  };
  // u runs counter-clockwise and v along +z, so flip the winding to get outward-facing triangles.
  const body = buildSurface(fn, radial, lengthSegs, { closedU: true, flip: true });
  if (opts.cap === false) return body;
  const caps = [0, 1].map((v) => {
    const s = sectionAt(sorted, v);
    const ring: THREE.Vector2[] = [];
    const p = new THREE.Vector3();
    for (let i = 0; i < radial; i++) {
      fn(i / radial, v, p);
      ring.push(new THREE.Vector2(p.x, p.y));
    }
    const shape = new THREE.Shape(ring);
    const g = new THREE.ShapeGeometry(shape, 1);
    g.translate(0, 0, s.z);
    if (v === 0) {
      // face backwards
      const idx = g.getIndex();
      if (idx) {
        const arr = idx.array as unknown as number[];
        for (let k = 0; k < arr.length; k += 3) [arr[k + 1], arr[k + 2]] = [arr[k + 2], arr[k + 1]];
      }
      g.computeVertexNormals();
    }
    return g;
  });
  const merged = mergeSimple([body, ...caps]);
  body.dispose();
  caps.forEach((c) => c.dispose());
  return merged;
}

/** Minimal merge for indexed geometries with position/normal/uv. */
export function mergeSimple(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let vCount = 0;
  let iCount = 0;
  const prepared = geos.map((g) => {
    const gg = g;
    if (!gg.getAttribute("normal")) gg.computeVertexNormals();
    const n = gg.getAttribute("position").count;
    const idx = gg.index ? Array.from(gg.index.array as ArrayLike<number>) : Array.from({ length: n }, (_, i) => i);
    vCount += n;
    iCount += idx.length;
    return { g: gg, idx };
  });
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  const index = new Uint32Array(iCount);
  let vo = 0;
  let io = 0;
  for (const { g, idx } of prepared) {
    const p = g.getAttribute("position");
    const n = g.getAttribute("normal");
    const t = g.getAttribute("uv");
    for (let i = 0; i < p.count; i++) {
      pos.set([p.getX(i), p.getY(i), p.getZ(i)], (vo + i) * 3);
      nor.set([n.getX(i), n.getY(i), n.getZ(i)], (vo + i) * 3);
      if (t) uv.set([t.getX(i), t.getY(i)], (vo + i) * 2);
    }
    for (let k = 0; k < idx.length; k++) index[io + k] = idx[k] + vo;
    vo += p.count;
    io += idx.length;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  out.computeBoundingSphere();
  return out;
}

/** Cambered airfoil outline (chord along +z... returned in a 2D plane: x = chord, y = thickness). */
export function airfoilShape(chord: number, thickness = 0.12, camber = 0.06, points = 24): THREE.Shape {
  const upper: THREE.Vector2[] = [];
  const lower: THREE.Vector2[] = [];
  for (let i = 0; i <= points; i++) {
    const b = (i / points) * Math.PI;
    const x = (1 - Math.cos(b)) / 2; // cosine spacing
    const yt = 5 * thickness * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    const yc = camber * 4 * x * (1 - x);
    upper.push(new THREE.Vector2(x * chord, (yc + yt) * chord));
    lower.push(new THREE.Vector2(x * chord, (yc - yt) * chord));
  }
  const pts = [...upper, ...lower.reverse().slice(1, -1)];
  return new THREE.Shape(pts);
}

/**
 * Wing element: airfoil extruded across the span (x), chord running toward -z (leading edge at origin),
 * angle of attack `aoa` (radians, positive = trailing edge up → downforce orientation is inverted camber).
 */
export function buildWingElement(span: number, chord: number, opts: { thickness?: number; camber?: number; aoa?: number } = {}): THREE.BufferGeometry {
  const shape = airfoilShape(chord, opts.thickness ?? 0.1, -(opts.camber ?? 0.08));
  const g = new THREE.ExtrudeGeometry(shape, { depth: span, bevelEnabled: false, curveSegments: 4 });
  // shape plane (x=chord, y=thickness) extruded along +z → rotate so extrusion is along x, chord along -z
  g.translate(0, 0, -span / 2);
  g.rotateY(Math.PI / 2); // extrusion z → x ; chord x → -z
  g.rotateX(opts.aoa ?? 0);
  g.computeVertexNormals();
  return g;
}

/** Flat plate from a 2D outline (x = length along -z..z, y = height), extruded by thickness along x. */
export function buildPlate(outline: [number, number][], thickness: number, bevel = 0.004): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(([a, b]) => new THREE.Vector2(a, b)));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 6,
  });
  g.translate(0, 0, -thickness / 2);
  g.rotateY(-Math.PI / 2); // outline x → +z (forward), extrusion → x
  g.computeVertexNormals();
  return g;
}

/** Quaternion that maps local +Y to `normal` and local +Z toward `forward` (projected). */
export function surfaceQuaternion(normal: THREE.Vector3, forward: THREE.Vector3): THREE.Quaternion {
  const y = normal.clone().normalize();
  const z = forward.clone().sub(y.clone().multiplyScalar(forward.dot(y)));
  if (z.lengthSq() < 1e-8) z.set(0, 0, 1);
  z.normalize();
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

/** Quaternion + length to stretch a unit Y-cylinder between two points. */
export function strutTransform(a: THREE.Vector3, b: THREE.Vector3) {
  const dir = b.clone().sub(a);
  const length = dir.length();
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return { position: mid, quaternion: q, length };
}
