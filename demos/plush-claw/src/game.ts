import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import { MachineAudio } from "./audio";
import { CABINET, buildCabinet, buildRails } from "./cabinet";
import {
  PLUSH_CATALOG,
  PlushInstance,
  applySquishVisual,
  spawnPlush,
  type PlushDef,
} from "./plush";

export type GamePhase =
  | "need-coin"
  | "ready"
  | "dropping"
  | "grabbing"
  | "rising"
  | "carrying"
  | "releasing";

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export class PlushClawGame {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  audio = new MachineAudio();

  world!: RAPIER.World;
  eventQueue!: RAPIER.EventQueue;

  plushes: PlushInstance[] = [];
  phase: GamePhase = "need-coin";
  hasCoin = false;
  turnTimer = 0;
  readonly TURN_SECONDS = 45;

  // Claw position (play area coords)
  clawX = 0;
  clawZ = 0;
  clawY = 0; // offset down from rail
  targetClawX = 0;
  targetClawZ = 0;
  stickX = 0;
  stickZ = 0;

  bridge!: THREE.Group;
  clawRoot!: THREE.Group;
  clawBody!: THREE.Group;
  prongs: THREE.Mesh[] = [];
  prongOpen = 1;
  cordMesh!: THREE.Mesh;
  cordSway = 0;
  cordSwayV = 0;

  grabJoint: RAPIER.ImpulseJoint | null = null;
  grabAnchor: RAPIER.RigidBody | null = null;
  grabbed: PlushInstance | null = null;
  grabStrength = 0;
  slipTimer = 0;
  releasingPlush: PlushInstance | null = null;
  filmAlwaysGrab = false;

  ticketEl: HTMLElement;
  timerEl: HTMLElement;
  dropBtn: HTMLButtonElement;

  heroMode = false;
  wideMode = false;

  keys = new Set<string>();

  constructor(canvas: HTMLCanvasElement) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xd8cfc0);
    this.scene.fog = new THREE.FogExp2(0xd8cfc0, 0.22);

    this.camera = new THREE.PerspectiveCamera(32, 1, 0.05, 20);
    this.camera.position.set(0.05, 0.42, 0.95);
    this.camera.lookAt(0, 0.26, 0.02);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.ticketEl = document.getElementById("ticket-out")!;
    this.timerEl = document.getElementById("timer")!;
    this.dropBtn = document.getElementById("drop-btn") as HTMLButtonElement;
  }

  async init() {
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.eventQueue = new RAPIER.EventQueue(true);

    buildCabinet(this.scene);
    const { bridge } = buildRails(this.scene);
    this.bridge = bridge;
    this.buildClaw();
    this.buildPhysicsWalls();
    this.setupLights();
    this.refillPlushies();
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  private buildPhysicsWalls() {
    const { playW, playD, floorY } = CABINET;
    const h = 0.5;
    const mk = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
      const b = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z));
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(sx / 2, sy / 2, sz / 2), b);
    };
    const fy = floorY - 0.01;
    mk(0, fy, 0, playW, 0.04, playD);
    mk(0, floorY + h / 2, playD / 2, playW, h, 0.04);
    mk(0, floorY + h / 2, -playD / 2, playW, h, 0.04);
    mk(-playW / 2, floorY + h / 2, 0, 0.04, h, playD);
    mk(playW / 2, floorY + h / 2, 0, 0.04, h, playD);
    // chute lip — front gap
    mk(0.12, floorY + 0.15, playD / 2 - 0.02, 0.08, 0.3, 0.04);
    mk(-0.12, floorY + 0.15, playD / 2 - 0.02, 0.08, 0.3, 0.04);
  }

  private buildClaw() {
    this.clawRoot = new THREE.Group();
    const railY = 0.14 + CABINET.GLASS_H - 0.06;
    this.clawRoot.position.y = railY;

    this.cordMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.003, 0.003, 1, 8),
      new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.8 }),
    );
    this.cordMesh.position.y = -0.5;
    this.clawRoot.add(this.cordMesh);

    this.clawBody = new THREE.Group();
    this.clawBody.position.y = -0.35;
    this.clawRoot.add(this.clawBody);

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.03, 0.04, 12),
      new THREE.MeshStandardMaterial({ color: 0xb8925a, metalness: 0.8, roughness: 0.35 }),
    );
    this.clawBody.add(hub);

    const prongMat = new THREE.MeshStandardMaterial({ color: 0x9a9a9a, metalness: 0.7, roughness: 0.4 });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.09, 0.018), prongMat);
      p.position.set(Math.sin(a) * 0.028, -0.05, Math.cos(a) * 0.028);
      p.rotation.x = 0.35;
      p.rotation.y = a;
      this.prongs.push(p);
      this.clawBody.add(p);
    }

    this.scene.add(this.clawRoot);
    this.clawY = 0.35;
  }

  private setupLights() {
    const amb = new THREE.AmbientLight(0xfff5e8, 0.55);
    this.scene.add(amb);
    const key = new THREE.DirectionalLight(0xfff0dc, 1.1);
    key.position.set(0.8, 1.2, 0.6);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 0.2;
    key.shadow.camera.far = 3;
    key.shadow.camera.left = -0.8;
    key.shadow.camera.right = 0.8;
    key.shadow.camera.top = 0.8;
    key.shadow.camera.bottom = -0.8;
    key.shadow.bias = -0.0002;
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xc8d8f0, 0.35);
    fill.position.set(-0.6, 0.5, -0.4);
    this.scene.add(fill);
    const rim = new THREE.PointLight(0xffe8cc, 0.4, 3);
    rim.position.set(0, 0.7, 0.5);
    this.scene.add(rim);
  }

  refillPlushies() {
    for (const p of this.plushes) {
      this.world.removeRigidBody(p.body);
      this.scene.remove(p.mesh);
    }
    this.plushes = [];
    const spots: [number, number][] = [];
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4; col++) {
        spots.push([
          -0.18 + col * 0.12 + (Math.random() - 0.5) * 0.03,
          -0.12 + row * 0.11 + (Math.random() - 0.5) * 0.02,
        ]);
      }
    }
    PLUSH_CATALOG.forEach((def, i) => {
      const [x, z] = spots[i % spots.length];
      const pos = new THREE.Vector3(x, CABINET.floorY + 0.06, z);
      const inst = spawnPlush(this.world, def, pos);
      inst.mesh.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      this.scene.add(inst.mesh);
      this.plushes.push(inst);
    });
    // extra duplicates for density
    for (let j = 0; j < 6; j++) {
      const def = PLUSH_CATALOG[j % PLUSH_CATALOG.length];
      const pos = new THREE.Vector3(
        (Math.random() - 0.5) * CABINET.playW * 0.75,
        CABINET.floorY + 0.05 + Math.random() * 0.08,
        (Math.random() - 0.5) * CABINET.playD * 0.65,
      );
      const inst = spawnPlush(this.world, def, pos);
      inst.mesh.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      this.scene.add(inst.mesh);
      this.plushes.push(inst);
    }
  }

  insertCoin() {
    if (this.hasCoin && this.phase !== "need-coin") return;
    this.audio.unlock();
    this.audio.coinClink();
    this.hasCoin = true;
    this.phase = "ready";
    this.turnTimer = this.TURN_SECONDS;
    this.timerEl.hidden = false;
    this.dropBtn.disabled = false;
    this.animateCoin();
  }

  private animateCoin() {
    const el = document.getElementById("coin-pending");
    if (!el) return;
    el.classList.add("inserted");
    setTimeout(() => el.classList.remove("inserted"), 900);
  }

  setStick(nx: number, nz: number) {
    this.stickX = THREE.MathUtils.clamp(nx, -1, 1);
    this.stickZ = THREE.MathUtils.clamp(nz, -1, 1);
  }

  drop() {
    if (this.phase !== "ready" && this.phase !== "carrying") return;
    if (this.phase === "carrying") {
      this.releaseAtChute();
      return;
    }
    if (!this.hasCoin) return;
    this.phase = "dropping";
    this.dropBtn.disabled = true;
    this.audio.softThump(0.6);
  }

  private releaseAtChute() {
    if (!this.grabbed) return;
    const prize = this.grabbed;
    this.detachGrab({ x: (Math.random() - 0.5) * 0.2, y: 0.35, z: 1.4 });
    this.releasingPlush = prize;
    this.phase = "releasing";
    this.audio.softThump(0.7);
  }

  private detachGrab(impulse?: { x: number; y: number; z: number }) {
    if (this.grabJoint) {
      this.world.removeImpulseJoint(this.grabJoint, true);
      this.grabJoint = null;
    }
    if (this.grabAnchor) {
      this.world.removeRigidBody(this.grabAnchor);
      this.grabAnchor = null;
    }
    if (this.grabbed) {
      this.grabbed.grabbed = false;
      const b = this.grabbed.body;
      const iv = impulse ?? { x: (Math.random() - 0.5) * 0.5, y: 0.2, z: 0.8 };
      b.setLinvel(iv, true);
      this.grabbed = null;
    }
    this.prongOpen = 1;
  }

  private tryGrab() {
    const clawPos = this.getClawTipWorld();
    let best: PlushInstance | null = null;
    let bestD = 0.08;
    let offset = 1;
    for (const p of this.plushes) {
      if (p.grabbed) continue;
      const t = p.body.translation();
      const dx = t.x - clawPos.x;
      const dy = t.y - clawPos.y;
      const dz = t.z - clawPos.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < bestD) {
        bestD = d;
        best = p;
        offset = Math.sqrt(dx * dx + dz * dz);
      }
    }

    const centerBonus = 1 - THREE.MathUtils.clamp(offset / 0.06, 0, 1);
    const baseChance = 0.35 + centerBonus * 0.45;
    const roll = Math.random();
    if ((!best || roll > baseChance) && !this.filmAlwaysGrab) {
      this.grabStrength = 0.15;
      this.phase = "rising";
      return;
    }
    if (!best) {
      this.grabStrength = 0.15;
      this.phase = "rising";
      return;
    }

    this.grabbed = best;
    best.grabbed = true;
    this.grabStrength = 0.25 + centerBonus * 0.55;
    const anchor = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    this.grabAnchor = anchor;
    anchor.setNextKinematicTranslation({ x: clawPos.x, y: clawPos.y, z: clawPos.z });
    this.grabJoint = this.world.createImpulseJoint(
      RAPIER.JointData.fixed(
        { x: 0, y: 0, z: 0 },
        { w: 1, x: 0, y: 0, z: 0 },
        { x: 0, y: -0.04, z: 0 },
        best.body.rotation(),
      ),
      anchor,
      best.body,
      true,
    );
    this.phase = "rising";
    applySquishVisual(best.mesh, 0.6);
    this.audio.softThump(0.9);
  }

  private getClawTipWorld(): THREE.Vector3 {
    const v = new THREE.Vector3(0, -0.1, 0);
    this.clawBody.localToWorld(v);
    return v;
  }

  printTicket(def: PlushDef) {
    this.audio.ticketPrint();
    this.audio.winChime();
    const el = this.ticketEl;
    el.innerHTML = "";
    const t = document.createElement("div");
    t.className = "ticket";
    t.innerHTML = `<span class="ticket-brand">Plush Claw</span><strong>${def.name}</strong><span class="ticket-sub">Prize ticket · Take to counter</span>`;
    el.appendChild(t);
    requestAnimationFrame(() => t.classList.add("show"));
  }

  setHeroCamera() {
    this.heroMode = true;
    this.wideMode = false;
    this.camera.position.set(0.12, 0.48, 0.55);
    this.camera.fov = 28;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(0, 0.34, 0.05);
  }

  setWideCamera() {
    this.wideMode = true;
    this.heroMode = false;
    this.camera.position.set(0, 0.62, 1.05);
    this.camera.fov = 38;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(0, 0.28, 0);
  }

  resetCamera() {
    this.heroMode = false;
    this.wideMode = false;
    this.camera.position.set(0.05, 0.42, 0.95);
    this.camera.fov = 32;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(0, 0.26, 0.02);
  }

  resize() {
    const w = this.renderer.domElement.clientWidth;
    const h = this.renderer.domElement.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  updateKeyboard(dt: number) {
    const spd = reducedMotion() ? 0.22 : 0.38;
    let dx = this.stickX;
    let dz = this.stickZ;
    if (this.keys.has("ArrowLeft") || this.keys.has("a")) dx -= 1;
    if (this.keys.has("ArrowRight") || this.keys.has("d")) dx += 1;
    if (this.keys.has("ArrowUp") || this.keys.has("w")) dz -= 1;
    if (this.keys.has("ArrowDown") || this.keys.has("s")) dz += 1;
    if (Math.abs(dx) > 0.01 || Math.abs(dz) > 0.01) {
      this.audio.clawWhirr(true);
    } else {
      this.audio.clawWhirr(false);
    }
    const halfW = CABINET.playW / 2 - 0.06;
    const halfD = CABINET.playD / 2 - 0.06;
    if (this.phase === "ready" || this.phase === "carrying") {
      this.targetClawX = THREE.MathUtils.clamp(this.targetClawX + dx * spd * dt, -halfW, halfW);
      this.targetClawZ = THREE.MathUtils.clamp(this.targetClawZ + dz * spd * dt, -halfD, halfD);
    }
  }

  private syncClawVisual(dt: number) {
    const ease = reducedMotion() ? 1 : 1 - Math.pow(0.001, dt);
    this.clawX += (this.targetClawX - this.clawX) * ease;
    this.clawZ += (this.targetClawZ - this.clawZ) * ease;

    const railY = 0.14 + CABINET.GLASS_H - 0.06;
    let targetDrop = 0.35;
    if (this.phase === "dropping" || this.phase === "grabbing") targetDrop = 0.02;
    else if (this.phase === "rising" || this.phase === "carrying") targetDrop = 0.35;
    const dropSpd = reducedMotion() ? 4 : 2.2;
    this.clawY += (targetDrop - this.clawY) * Math.min(1, dropSpd * dt);

    this.cordSwayV += (this.clawX - this.bridge.position.x) * dt * 2;
    this.cordSwayV -= this.cordSway * dt * 8;
    this.cordSwayV *= 0.96;
    this.cordSway += this.cordSwayV;
    if (reducedMotion()) this.cordSway *= 0.2;

    this.bridge.position.set(this.clawX, railY, this.clawZ);
    this.clawRoot.position.set(this.clawX, railY, this.clawZ);
    this.clawBody.position.y = -this.clawY;
    const cordLen = Math.max(0.08, this.clawY - 0.05);
    this.cordMesh.scale.y = cordLen;
    this.cordMesh.position.y = -cordLen / 2;
    this.cordMesh.rotation.z = this.cordSway * 0.15;

    const openTarget = this.phase === "grabbing" ? 0.25 : 1;
    this.prongOpen += (openTarget - this.prongOpen) * Math.min(1, 6 * dt);
    this.prongs.forEach((p, i) => {
      const a = (i / 3) * Math.PI * 2;
      const spread = 0.35 + this.prongOpen * 0.55;
      p.rotation.x = spread;
      p.position.set(Math.sin(a) * 0.028, -0.05, Math.cos(a) * 0.028);
    });
  }

  private updatePhase(dt: number) {
    if (this.phase === "dropping" && this.clawY < 0.04) {
      this.phase = "grabbing";
      this.audio.prongClick();
      setTimeout(() => this.tryGrab(), reducedMotion() ? 80 : 320);
    }
    if (this.phase === "grabbing" && this.prongOpen < 0.4) {
      /* wait tryGrab */
    }
    if (this.phase === "rising") {
      if (this.clawY > 0.3) {
        if (this.grabbed && this.grabStrength > 0.2) {
          this.phase = "carrying";
          this.dropBtn.disabled = false;
          this.dropBtn.textContent = "Release";
        } else {
          this.detachGrab();
          this.phase = "ready";
          this.dropBtn.disabled = false;
          this.dropBtn.textContent = "Drop";
        }
      }
      // slip chance while rising
      if (this.grabbed && this.grabStrength < 0.45 && Math.random() < dt * 0.4) {
        this.detachGrab();
        this.phase = "ready";
        this.dropBtn.disabled = false;
        this.dropBtn.textContent = "Drop";
      }
    }
    if (this.phase === "carrying") {
      // auto move toward chute when carrying
      this.targetClawX += (0 - this.clawX) * dt * 0.35;
      this.targetClawZ += (CABINET.playD / 2 - 0.08 - this.clawZ) * dt * 0.45;
      if (Math.abs(this.clawX) < 0.05 && this.clawZ > CABINET.playD / 2 - 0.12) {
        this.releaseAtChute();
      }
    }
    if (this.phase === "releasing" && this.releasingPlush) {
      const t = this.releasingPlush.body.translation();
      if (t.z > CABINET.playD / 2 + 0.04 && t.y < CABINET.floorY + 0.2) {
        this.printTicket(this.releasingPlush.def);
        this.releasingPlush = null;
        this.phase = "need-coin";
        this.hasCoin = false;
        this.dropBtn.textContent = "Drop";
        this.dropBtn.disabled = true;
        this.timerEl.hidden = true;
      }
    }

    if (this.hasCoin && this.phase === "ready") {
      this.turnTimer -= dt;
      this.timerEl.textContent = `${Math.ceil(this.turnTimer)}s`;
      if (this.turnTimer <= 0) {
        this.hasCoin = false;
        this.phase = "need-coin";
        this.dropBtn.disabled = true;
        this.timerEl.hidden = true;
      }
    }
  }

  private syncPhysics() {
    for (const p of this.plushes) {
      const t = p.body.translation();
      const r = p.body.rotation();
      p.mesh.position.set(t.x, t.y, t.z);
      p.mesh.quaternion.set(r.x, r.y, r.z, r.w);
      if (p.squish > 0) {
        p.squish = Math.max(0, p.squish - 0.02);
        applySquishVisual(p.mesh, p.squish);
      } else {
        p.mesh.scale.set(1, 1, 1);
      }
    }
    // update grab anchor
    if (this.grabAnchor) {
      const tip = this.getClawTipWorld();
      this.grabAnchor.setNextKinematicTranslation({ x: tip.x, y: tip.y, z: tip.z });
    }
  }

  tick(dt: number) {
    this.updateKeyboard(dt);
    this.syncClawVisual(dt);
    this.updatePhase(dt);

    this.world.step(this.eventQueue);
    this.eventQueue.drainCollisionEvents((a, b, started) => {
      if (!started) return;
      for (const p of this.plushes) {
        if (p.collider.handle === a || p.collider.handle === b) {
          p.squish = Math.min(1, p.squish + 0.35);
        }
      }
    });
    this.syncPhysics();

    if (!this.heroMode && !this.wideMode) {
      const t = performance.now() * 0.00015;
      this.camera.position.x = 0.05 + Math.sin(t) * 0.02;
      this.camera.lookAt(0, 0.26, 0.02);
    }

    this.renderer.render(this.scene, this.camera);
  }

  // Filming helpers
  async forceWinScript() {
    this.resetCamera();
    this.filmAlwaysGrab = true;
    this.refillPlushies();
    this.insertCoin();
    this.targetClawX = -0.08;
    this.targetClawZ = -0.02;
    this.clawX = this.targetClawX;
    this.clawZ = this.targetClawZ;
    await new Promise((r) => setTimeout(r, 500));
    this.drop();
    setTimeout(() => {
      this.filmAlwaysGrab = false;
    }, 8000);
  }

  async forceMissScript() {
    this.resetCamera();
    this.filmAlwaysGrab = false;
    if (!this.hasCoin) this.insertCoin();
    this.targetClawX = 0.2;
    this.targetClawZ = -0.15;
    this.clawX = this.targetClawX;
    this.clawZ = this.targetClawZ;
    await new Promise((r) => setTimeout(r, 350));
    this.drop();
  }
}