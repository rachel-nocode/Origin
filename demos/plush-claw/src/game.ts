import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import { MachineAudio } from "./audio";
import { CABINET, buildCabinet, buildRails } from "./cabinet";
import { buildClawAssembly, setProngSpread } from "./claw";
import { DESK_TOP_Y, buildEnvironment } from "./environment";
import {
  PLUSH_CATALOG,
  PlushInstance,
  applySquishVisual,
  applyWobble,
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

const wy = (y: number) => DESK_TOP_Y + y;
const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export class PlushClawGame {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  audio = new MachineAudio();

  world!: RAPIER.World;
  eventQueue!: RAPIER.EventQueue;

  machine = new THREE.Group();
  lookAt = new THREE.Vector3();
  focus = new THREE.Vector3();

  plushes: PlushInstance[] = [];
  phase: GamePhase = "need-coin";
  hasCoin = false;
  turnTimer = 0;
  readonly TURN_SECONDS = 45;

  clawX = 0;
  clawZ = 0;
  clawY = 0.35;
  targetClawX = 0;
  targetClawZ = 0;
  stickX = 0;
  stickZ = 0;
  velX = 0;
  velZ = 0;

  bridge!: THREE.Group;
  clawRoot!: THREE.Group;
  clawBody!: THREE.Group;
  prongRoots: THREE.Group[] = [];
  prongOpen = 1;
  cordMesh!: THREE.Mesh;
  cordSway = 0;
  cordSwayV = 0;

  grabJoint: RAPIER.ImpulseJoint | null = null;
  grabAnchor: RAPIER.RigidBody | null = null;
  grabbed: PlushInstance | null = null;
  grabStrength = 0;
  grabDelay = 0;
  releasingPlush: PlushInstance | null = null;
  filmAlwaysGrab = false;
  winCelebration = 0;

  ticketMesh: THREE.Group | null = null;
  ticketProgress = 0;

  cameraMode: "default" | "hero" | "wide" | "orbit" = "default";
  orbitAngle = 0;
  filmMode = false;
  simTime = 0;

  ticketEl: HTMLElement;
  timerEl: HTMLElement;
  dropBtn: HTMLButtonElement;

  keys = new Set<string>();

  constructor(canvas: HTMLCanvasElement) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xd4c8b8);
    this.scene.fog = new THREE.Fog(0xd4c8b8, 2.2, 5.5);

    this.camera = new THREE.PerspectiveCamera(34, 1, 0.08, 24);
    this.setDefaultCamera();

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.ticketEl = document.getElementById("ticket-out")!;
    this.timerEl = document.getElementById("timer")!;
    this.dropBtn = document.getElementById("drop-btn") as HTMLButtonElement;
  }

  setDefaultCamera() {
    this.camera.position.set(0.52, wy(0.48), 1.28);
    this.lookAt.set(0, wy(0.36), 0.04);
    this.camera.fov = 36;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.lookAt);
  }

  async init() {
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.eventQueue = new RAPIER.EventQueue(true);

    const env = buildEnvironment(this.scene);
    this.focus.copy(env.focus);

    this.machine.position.y = DESK_TOP_Y;
    this.scene.add(this.machine);

    this.machine.add(buildCabinet());
    const { bridge } = buildRails();
    this.bridge = bridge;
    this.machine.add(this.bridge);
    this.buildClaw();
    this.buildPhysicsWalls();
    this.setupLights();
    this.refillPlushies();
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  private buildPhysicsWalls() {
    const { playW, playD, floorY } = CABINET;
    const h = 0.48;
    const fy = wy(floorY - 0.01);
    const mk = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
      const b = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z));
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(sx / 2, sy / 2, sz / 2), b);
    };
    mk(0, fy, 0.02, playW, 0.04, playD);
    mk(0, wy(floorY) + h / 2, 0.02 + playD / 2, playW, h, 0.04);
    mk(0, wy(floorY) + h / 2, 0.02 - playD / 2, playW, h, 0.04);
    mk(-playW / 2, wy(floorY) + h / 2, 0.02, 0.04, h, playD);
    mk(playW / 2, wy(floorY) + h / 2, 0.02, 0.04, h, playD);
    mk(0.11, wy(floorY) + 0.14, 0.02 + playD / 2 - 0.02, 0.07, 0.28, 0.04);
    mk(-0.11, wy(floorY) + 0.14, 0.02 + playD / 2 - 0.02, 0.07, 0.28, 0.04);
  }

  private buildClaw() {
    const railY = 0.12 + CABINET.GLASS_H - 0.05;
    const asm = buildClawAssembly();
    this.clawRoot = asm.root;
    this.clawRoot.position.y = railY;
    this.cordMesh = asm.cord;
    this.clawBody = asm.body;
    this.prongRoots = asm.prongRoots;
    this.machine.add(this.clawRoot);
    this.clawY = 0.35;
  }

  private setupLights() {
    const amb = new THREE.AmbientLight(0xfff5e8, 0.48);
    this.scene.add(amb);
    const key = new THREE.DirectionalLight(0xfff0dc, 1.15);
    key.position.set(1.1, wy(0.9), 0.9);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 0.3;
    key.shadow.camera.far = 4.5;
    key.shadow.camera.left = -1.2;
    key.shadow.camera.right = 1.2;
    key.shadow.camera.top = 1.2;
    key.shadow.camera.bottom = -0.2;
    key.shadow.bias = -0.00025;
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xc8d4e8, 0.38);
    fill.position.set(-0.8, wy(0.5), -0.6);
    this.scene.add(fill);
    const rim = new THREE.PointLight(0xffe8cc, 0.45, 3.5);
    rim.position.set(0.2, wy(0.75), 0.7);
    this.scene.add(rim);
  }

  refillPlushies() {
    for (const p of this.plushes) {
      this.world.removeRigidBody(p.body);
      this.machine.remove(p.mesh);
    }
    this.plushes = [];
    const layouts: [number, number][] = [
      [-0.1, -0.06],
      [0.08, -0.08],
      [-0.02, 0.02],
      [0.12, 0.04],
      [-0.14, 0.06],
      [0.04, -0.12],
      [-0.08, 0.12],
      [0.14, -0.02],
      [0, 0.08],
    ];
    const picks = [0, 1, 2, 3, 4, 5, 2, 0, 4];
    picks.forEach((idx, i) => {
      const def = PLUSH_CATALOG[idx % PLUSH_CATALOG.length];
      const [x, z] = layouts[i];
      const pos = new THREE.Vector3(x, wy(CABINET.floorY + 0.08), z + 0.02);
      const inst = spawnPlush(this.world, def, pos);
      inst.mesh.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      this.machine.add(inst.mesh);
      this.plushes.push(inst);
    });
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
    document.getElementById("coin-pending")?.classList.add("inserted");
    setTimeout(() => document.getElementById("coin-pending")?.classList.remove("inserted"), 900);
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
    this.detachGrab({ x: (Math.random() - 0.5) * 0.15, y: 0.45, z: 1.1 });
    prize.wobble = 1.25;
    this.releasingPlush = prize;
    this.phase = "releasing";
    this.audio.softThump(0.75);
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
      const iv = impulse ?? { x: (Math.random() - 0.5) * 0.4, y: 0.25, z: 0.6 };
      b.setLinvel(iv, true);
      this.grabbed.wobble = 0.9;
      this.grabbed = null;
    }
    this.prongOpen = 1;
  }

  private tryGrab() {
    const clawPos = this.getClawTipWorld();
    let best: PlushInstance | null = null;
    let bestD = 0.11;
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

    const centerBonus = 1 - THREE.MathUtils.clamp(offset / 0.07, 0, 1);
    const baseChance = 0.38 + centerBonus * 0.42;
    const roll = Math.random();
    if ((!best || roll > baseChance) && !this.filmAlwaysGrab) {
      this.grabStrength = 0.12;
      this.phase = "rising";
      return;
    }
    if (!best) {
      this.grabStrength = 0.12;
      this.phase = "rising";
      return;
    }

    this.grabbed = best;
    best.grabbed = true;
    best.squish = 1;
    this.grabStrength = 0.28 + centerBonus * 0.52;
    const anchor = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    this.grabAnchor = anchor;
    anchor.setNextKinematicTranslation({ x: clawPos.x, y: clawPos.y, z: clawPos.z });
    this.grabJoint = this.world.createImpulseJoint(
      RAPIER.JointData.fixed(
        { x: 0, y: 0, z: 0 },
        { w: 1, x: 0, y: 0, z: 0 },
        { x: 0, y: -0.05, z: 0 },
        best.body.rotation(),
      ),
      anchor,
      best.body,
      true,
    );
    this.phase = "rising";
    applySquishVisual(best.mesh, 0.85);
    this.audio.softThump(0.95);
  }

  private getClawTipWorld(): THREE.Vector3 {
    return this.clawBody.localToWorld(new THREE.Vector3(0, -0.12, 0.01));
  }

  printTicket(def: PlushDef) {
    this.audio.ticketPrint();
    this.audio.winChime();
    this.winCelebration = 2.5;
    this.spawnTicket3D(def.name);
    const el = this.ticketEl;
    el.innerHTML = "";
    const t = document.createElement("div");
    t.className = "ticket";
    t.innerHTML = `<span class="ticket-brand">Plush Claw</span><strong>${def.name}</strong><span class="ticket-sub">Prize ticket · Present at counter</span>`;
    el.appendChild(t);
    requestAnimationFrame(() => t.classList.add("show"));
  }

  private spawnTicket3D(name: string) {
    if (this.ticketMesh) this.machine.remove(this.ticketMesh);
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 96;
    const x = c.getContext("2d")!;
    x.fillStyle = "#fffef6";
    x.fillRect(0, 0, 256, 96);
    x.strokeStyle = "#8a7a68";
    x.setLineDash([4, 3]);
    x.strokeRect(4, 4, 248, 88);
    x.fillStyle = "#6b5f52";
    x.font = "11px monospace";
    x.fillText("PLUSH CLAW", 14, 26);
    x.fillStyle = "#2c241c";
    x.font = "bold 18px Georgia";
    x.fillText(name.slice(0, 22), 14, 58);
    const tex = new THREE.CanvasTexture(c);
    const g = new THREE.Group();
    const paper = new THREE.Mesh(
      new THREE.PlaneGeometry(0.14, 0.05),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide }),
    );
    paper.position.set(0, 0.22, CABINET.D / 2 + 0.14);
    paper.rotation.x = -0.35;
    g.add(paper);
    this.ticketMesh = g;
    this.ticketProgress = 0;
    this.machine.add(g);
  }

  setHeroCamera() {
    this.cameraMode = "hero";
    this.camera.position.set(0.38, wy(0.44), 1.02);
    this.camera.fov = 30;
    this.camera.updateProjectionMatrix();
    this.lookAt.set(0.02, wy(0.34), 0.06);
    this.camera.lookAt(this.lookAt);
  }

  setWideCamera() {
    this.cameraMode = "wide";
    this.camera.position.set(0.05, wy(0.62), 1.55);
    this.camera.fov = 40;
    this.camera.updateProjectionMatrix();
    this.lookAt.set(0, wy(0.34), 0);
    this.camera.lookAt(this.lookAt);
  }

  setOrbitCamera(angle: number) {
    this.cameraMode = "orbit";
    this.orbitAngle = angle;
    const r = 1.45;
    this.camera.position.set(Math.sin(angle) * r, wy(0.5), Math.cos(angle) * r * 0.85 + 0.35);
    this.camera.fov = 38;
    this.camera.updateProjectionMatrix();
    this.lookAt.set(0, wy(0.35), 0);
    this.camera.lookAt(this.lookAt);
  }

  resetCamera() {
    this.cameraMode = "default";
    this.setDefaultCamera();
  }

  setFilmMode(on: boolean) {
    this.filmMode = on;
    if (on) document.body.classList.add("film-mode");
    else document.body.classList.remove("film-mode");
  }

  /** Deterministic sim step for capture (fixed dt). */
  stepFrame(dt: number) {
    this.simTime += dt;
    this.tick(dt);
  }

  resize() {
    const w = this.renderer.domElement.clientWidth;
    const h = this.renderer.domElement.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  updateKeyboard(dt: number) {
    const accel = reducedMotion() ? 2.8 : 4.2;
    const maxSpd = reducedMotion() ? 0.28 : 0.42;
    let dx = this.stickX;
    let dz = this.stickZ;
    if (this.keys.has("ArrowLeft") || this.keys.has("a")) dx -= 1;
    if (this.keys.has("ArrowRight") || this.keys.has("d")) dx += 1;
    if (this.keys.has("ArrowUp") || this.keys.has("w")) dz -= 1;
    if (this.keys.has("ArrowDown") || this.keys.has("s")) dz += 1;
    if (Math.abs(dx) > 0.01 || Math.abs(dz) > 0.01) this.audio.clawWhirr(true);
    else this.audio.clawWhirr(false);

    if (this.phase === "ready" || this.phase === "carrying") {
      this.velX += dx * accel * dt;
      this.velZ += dz * accel * dt;
      const damp = Math.pow(0.0006, dt);
      this.velX *= damp;
      this.velZ *= damp;
      const spd = Math.hypot(this.velX, this.velZ);
      if (spd > maxSpd) {
        this.velX = (this.velX / spd) * maxSpd;
        this.velZ = (this.velZ / spd) * maxSpd;
      }
      const halfW = CABINET.playW / 2 - 0.05;
      const halfD = CABINET.playD / 2 - 0.05;
      this.targetClawX = THREE.MathUtils.clamp(this.targetClawX + this.velX * dt, -halfW, halfW);
      this.targetClawZ = THREE.MathUtils.clamp(this.targetClawZ + this.velZ * dt, -halfD, halfD);
    }
  }

  private syncClawVisual(dt: number) {
    const trolleyEase = reducedMotion() ? 0.35 : 1 - Math.pow(0.0004, dt);
    this.clawX += (this.targetClawX - this.clawX) * trolleyEase;
    this.clawZ += (this.targetClawZ - this.clawZ) * trolleyEase;

    const railY = 0.12 + CABINET.GLASS_H - 0.05;
    let targetDrop = 0.35;
    if (this.phase === "dropping" || this.phase === "grabbing") targetDrop = 0.025;
    else if (this.phase === "rising" || this.phase === "carrying") targetDrop = 0.35;
    const dropEase = reducedMotion() ? 5 : 3;
    this.clawY += (targetDrop - this.clawY) * Math.min(1, dropEase * dt);

    const moveDelta = (this.targetClawX - this.clawX) + (this.targetClawZ - this.clawZ) * 0.3;
    this.cordSwayV += moveDelta * dt * 18;
    this.cordSwayV -= this.cordSway * dt * 9;
    this.cordSwayV *= 0.94;
    this.cordSway += this.cordSwayV;
    if (reducedMotion()) this.cordSway *= 0.15;

    this.bridge.position.set(this.clawX, railY, this.clawZ);
    this.clawRoot.position.set(this.clawX, railY, this.clawZ);
    this.clawBody.position.y = -this.clawY;
    const cordLen = Math.max(0.1, this.clawY - 0.04);
    this.cordMesh.scale.y = cordLen;
    this.cordMesh.position.y = -cordLen / 2;
    this.cordMesh.rotation.z = this.cordSway * 0.22;
    this.cordMesh.rotation.x = this.cordSway * 0.08;

    const openTarget = this.phase === "grabbing" ? 0.08 : 1;
    this.prongOpen += (openTarget - this.prongOpen) * Math.min(1, 7 * dt);
    setProngSpread(this.prongRoots, this.prongOpen);
  }

  private updatePhase(dt: number) {
    if (this.phase === "dropping" && this.clawY < 0.045) {
      this.phase = "grabbing";
      this.grabDelay = reducedMotion() ? 0.1 : 0.34;
      this.audio.prongClick();
    }
    if (this.phase === "grabbing") {
      this.grabDelay -= dt;
      if (this.grabDelay <= 0) {
        this.tryGrab();
        this.grabDelay = 999;
      }
    }
    if (this.phase === "rising") {
      if (this.clawY > 0.28) {
        if (this.grabbed && this.grabStrength > 0.22) {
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
      if (this.grabbed && this.grabStrength < 0.42 && Math.random() < dt * 0.35) {
        this.detachGrab();
        this.phase = "ready";
        this.dropBtn.disabled = false;
        this.dropBtn.textContent = "Drop";
      }
    }
    if (this.phase === "carrying") {
      this.targetClawX += (0 - this.clawX) * dt * 0.4;
      this.targetClawZ += (CABINET.playD / 2 - 0.06 - this.clawZ) * dt * 0.5;
      if (Math.abs(this.clawX) < 0.04 && this.clawZ > CABINET.playD / 2 - 0.1) this.releaseAtChute();
    }
    if (this.phase === "releasing" && this.releasingPlush) {
      const t = this.releasingPlush.body.translation();
      if (t.z > 0.02 + CABINET.playD / 2 + 0.05 && t.y < wy(CABINET.floorY + 0.22)) {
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

    if (this.ticketMesh && this.ticketProgress < 1) {
      this.ticketProgress = Math.min(1, this.ticketProgress + dt * 0.65);
      this.ticketMesh.position.y = 0.08 + this.ticketProgress * 0.06;
    }

    if (this.winCelebration > 0) this.winCelebration -= dt;
  }

  private syncPhysics() {
    for (const p of this.plushes) {
      const t = p.body.translation();
      const r = p.body.rotation();
      p.mesh.position.set(t.x, t.y - DESK_TOP_Y, t.z);
      p.mesh.quaternion.set(r.x, r.y, r.z, r.w);
      if (p.squish > 0) {
        p.squish = Math.max(0, p.squish - 0.028);
        applySquishVisual(p.mesh, p.squish);
      }
      if (p.wobble > 0) {
        p.wobble = Math.max(0, p.wobble - 0.018);
        applyWobble(p.mesh, p.wobble, this.simTime);
      }
    }
    if (this.grabAnchor) {
      const tip = this.getClawTipWorld();
      this.grabAnchor.setNextKinematicTranslation({ x: tip.x, y: tip.y, z: tip.z });
    }
  }

  private updateCamera(dt: number) {
    if (this.cameraMode === "default" && !this.filmMode) {
      const t = this.simTime * 0.12;
      this.camera.position.x = 0.52 + Math.sin(t) * 0.035;
      this.camera.position.y = wy(0.48) + Math.cos(t * 0.7) * 0.02;
      this.lookAt.set(0, wy(0.36), 0.04);
      this.camera.lookAt(this.lookAt);
    }
    if (this.cameraMode === "orbit" && !this.filmMode) {
      this.orbitAngle += dt * 0.22;
      this.setOrbitCamera(this.orbitAngle);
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
          p.squish = Math.min(1, p.squish + 0.4);
        }
      }
    });
    this.syncPhysics();
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
  }

  async forceWinScript() {
    this.resetCamera();
    this.filmAlwaysGrab = true;
    this.refillPlushies();
    this.insertCoin();
    this.targetClawX = -0.04;
    this.targetClawZ = -0.01;
    this.clawX = this.targetClawX;
    this.clawZ = this.targetClawZ;
    this.drop();
  }

  forceMissScript() {
    this.resetCamera();
    this.filmAlwaysGrab = false;
    if (!this.hasCoin) this.insertCoin();
    this.targetClawX = 0.16;
    this.targetClawZ = -0.12;
    this.clawX = this.targetClawX;
    this.clawZ = this.targetClawZ;
    this.drop();
  }
}