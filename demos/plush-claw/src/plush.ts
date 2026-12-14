import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";

export type PlushKind = "mushroom" | "whale" | "pear" | "frog" | "cloud" | "fox";

export interface PlushDef {
  kind: PlushKind;
  name: string;
  color: number;
  accent?: number;
}

export const PLUSH_CATALOG: PlushDef[] = [
  { kind: "mushroom", name: "Felt Mushroom", color: 0xc45c4a, accent: 0xf0e6d8 },
  { kind: "whale", name: "Crochet Whale", color: 0x6b8f9c, accent: 0xdce8ec },
  { kind: "pear", name: "Knit Pear", color: 0xb8c94e, accent: 0x5a6b28 },
  { kind: "frog", name: "Sock Frog", color: 0x7a9e6a, accent: 0xf5f0d8 },
  { kind: "cloud", name: "Wool Cloud", color: 0xe8e4dc, accent: 0xb8c0c8 },
  { kind: "fox", name: "Button-Eye Fox", color: 0xd4845c, accent: 0xf5ebe0 },
];

function feltMaterial(color: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.92,
    metalness: 0,
  });
}

function stitchLines(group: THREE.Group, color: number) {
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.35 });
  for (let i = 0; i < 3; i++) {
    const pts = [];
    const y = -0.02 + i * 0.02;
    for (let x = -0.04; x <= 0.04; x += 0.01) pts.push(new THREE.Vector3(x, y, 0.041));
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
  }
}

export function buildPlushMesh(def: PlushDef): THREE.Group {
  const g = new THREE.Group();
  g.name = def.name;
  const body = feltMaterial(def.color);

  switch (def.kind) {
    case "mushroom": {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), body);
      cap.scale.set(1.1, 0.7, 1.1);
      cap.position.y = 0.03;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.05, 12), feltMaterial(def.accent ?? 0xf0e6d8));
      g.add(cap, stem);
      break;
    }
    case "whale": {
      const torso = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), body);
      torso.scale.set(1.5, 0.55, 0.75);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.045, 8), body);
      tail.rotation.z = Math.PI / 2;
      tail.position.set(-0.075, 0, 0);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), feltMaterial(0x1a1a1a));
      eye.position.set(0.04, 0.012, 0.035);
      g.add(torso, tail, eye);
      break;
    }
    case "pear": {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 12), body);
      p.scale.set(0.85, 1.15, 0.85);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.025, 6), feltMaterial(def.accent ?? 0x5a6b28));
      stem.position.y = 0.058;
      g.add(p, stem);
      break;
    }
    case "frog": {
      const bod = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 12), body);
      bod.scale.set(1.2, 0.75, 1);
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), feltMaterial(0xffffff));
      eyeL.position.set(-0.022, 0.028, 0.035);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.022;
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), feltMaterial(0x111111));
      pupil.position.set(0, 0, 0.012);
      eyeL.add(pupil.clone());
      eyeR.add(pupil.clone());
      g.add(bod, eyeL, eyeR);
      break;
    }
    case "cloud": {
      const mats = [0.08, 0.04, -0.02].map((x, i) => {
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.032 + i * 0.008, 12, 10), body);
        s.position.set(x, 0.01 * i, 0);
        return s;
      });
      g.add(...mats);
      break;
    }
    case "fox": {
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 12), body);
      head.scale.set(1.1, 0.95, 1);
      const earG = feltMaterial(def.color);
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.035, 6), earG);
        ear.position.set(side * 0.028, 0.038, 0);
        ear.rotation.z = side * 0.35;
        g.add(ear);
      }
      const snout = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), feltMaterial(0xf5ebe0));
      snout.position.set(0, -0.01, 0.032);
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), feltMaterial(0x1a1a1a));
      btn.position.set(-0.015, 0.008, 0.038);
      const btn2 = btn.clone();
      btn2.position.x = 0.015;
      g.add(head, snout, btn, btn2);
      break;
    }
  }

  stitchLines(g, 0x333333);
  return g;
}

export interface PlushInstance {
  id: number;
  def: PlushDef;
  mesh: THREE.Group;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  squish: number;
  grabbed: boolean;
}

let nextId = 1;

export function spawnPlush(
  world: RAPIER.World,
  def: PlushDef,
  position: THREE.Vector3,
): PlushInstance {
  const mesh = buildPlushMesh(def);
  mesh.position.copy(position);

  const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
    .setTranslation(position.x, position.y, position.z)
    .setLinearDamping(0.65)
    .setAngularDamping(0.85);
  const body = world.createRigidBody(bodyDesc);

  const collider = world.createCollider(
    RAPIER.ColliderDesc.ball(0.055)
      .setRestitution(0.12)
      .setFriction(0.95)
      .setDensity(0.35),
    body,
  );

  return {
    id: nextId++,
    def,
    mesh,
    body,
    collider,
    squish: 0,
    grabbed: false,
  };
}

export function applySquishVisual(mesh: THREE.Group, amount: number) {
  const s = 1 - amount * 0.22;
  const sy = 1 + amount * 0.18;
  mesh.scale.set(s, sy, s);
}