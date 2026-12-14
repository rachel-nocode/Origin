/// <reference types="vite/client" />

interface PlushClawApi {
  insertCoin: () => void;
  drop: () => void;
  setStick: (x: number, y: number) => void;
  refill: () => void;
  setHeroCamera: () => void;
  setWideCamera: () => void;
  forceWinScript: () => void;
  forceMissScript: () => void;
  debugInfo: () => { sceneChildren: number; plushes: number; sampleY: number | null; claw: { x: number; z: number; y: number } };
  ready: boolean;
}

interface Window {
  __plushClaw?: () => PlushClawApi;
}