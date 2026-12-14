import * as THREE from "three";
import { brassMaterial } from "./textures";

export interface ClawAssembly {
  root: THREE.Group;
  cord: THREE.Mesh;
  body: THREE.Group;
  prongRoots: THREE.Group[];
}

/** Curved three-prong brass claw on a cord. */
export function buildClawAssembly(): ClawAssembly {
  const root = new THREE.Group();
  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0018, 0.0022, 1, 10),
    new THREE.MeshStandardMaterial({ color: 0x1a1816, roughness: 0.85, metalness: 0.1 }),
  );
  cord.position.y = -0.5;
  root.add(cord);

  const body = new THREE.Group();
  body.position.y = -0.38;
  root.add(body);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.038, 16), brassMaterial);
  hub.castShadow = true;
  body.add(hub);

  const prongMat = brassMaterial.clone();
  prongMat.color = new THREE.Color(0xc9a86a);
  const prongRoots: THREE.Group[] = [];

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
    const pr = new THREE.Group();
    pr.rotation.y = a;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0.016, -0.01, 0),
      new THREE.Vector3(0.038, -0.05, 0),
      new THREE.Vector3(0.03, -0.11, 0.008),
    );
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.0038, 8, false), prongMat);
    tube.castShadow = true;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.006, 10, 8), prongMat);
    tip.position.copy(curve.getPoint(1));
    pr.add(tube, tip);
    prongRoots.push(pr);
    body.add(pr);
  }

  return { root, cord, body, prongRoots };
}

export function setProngSpread(prongRoots: THREE.Group[], open: number) {
  // open 1 = splayed, 0 = closed grip
  const tilt = 0.25 + open * 0.85;
  const yaw = open * 0.22;
  prongRoots.forEach((pr) => {
    pr.rotation.x = tilt;
    pr.rotation.z = (pr.rotation.y > 0 ? 1 : -1) * yaw * 0.15;
  });
}