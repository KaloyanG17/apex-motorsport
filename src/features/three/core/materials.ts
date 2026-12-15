"use client";

/**
 * Procedural PBR material helpers (no external textures). Browser-only (uses canvas).
 */
import * as THREE from "three";

export interface CarbonTextures {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

/** 2×2 twill carbon weave: colour, normal (from a height field) and roughness maps. */
export function createCarbonTextures(size = 256, cells = 8): CarbonTextures {
  const height = new Float32Array(size * size);
  const dirH = new Uint8Array(size * size);
  const cell = size / cells;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = Math.floor(x / cell);
      const j = Math.floor(y / cell);
      const fx = (x % cell) / cell;
      const fy = (y % cell) / cell;
      const horizontal = (i + j) % 4 < 2;
      const across = horizontal ? fy : fx;
      const along = horizontal ? fx : fy;
      // tow bulge across its width + slight dip where it passes under the crossing tow
      const bulge = Math.sin(Math.PI * across);
      const dip = 0.75 + 0.25 * Math.sin(Math.PI * along);
      const fibres = 0.06 * Math.sin(across * Math.PI * 14);
      height[y * size + x] = bulge * dip + fibres;
      dirH[y * size + x] = horizontal ? 1 : 0;
    }
  }

  const mk = () => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    return c;
  };
  const colorC = mk();
  const normalC = mk();
  const roughC = mk();
  const cctx = colorC.getContext("2d")!;
  const nctx = normalC.getContext("2d")!;
  const rctx = roughC.getContext("2d")!;
  const cimg = cctx.createImageData(size, size);
  const nimg = nctx.createImageData(size, size);
  const rimg = rctx.createImageData(size, size);
  const h = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];
  const strength = 2.2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const k = (y * size + x) * 4;
      const v = h(x, y);
      const lift = dirH[y * size + x] ? 9 : 0;
      const base = 16 + 26 * v + lift;
      cimg.data[k] = base;
      cimg.data[k + 1] = base + 1;
      cimg.data[k + 2] = base + 4;
      cimg.data[k + 3] = 255;
      const dx = (h(x + 1, y) - h(x - 1, y)) * strength;
      const dy = (h(x, y + 1) - h(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      nimg.data[k] = ((-dx / len) * 0.5 + 0.5) * 255;
      nimg.data[k + 1] = ((dy / len) * 0.5 + 0.5) * 255;
      nimg.data[k + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      nimg.data[k + 3] = 255;
      const r = (0.28 + 0.22 * (1 - v)) * 255;
      rimg.data[k] = rimg.data[k + 1] = rimg.data[k + 2] = r;
      rimg.data[k + 3] = 255;
    }
  }
  cctx.putImageData(cimg, 0, 0);
  nctx.putImageData(nimg, 0, 0);
  rctx.putImageData(rimg, 0, 0);

  const tex = (c: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const map = tex(colorC, true);
  const normalMap = tex(normalC, false);
  const roughnessMap = tex(roughC, false);
  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/** Bare carbon with a lacquer clearcoat. `repeat` scales the weave. */
export function createCarbonMaterial(tex: CarbonTextures, repeat = 6): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    map: tex.map.clone(),
    normalMap: tex.normalMap.clone(),
    roughnessMap: tex.roughnessMap.clone(),
    normalScale: new THREE.Vector2(0.6, 0.6),
    metalness: 0.25,
    roughness: 1,
    clearcoat: 0.8,
    clearcoatRoughness: 0.18,
  });
  for (const t of [m.map, m.normalMap, m.roughnessMap]) {
    if (!t) continue;
    t.repeat.set(repeat, repeat);
    t.needsUpdate = true;
  }
  const baseDispose = m.dispose.bind(m);
  m.dispose = () => {
    m.map?.dispose();
    m.normalMap?.dispose();
    m.roughnessMap?.dispose();
    baseDispose();
  };
  return m;
}

/** Automotive paint: base + clearcoat. */
export function createPaintMaterial(color: string, opts: { map?: THREE.Texture | null; satin?: boolean } = {}): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: opts.map ? "#ffffff" : color,
    map: opts.map ?? null,
    metalness: 0.12,
    roughness: opts.satin ? 0.5 : 0.34,
    clearcoat: opts.satin ? 0.45 : 1,
    clearcoatRoughness: opts.satin ? 0.3 : 0.06,
  });
}
