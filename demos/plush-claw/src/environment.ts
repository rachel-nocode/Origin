import * as THREE from "three";
import { woodTexture } from "./textures";

export const DESK_TOP_Y = 0.68;

export function buildEnvironment(scene: THREE.Scene): { focus: THREE.Vector3 } {
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 4),
    new THREE.MeshStandardMaterial({ color: 0xe2d8ca, roughness: 0.95 }),
  );
  wall.position.set(0, 1.6, -1.45);
  wall.receiveShadow = true;
  scene.add(wall);

  const desk = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.06, 1.1),
    new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.82, metalness: 0.02 }),
  );
  desk.position.set(0, DESK_TOP_Y - 0.03, 0.08);
  desk.castShadow = true;
  desk.receiveShadow = true;
  scene.add(desk);

  const legMat = new THREE.MeshStandardMaterial({ color: 0x5c4532, roughness: 0.88 });
  for (const [lx, lz] of [
    [-0.75, 0.45],
    [0.75, 0.45],
    [-0.75, -0.35],
    [0.75, -0.35],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, DESK_TOP_Y - 0.03, 0.05), legMat);
    leg.position.set(lx, (DESK_TOP_Y - 0.03) / 2, lz + 0.08);
    leg.castShadow = true;
    scene.add(leg);
  }

  // Soft lamp (out of focus)
  const lamp = new THREE.Group();
  lamp.position.set(0.95, DESK_TOP_Y, -0.55);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.02, 16), legMat);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.35, 8), brassLike());
  stem.position.y = 0.19;
  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.14, 16, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xf5efe6, roughness: 0.9, side: THREE.DoubleSide }),
  );
  shade.position.y = 0.38;
  lamp.add(base, stem, shade);
  scene.add(lamp);
  const lampLight = new THREE.PointLight(0xffe8d0, 0.55, 2.5);
  lampLight.position.set(0.95, DESK_TOP_Y + 0.42, -0.55);
  scene.add(lampLight);

  // Plant silhouette
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.08, 12), legMat);
  pot.position.set(-0.92, DESK_TOP_Y + 0.04, -0.42);
  const plant = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x6a8a62, roughness: 0.95 }),
  );
  plant.position.set(-0.92, DESK_TOP_Y + 0.2, -0.42);
  plant.scale.set(1, 1.25, 0.85);
  scene.add(pot, plant);

  return { focus: new THREE.Vector3(0, DESK_TOP_Y + 0.38, 0.02) };
}

function brassLike() {
  return new THREE.MeshStandardMaterial({ color: 0xb8925a, metalness: 0.75, roughness: 0.4 });
}