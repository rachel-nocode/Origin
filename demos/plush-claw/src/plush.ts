import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import { feltMaterial } from "./textures";

export type PlushKind = "mushroom" | "whale" | "pear" | "frog" | "cloud" | "fox";

export interface PlushDef {
  kind: PlushKind;
  name: string;
  color: number;
  accent?: number;
  knit?: boolean;
}

export const PLUSH_CATALOG: PlushDef[] = [
  { kind: "mushroom", name: "Felt Mushroom", color: 0xc45c4a, accent: 0xf0e6d8 },
  { kind: "whale", name: "Crochet Whale", color: 0x6b8f9c, accent: 0xdce8ec, knit: true },
  { kind: "pear", name: "Knit Pear", color: 0xb8c94e, accent: 0x5a6b28, knit: true },
  { kind: "frog", name: "Sock Frog", color: 0x7a9e6a, accent: 0xf5f0d8 },
  { kind: "cloud", name: "Wool Cloud", color: 0xe8e4dc, accent: 0xb8c0c8 },
  { kind: "fox", name: "Button-Eye Fox", color: 0xd4845c, accent: 0xf5ebe0 },
];

const SCALE = 1.42;
const BALL_R = 0.072;

function stitchSeam(group: THREE.Group, radius: number, color = 0x3a3228) {
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.42 });
  const pts: THREE.Vector3[] = [];
  for (let a = 0; a <= Math.PI * 2; a += 0.28) {
    pts.push(new THREE.Vector3(Math.sin(a) * radius * 0.92, 0.012, Math.cos(a) * radius * 0.92));
  }
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
}

function buttonEye(parent: THREE.Object3D, x: number, y: number, z: number) {
  const white = feltMaterial(0xf8f4ec);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014 * SCALE, 16, 14), white);
  eye.position.set(x, y, z);
  const btn = new THREE.Mesh(new THREE.SphereGeometry(0.007 * SCALE, 12, 10), feltMaterial(0x151515));
  btn.position.set(0, 0, 0.012 * SCALE);
  eye.add(btn);
  const gloss = new THREE.Mesh(
    new THREE.SphereGeometry(0.003 * SCALE, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.1 }),
  );
  gloss.position.set(-0.003 * SCALE, 0.003 * SCALE, 0.014 * SCALE);
  eye.add(gloss);
  parent.add(eye);
}

export function buildPlushMesh(def: PlushDef): THREE.Group {
  const g = new THREE.Group();
  g.name = def.name;
  const body = feltMaterial(def.color, def.knit);
  const seg = 28;

  switch (def.kind) {
    case "mushroom": {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.062 * SCALE, seg, seg / 2, 0, Math.PI * 2, 0, Math.PI / 2),
        body,
      );
      cap.scale.set(1.15, 0.65, 1.15);
      cap.position.y = 0.038 * SCALE;
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024 * SCALE, 0.03 * SCALE, 0.058 * SCALE, seg),
        feltMaterial(def.accent ?? 0xf0e6d8),
      );
      g.add(cap, stem);
      stitchSeam(g, 0.055 * SCALE);
      break;
    }
    case "whale": {
      const torso = new THREE.Mesh(new THREE.SphereGeometry(0.06 * SCALE, seg, seg), body);
      torso.scale.set(1.55, 0.58, 0.8);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.032 * SCALE, 0.05 * SCALE, 12), body);
      tail.rotation.z = Math.PI / 2;
      tail.position.set(-0.085 * SCALE, 0, 0);
      buttonEye(g, 0.045 * SCALE, 0.015 * SCALE, 0.038 * SCALE);
      g.add(torso, tail);
      break;
    }
    case "pear": {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.055 * SCALE, seg, seg), body);
      p.scale.set(0.88, 1.18, 0.88);
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.005 * SCALE, 0.008 * SCALE, 0.028 * SCALE, 8),
        feltMaterial(def.accent ?? 0x5a6b28),
      );
      stem.position.y = 0.068 * SCALE;
      g.add(p, stem);
      stitchSeam(g, 0.048 * SCALE, 0x5a6828);
      break;
    }
    case "frog": {
      const bod = new THREE.Mesh(new THREE.SphereGeometry(0.052 * SCALE, seg, seg), body);
      bod.scale.set(1.25, 0.78, 1.05);
      buttonEye(g, -0.026 * SCALE, 0.032 * SCALE, 0.04 * SCALE);
      buttonEye(g, 0.026 * SCALE, 0.032 * SCALE, 0.04 * SCALE);
      g.add(bod);
      stitchSeam(g, 0.05 * SCALE, 0x4a6a42);
      break;
    }
    case "cloud": {
      [[0, 0.038], [-0.035, 0.028], [0.032, 0.022], [-0.018, 0.015], [0.022, 0.012]].forEach(([x, r], i) => {
        const s = new THREE.Mesh(new THREE.SphereGeometry(r * SCALE, seg, seg), body);
        s.position.set(x * SCALE, 0.012 * i, 0);
        g.add(s);
      });
      break;
    }
    case "fox": {
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.048 * SCALE, seg, seg), body);
      head.scale.set(1.12, 0.98, 1.05);
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.02 * SCALE, 0.038 * SCALE, 10), body);
        ear.position.set(side * 0.032 * SCALE, 0.042 * SCALE, 0);
        ear.rotation.z = side * 0.38;
        g.add(ear);
      }
      const snout = new THREE.Mesh(new THREE.SphereGeometry(0.026 * SCALE, 16, 14), feltMaterial(0xf5ebe0));
      snout.position.set(0, -0.012 * SCALE, 0.036 * SCALE);
      buttonEye(g, -0.018 * SCALE, 0.01 * SCALE, 0.042 * SCALE);
      buttonEye(g, 0.018 * SCALE, 0.01 * SCALE, 0.042 * SCALE);
      g.add(head, snout);
      stitchSeam(g, 0.045 * SCALE);
      break;
    }
  }

  g.scale.setScalar(1);
  return g;
}

export interface PlushInstance {
  id: number;
  def: PlushDef;
  mesh: THREE.Group;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  squish: number;
  wobble: number;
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
    .setLinearDamping(0.72)
    .setAngularDamping(0.9);
  const body = world.createRigidBody(bodyDesc);

  const collider = world.createCollider(
    RAPIER.ColliderDesc.ball(BALL_R).setRestitution(0.14).setFriction(0.92).setDensity(0.32),
    body,
  );

  return {
    id: nextId++,
    def,
    mesh,
    body,
    collider,
    squish: 0,
    wobble: 0,
    grabbed: false,
  };
}

const baseScale = new THREE.Vector3(1, 1, 1);

export function applySquishVisual(mesh: THREE.Group, amount: number) {
  const s = 1 - amount * 0.26;
  const sy = 1 + amount * 0.22;
  mesh.scale.set(baseScale.x * s, baseScale.y * sy, baseScale.z * s);
}

export function applyWobble(mesh: THREE.Group, wobble: number, t: number) {
  if (wobble <= 0) {
    mesh.rotation.x = 0;
    mesh.rotation.z = 0;
    return;
  }
  const a = wobble * 0.35;
  mesh.rotation.x = Math.sin(t * 14) * a;
  mesh.rotation.z = Math.cos(t * 11) * a * 0.7;
}