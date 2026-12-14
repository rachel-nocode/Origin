import * as THREE from "three";

const W = 0.72;
const D = 0.58;
const H = 0.62;
const GLASS_H = 0.42;
const WALL_T = 0.04;

function chippedPaintTexture(): THREE.CanvasTexture {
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
  x.globalAlpha = 0.15;
  for (let i = 0; i < 40; i++) {
    x.fillStyle = i % 2 ? "#c4b49a" : "#f5efe3";
    x.fillRect(Math.random() * 512, Math.random() * 512, 8 + Math.random() * 24, 4 + Math.random() * 12);
  }
  x.globalAlpha = 0.45;
  x.strokeStyle = "#b8a68a";
  for (let i = 0; i < 12; i++) {
    x.beginPath();
    x.arc(Math.random() * 512, Math.random() * 512, 4 + Math.random() * 10, 0, Math.PI * 2);
    x.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

const brass = new THREE.MeshStandardMaterial({
  color: 0xb8925a,
  roughness: 0.35,
  metalness: 0.82,
});

export const CABINET = { W, D, H, GLASS_H, floorY: 0.12, playW: 0.52, playD: 0.42 };

export function buildCabinet(scene: THREE.Scene): THREE.Group {
  const root = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({
    map: chippedPaintTexture(),
    roughness: 0.78,
    metalness: 0.05,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(W, 0.14, D), paint);
  base.position.y = 0.07;
  base.castShadow = true;
  base.receiveShadow = true;
  root.add(base);

  const innerMat = new THREE.MeshStandardMaterial({ color: 0xddd0bc, roughness: 0.95 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(CABINET.playW, 0.02, CABINET.playD), innerMat);
  floor.position.set(0, CABINET.floorY, 0.02);
  floor.receiveShadow = true;
  root.add(floor);

  // Hollow shell — thin walls (open front below glass for tray view)
  const pw = CABINET.playW;
  const pd = CABINET.playD;
  const wallY = 0.14 + GLASS_H / 2;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(pw + WALL_T * 2, GLASS_H, WALL_T), paint);
  backWall.position.set(0, wallY, -pd / 2 - WALL_T / 2);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(WALL_T, GLASS_H, pd + WALL_T * 2), paint);
  leftWall.position.set(-pw / 2 - WALL_T / 2, wallY, 0);
  const rightWall = leftWall.clone();
  rightWall.position.x = pw / 2 + WALL_T / 2;
  const topLid = new THREE.Mesh(new THREE.BoxGeometry(pw + WALL_T * 2 + 0.06, WALL_T, pd + WALL_T * 2), paint);
  topLid.position.set(0, 0.14 + GLASS_H + WALL_T / 2, 0);
  root.add(backWall, leftWall, rightWall, topLid);

  // Prize chute (front)
  const chute = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.06), brass);
  chute.position.set(0, 0.2, D / 2 - 0.02);
  root.add(chute);

  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.12), innerMat);
  tray.position.set(0, 0.11, D / 2 + 0.04);
  root.add(tray);
  const trayLip = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.055, 0.015), paint);
  trayLip.position.set(0, 0.125, D / 2 + 0.1);
  root.add(trayLip);

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transmission: 0.85,
    opacity: 0.2,
    transparent: true,
    roughness: 0.12,
    metalness: 0,
    thickness: 0.01,
    ior: 1.45,
    side: THREE.DoubleSide,
  });
  const gw = pw + 0.02;
  const gd = pd + 0.02;
  const gh = GLASS_H - 0.08;
  const glassY = 0.14 + gh / 2 + 0.04;
  const glassFront = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), glassMat);
  glassFront.position.set(0, glassY, gd / 2 + 0.02);
  const glassBack = glassFront.clone();
  glassBack.position.z = -gd / 2 - 0.02;
  glassBack.rotation.y = Math.PI;
  const glassLeft = new THREE.Mesh(new THREE.PlaneGeometry(gd, gh), glassMat);
  glassLeft.rotation.y = -Math.PI / 2;
  glassLeft.position.set(-gw / 2 - 0.02, glassY, 0);
  const glassRight = glassLeft.clone();
  glassRight.rotation.y = Math.PI / 2;
  glassRight.position.x = gw / 2 + 0.02;
  root.add(glassFront, glassBack, glassLeft, glassRight);

  for (const [px, pz] of [
    [-W / 2, D / 2],
    [W / 2, D / 2],
    [-W / 2, -D / 2],
    [W / 2, -D / 2],
  ]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.02, GLASS_H + 0.14, 0.02), brass);
    trim.position.set(px, wallY, pz);
    root.add(trim);
  }

  const marquee = new THREE.Mesh(new THREE.BoxGeometry(W * 0.7, 0.06, 0.08), paint);
  marquee.position.set(0, 0.14 + GLASS_H + 0.04, D / 2 - 0.04);
  const marqueeBand = new THREE.Mesh(new THREE.BoxGeometry(W * 0.65, 0.018, 0.085), brass);
  marqueeBand.position.copy(marquee.position);
  marqueeBand.position.y -= 0.02;
  root.add(marquee, marqueeBand);

  scene.add(root);
  return root;
}

export function buildRails(scene: THREE.Scene): { bridge: THREE.Group; railY: number } {
  const railY = 0.14 + CABINET.GLASS_H - 0.06;
  const bridge = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.BoxGeometry(CABINET.playW, 0.018, 0.03), brass);
  bridge.add(bar);
  const trolley = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.05), brass);
  trolley.position.y = -0.02;
  bridge.add(trolley);
  bridge.position.set(0, railY, 0);
  scene.add(bridge);
  return { bridge, railY };
}