export type Chad = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  r: number;
  life: number;
};

export function spawnChad(x: number, y: number, reducedMotion: boolean): Chad {
  if (reducedMotion) {
    return { x, y, vx: 0, vy: 0, rot: 0, vrot: 0, r: 2, life: 0 };
  }
  return {
    x,
    y,
    vx: (Math.random() - 0.2) * 4.5,
    vy: -4.5 - Math.random() * 3.5,
    rot: Math.random() * Math.PI,
    vrot: (Math.random() - 0.5) * 0.55,
    r: 3.5 + Math.random() * 2,
    life: 1.2,
  };
}

export function stepChads(chads: Chad[], dt: number, floorY: number, reducedMotion: boolean): void {
  if (reducedMotion) {
    chads.length = 0;
    return;
  }
  const g = 9.8 * 45;
  for (let i = chads.length - 1; i >= 0; i--) {
    const c = chads[i]!;
    c.vy += g * dt;
    c.x += c.vx;
    c.y += c.vy;
    c.rot += c.vrot;
    c.life -= dt * 0.35;
    if (c.y > floorY || c.life <= 0) chads.splice(i, 1);
  }
}