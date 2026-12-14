import * as THREE from "three";
import { brassMaterial, chippedPaintTexture } from "./textures";

const W = 0.68;
const D = 0.52;
const GLASS_H = 0.38;
const WALL_T = 0.035;

export const CABINET = { W, D, H: 0.58, GLASS_H, floorY: 0.11, playW: 0.46, playD: 0.36 };

export function buildCabinet(): THREE.Group {
  const root = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({
    map: chippedPaintTexture(),
    roughness: 0.8,
    metalness: 0.04,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, D), paint);
  base.position.y = 0.06;
  base.castShadow = true;
  base.receiveShadow = true;
  root.add(base);

  const innerMat = new THREE.MeshStandardMaterial({ color: 0xddd0bc, roughness: 0.96 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(CABINET.playW, 0.018, CABINET.playD), innerMat);
  floor.position.set(0, CABINET.floorY, 0);
  floor.receiveShadow = true;
  root.add(floor);

  const pw = CABINET.playW;
  const pd = CABINET.playD;
  const wallY = 0.12 + GLASS_H / 2;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(pw + WALL_T * 2, GLASS_H, WALL_T), paint);
  backWall.position.set(0, wallY, -pd / 2 - WALL_T / 2);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(WALL_T, GLASS_H, pd + WALL_T * 2), paint);
  leftWall.position.set(-pw / 2 - WALL_T / 2, wallY, 0);
  const rightWall = leftWall.clone();
  rightWall.position.x = pw / 2 + WALL_T / 2;
  const topLid = new THREE.Mesh(new THREE.BoxGeometry(pw + WALL_T * 2 + 0.05, WALL_T, pd + WALL_T * 2), paint);
  topLid.position.set(0, 0.12 + GLASS_H + WALL_T / 2, 0);
  root.add(backWall, leftWall, rightWall, topLid);

  // Front fascia below glass
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(W - 0.04, 0.14, 0.04), paint);
  fascia.position.set(0, 0.17, D / 2 - 0.02);
  root.add(fascia);

  const chute = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.05), brassMaterial);
  chute.position.set(0, 0.2, D / 2 - 0.01);
  root.add(chute);

  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.1), innerMat);
  tray.position.set(0, 0.1, D / 2 + 0.055);
  root.add(tray);
  const trayLip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.012), paint);
  trayLip.position.set(0, 0.115, D / 2 + 0.11);
  root.add(trayLip);

  // Glass
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transmission: 0.88,
    opacity: 0.18,
    transparent: true,
    roughness: 0.06,
    metalness: 0,
    thickness: 0.012,
    ior: 1.48,
    envMapIntensity: 0.4,
  });
  const gw = pw + 0.015;
  const gd = pd + 0.015;
  const gh = GLASS_H - 0.06;
  const glassY = 0.12 + gh / 2 + 0.04;
  const gf = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), glassMat);
  gf.position.set(0, glassY, gd / 2 + 0.015);
  const gb = gf.clone();
  gb.position.z = -gd / 2 - 0.015;
  gb.rotation.y = Math.PI;
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(gd, gh), glassMat);
  gl.rotation.y = -Math.PI / 2;
  gl.position.set(-gw / 2 - 0.015, glassY, 0);
  const gr = gl.clone();
  gr.rotation.y = Math.PI / 2;
  gr.position.x = gw / 2 + 0.015;
  root.add(gf, gb, gl, gr);

  // Specular streak on glass
  const streak = new THREE.Mesh(
    new THREE.PlaneGeometry(0.04, gh * 0.7),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.08 }),
  );
  streak.position.set(0.08, glassY, gd / 2 + 0.018);
  root.add(streak);

  for (const [px, pz] of [
    [-W / 2, D / 2],
    [W / 2, D / 2],
    [-W / 2, -D / 2],
    [W / 2, -D / 2],
  ]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.018, GLASS_H + 0.12, 0.018), brassMaterial);
    trim.position.set(px, wallY, pz);
    root.add(trim);
  }

  const marquee = new THREE.Mesh(new THREE.BoxGeometry(W * 0.62, 0.05, 0.07), paint);
  marquee.position.set(0, 0.12 + GLASS_H + 0.035, D / 2 - 0.03);
  const band = new THREE.Mesh(new THREE.BoxGeometry(W * 0.58, 0.014, 0.075), brassMaterial);
  band.position.copy(marquee.position);
  band.position.y -= 0.018;
  root.add(marquee, band);

  // Front coin slot + joystick (decorative 3D)
  const coinPlate = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.02), brassMaterial);
  coinPlate.position.set(0.22, 0.17, D / 2 + 0.01);
  const coinHole = new THREE.Mesh(
    new THREE.BoxGeometry(0.045, 0.055, 0.025),
    new THREE.MeshStandardMaterial({ color: 0x12100e, roughness: 0.9 }),
  );
  coinHole.position.set(0.22, 0.17, D / 2 + 0.015);
  const stickBase = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.012, 16), brassMaterial);
  stickBase.position.set(-0.2, 0.165, D / 2 + 0.012);
  const stickKnob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 12), brassMaterial);
  stickKnob.position.set(-0.2, 0.19, D / 2 + 0.02);
  root.add(coinPlate, coinHole, stickBase, stickKnob);

  return root;
}

export function buildRails(): { bridge: THREE.Group; railY: number } {
  const railY = 0.12 + CABINET.GLASS_H - 0.05;
  const bridge = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.BoxGeometry(CABINET.playW + 0.02, 0.015, 0.028), brassMaterial);
  bar.castShadow = true;
  bridge.add(bar);
  const trolley = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.022, 0.045), brassMaterial);
  trolley.position.y = -0.018;
  trolley.castShadow = true;
  bridge.add(trolley);
  bridge.position.set(0, railY, 0);
  return { bridge, railY };
}