/// <reference types="vite/client" />

interface PlushClawApi {
  insertCoin: () => void;
  drop: () => void;
  setStick: (x: number, y: number) => void;
  refill: () => void;
  setHeroCamera: () => void;
  setWideCamera: () => void;
  setOrbitCamera: (angle: number) => void;
  resetCamera: () => void;
  forceWinScript: () => void;
  forceMissScript: () => void;
  setFilmGrab: (on: boolean) => void;
  beginFilm: () => void;
  endFilm: () => void;
  stepFrame: () => void;
  frameDt: number;
  ready: boolean;
}

interface Window {
  __plushClaw?: () => PlushClawApi;
}