import type * as THREE from 'three';

export type BeltDirection = 1 | -1;

export type BeltZone = 'top' | 'right' | 'bottom' | 'left';

export type CameraPresetKey = 'iso' | 'side' | 'roller' | 'vision' | 'air' | 'stain';

export interface ConveyorMetrics {
  active: number;
  detected: number;
  cleaned: number;
}

export interface ConveyorSimState {
  isRunning: boolean;
  direction: BeltDirection;
  beltSpeed: number;
  visionOn: boolean;
  airKnifeOn: boolean;
}

export interface ConveyorAppState extends ConveyorSimState {
  slopeDeg: number;
}

export interface RotatingPart {
  group: THREE.Group;
  radius: number;
  sign: 1 | -1;
}

export interface CleatItem {
  mesh: THREE.Mesh;
  s: number;
}

export interface StainItem {
  outerGroup: THREE.Group;
  bodyGroup: THREE.Group;
  haloMat: THREE.MeshBasicMaterial;
  targetRingMat: THREE.MeshBasicMaterial;
  rand: () => number;
  colorHex: number;
  s: number;
  z: number;
  zone: BeltZone;
  lastZone: BeltZone;
  localX: number;
  cleanProgress: number;
  detected: boolean;
  countedClean: boolean;
}

export interface DebrisVelocity {
  x: number;
  y: number;
  z: number;
}

export interface DebrisPool {
  particles: THREE.Points;
  positions: Float32Array;
  velocities: DebrisVelocity[];
  life: Float32Array;
  cursor: number;
}

export interface LegColumn {
  group: THREE.Group;
  mesh: THREE.Mesh;
  saddleGroup: THREE.Group;
  side: 1 | -1;
}

export interface LegPair {
  localX: number;
  tieBar: THREE.Mesh;
  columns: LegColumn[];
}

export interface ConveyorSystem {
  conveyorRoot: THREE.Group;
  tiltAssembly: THREE.Group;
  sideZ: number;
  airKnifeLocalY: number;
  airTravelMax: number;
  beltTexTop: THREE.CanvasTexture;
  beltTexBot: THREE.CanvasTexture;
  beltTexArc: THREE.CanvasTexture;
  allRotatingParts: RotatingPart[];
  cleats: CleatItem[];
  stainItems: StainItem[];
  debrisPool: DebrisPool;
  visionGroup: THREE.Group;
  airKnifeGroup: THREE.Group;
  scanCone: THREE.Mesh;
  scanConeMat: THREE.MeshBasicMaterial;
  ledMat: THREE.MeshStandardMaterial;
  towerGreenMat: THREE.MeshStandardMaterial;
  towerAmberMat: THREE.MeshStandardMaterial;
  towerRedMat: THREE.MeshStandardMaterial;
  airParticles: THREE.Points;
  legAssemblies: LegPair[];
  cleanedCount: number;
  dispose: () => void;
}
