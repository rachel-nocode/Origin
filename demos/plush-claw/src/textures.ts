import * as THREE from "three";

function noiseCanvas(size: number, fn: (x: number, y: number) => number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const v = fn(x / size, y / size);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

let feltNormal: THREE.CanvasTexture | null = null;
export function getFeltNormal(): THREE.CanvasTexture {
  if (feltNormal) return feltNormal;
  feltNormal = noiseCanvas(256, (u, v) => {
    const n =
      Math.sin(u * 80) * Math.cos(v * 70) * 0.08 +
      Math.sin(u * 23 + v * 31) * 0.12 +
      (Math.random() - 0.5) * 0.06;
    return Math.floor((0.5 + n) * 255);
  });
  feltNormal.repeat.set(4, 4);
  return feltNormal;
}

let knitMap: THREE.CanvasTexture | null = null;
export function getKnitMap(): THREE.CanvasTexture {
  if (knitMap) return knitMap;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d")!;
  x.fillStyle = "#808080";
  x.fillRect(0, 0, 256, 256);
  x.strokeStyle = "rgba(40,40,40,0.25)";
  x.lineWidth = 1;
  for (let row = 0; row < 32; row++) {
    for (let col = 0; col < 32; col++) {
      const ox = (row % 2) * 4;
      x.beginPath();
      x.arc(col * 8 + ox + 4, row * 8 + 4, 3.2, 0, Math.PI * 2);
      x.stroke();
    }
  }
  knitMap = new THREE.CanvasTexture(c);
  knitMap.wrapS = knitMap.wrapT = THREE.RepeatWrapping;
  knitMap.repeat.set(3, 3);
  return knitMap;
}

export function chippedPaintTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const x = c.getContext("2d")!;
  const g = x.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0, "#efe4d2");
  g.addColorStop(0.5, "#e6d9c4");
  g.addColorStop(1, "#dccdb5");
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 512);
  x.globalAlpha = 0.18;
  for (let i = 0; i < 50; i++) {
    x.fillStyle = i % 2 ? "#c4b49a" : "#f5efe3";
    x.fillRect(Math.random() * 512, Math.random() * 512, 6 + Math.random() * 20, 3 + Math.random() * 10);
  }
  x.globalAlpha = 0.5;
  x.strokeStyle = "#a89478";
  for (let i = 0; i < 14; i++) {
    x.beginPath();
    x.arc(Math.random() * 512, Math.random() * 512, 3 + Math.random() * 12, 0, Math.PI * 2);
    x.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

export function woodTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const x = c.getContext("2d")!;
  x.fillStyle = "#8b6b4a";
  x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) {
    const y = i * 8 + Math.sin(i) * 2;
    x.strokeStyle = `rgba(${60 + i}, ${45 + i * 0.5}, ${30}, 0.15)`;
    x.lineWidth = 1 + Math.random();
    x.beginPath();
    x.moveTo(0, y);
    for (let px = 0; px < 512; px += 40) x.lineTo(px, y + Math.sin(px * 0.02) * 3);
    x.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.5);
  return tex;
}

const feltCache = new Map<number, THREE.MeshStandardMaterial>();

export function feltMaterial(color: number, knit = false): THREE.MeshStandardMaterial {
  const key = color + (knit ? 1 : 0);
  const hit = feltCache.get(key);
  if (hit) return hit;
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.94,
    metalness: 0,
    normalMap: getFeltNormal(),
    normalScale: new THREE.Vector2(0.22, 0.22),
    bumpMap: knit ? getKnitMap() : undefined,
    bumpScale: knit ? 0.006 : 0,
  });
  feltCache.set(key, m);
  return m;
}

export const brassMaterial = new THREE.MeshStandardMaterial({
  color: 0xb8925a,
  roughness: 0.32,
  metalness: 0.85,
});