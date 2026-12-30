import * as THREE from 'three';
import { CONVEYOR_CONFIG } from './config';
import type {
  BeltZone,
  ConveyorMetrics,
  ConveyorSimState,
  ConveyorSystem,
  StainItem,
} from './types';

export interface BeltOuterPlacement {
  d: number;
  zone: BeltZone;
  localX: number;
}

export function randomStainZ(rand: () => number): number {
  return (rand() - 0.5) * (CONVEYOR_CONFIG.W - 0.42);
}

export function positionOnBeltOuter(
  mesh: THREE.Object3D,
  s: number,
  normalOffset = 0,
  zOffset = 0
): BeltOuterPlacement {
  const { L, R_BELT_OUT, BELT_ARC_LEN, BELT_TOTAL_LEN } = CONVEYOR_CONFIG;
  const d = ((s % BELT_TOTAL_LEN) + BELT_TOTAL_LEN) % BELT_TOTAL_LEN;
  const r = R_BELT_OUT + normalOffset;
  let zone: BeltZone = 'top';
  let localX = 0;

  if (d < L) {
    zone = 'top';
    localX = -L / 2 + d;
    mesh.position.set(localX, r, zOffset);
    mesh.rotation.z = 0;
  } else if (d < L + BELT_ARC_LEN) {
    zone = 'right';
    const theta = (d - L) / R_BELT_OUT;
    localX = L / 2 + Math.sin(theta) * r;
    mesh.position.set(localX, Math.cos(theta) * r, zOffset);
    mesh.rotation.z = -theta;
  } else if (d < 2 * L + BELT_ARC_LEN) {
    zone = 'bottom';
    const dd = d - L - BELT_ARC_LEN;
    localX = L / 2 - dd;
    mesh.position.set(localX, -r, zOffset);
    mesh.rotation.z = Math.PI;
  } else {
    zone = 'left';
    const theta = (d - 2 * L - BELT_ARC_LEN) / R_BELT_OUT;
    localX = -L / 2 - Math.sin(theta) * r;
    mesh.position.set(localX, -Math.cos(theta) * r, zOffset);
    mesh.rotation.z = Math.PI - theta;
  }

  return { d, zone, localX };
}

export function applyStainVisual(st: StainItem, visionOn: boolean): void {
  const remain = Math.max(0, 1 - st.cleanProgress);
  st.bodyGroup.visible = remain > 0.04;
  st.bodyGroup.scale.set(0.35 + 0.65 * remain, Math.max(0.05, remain), 0.35 + 0.65 * remain);
  st.haloMat.opacity = 0.82 * Math.pow(remain, 0.75);
  st.targetRingMat.opacity = visionOn && st.detected && remain > 0.08 ? 0.92 : 0.0;
}

export function computeConveyorMetrics(
  conveyor: ConveyorSystem,
  visionOn: boolean
): ConveyorMetrics {
  let active = 0;
  let detected = 0;
  conveyor.stainItems.forEach((st) => {
    if (st.cleanProgress < 0.92) active++;
    if (st.detected && st.cleanProgress < 0.92 && visionOn) detected++;
  });
  return {
    active,
    detected,
    cleaned: conveyor.cleanedCount,
  };
}

export function resetConveyorStains(
  conveyor: ConveyorSystem,
  visionOn: boolean
): ConveyorMetrics {
  conveyor.cleanedCount = 0;
  conveyor.stainItems.forEach((st) => {
    st.cleanProgress = 0;
    st.detected = false;
    st.countedClean = false;
    st.z = randomStainZ(st.rand);
    const info = positionOnBeltOuter(st.outerGroup, st.s, 0, st.z);
    st.zone = info.zone;
    st.lastZone = info.zone;
    st.localX = info.localX;
    applyStainVisual(st, visionOn);
  });
  return computeConveyorMetrics(conveyor, visionOn);
}

export function updateConveyorSlope(conveyor: ConveyorSystem, deg: number): void {
  const {
    L,
    R_BELT_OUT,
    BASE_H,
    BEAM_H,
    MIN_FLOOR_CLEARANCE,
    FOOT_H,
    SCREW_H,
    CLEVIS_DROP,
  } = CONVEYOR_CONFIG;
  const rad = THREE.MathUtils.degToRad(deg);
  const sinR = Math.sin(rad);
  const cosR = Math.cos(rad);

  const clearanceCheckPoints = [
    { x: -L / 2 - 0.275, y: -0.14 },
    { x: L / 2 + 0.275, y: -0.14 },
    { x: -L / 2 + 0.67, y: -0.14 },
    { x: -2.0, y: conveyor.airKnifeLocalY - 0.155 }, // 含集屑盘底部
    { x: -2.35, y: conveyor.airKnifeLocalY + 0.02 },
  ];

  let requiredPivotY: number = BASE_H;
  const enforceClearance = (wyRel: number) => {
    if (wyRel + requiredPivotY < MIN_FLOOR_CLEARANCE) {
      requiredPivotY = MIN_FLOOR_CLEARANCE - wyRel;
    }
  };
  enforceClearance((-L / 2) * sinR - R_BELT_OUT);
  enforceClearance((L / 2) * sinR - R_BELT_OUT);
  clearanceCheckPoints.forEach((p) => enforceClearance(p.x * sinR + p.y * cosR));

  conveyor.tiltAssembly.position.y = requiredPivotY;
  conveyor.tiltAssembly.rotation.z = rad;

  conveyor.legAssemblies.forEach((lp) => {
    const beamBotX = lp.localX * cosR + (BEAM_H / 2) * sinR;
    const beamBotY = requiredPivotY + lp.localX * sinR - (BEAM_H / 2) * cosR;
    const pinOffsetX = CLEVIS_DROP * sinR;
    const colX = beamBotX + pinOffsetX;
    const colBotY = FOOT_H + SCREW_H;
    const colTopY = beamBotY - CLEVIS_DROP * cosR;
    const legH = Math.max(0.15, colTopY - colBotY);

    lp.tieBar.position.set(colX, colBotY + legH * 0.36, 0);

    lp.columns.forEach(({ group, mesh, saddleGroup, side }) => {
      group.position.set(colX, 0, side * conveyor.sideZ);
      mesh.scale.y = legH;
      mesh.position.y = colBotY + legH / 2;
      saddleGroup.position.set(-pinOffsetX, beamBotY, 0);
      saddleGroup.rotation.z = rad;
    });
  });
}

function spawnDebrisBurst(
  conveyor: ConveyorSystem,
  x: number,
  y: number,
  z: number,
  count = 4
): void {
  const pool = conveyor.debrisPool;
  const { DEBRIS_COUNT } = CONVEYOR_CONFIG;
  for (let k = 0; k < count; k++) {
    const idx = pool.cursor;
    pool.cursor = (pool.cursor + 1) % DEBRIS_COUNT;
    pool.positions[idx * 3] = x + (Math.random() - 0.5) * 0.14;
    pool.positions[idx * 3 + 1] = y - 0.01;
    pool.positions[idx * 3 + 2] = z + (Math.random() - 0.5) * 0.18;
    pool.velocities[idx].x = (Math.random() - 0.5) * 1.45;
    pool.velocities[idx].y = -0.35 - Math.random() * 0.85;
    pool.velocities[idx].z = (Math.random() - 0.5) * 1.2;
    pool.life[idx] = 0.7 + Math.random() * 0.6;
  }
}

export function stepConveyorKinematics(
  conveyor: ConveyorSystem,
  state: ConveyorSimState,
  dt: number
): ConveyorMetrics | null {
  const {
    R_BELT_OUT,
    BELT_TOTAL_LEN,
    BELT_UV_PER_METER,
    AIR_PARTICLE_COUNT,
    DEBRIS_COUNT,
  } = CONVEYOR_CONFIG;

  let metrics: ConveyorMetrics | null = null;

  if (state.isRunning && state.beltSpeed > 0) {
    const ds = state.beltSpeed * state.direction * dt;

    // 1. 滚筒与托辊角速度严格同步: dTheta = ds / R
    conveyor.allRotatingParts.forEach((item) => {
      item.group.rotation.z += item.sign * (ds / item.radius);
    });

    // 2. 白色皮带纹理 UV 滚动 (严格零打滑)
    const du = ds * BELT_UV_PER_METER;
    conveyor.beltTexTop.offset.x = (conveyor.beltTexTop.offset.x - du) % 1;
    conveyor.beltTexBot.offset.x = (conveyor.beltTexBot.offset.x + du) % 1;
    conveyor.beltTexArc.offset.x = (conveyor.beltTexArc.offset.x - du) % 1;

    // 3. 浅灰防滑横条闭环移动
    conveyor.cleats.forEach((c) => {
      c.s = ((c.s + ds) % BELT_TOTAL_LEN + BELT_TOTAL_LEN) % BELT_TOTAL_LEN;
      positionOnBeltOuter(c.mesh, c.s, 0.0085, 0);
    });

    // 4. 固体黏附污渍闭环运动 + 上层视觉检出 + 下层气刀剥离清洗
    let anyDetectedNow = false;
    const visionX = conveyor.visionGroup.position.x;
    const airX = conveyor.airKnifeGroup.position.x;

    conveyor.stainItems.forEach((st) => {
      st.lastZone = st.zone;
      st.s = ((st.s + ds) % BELT_TOTAL_LEN + BELT_TOTAL_LEN) % BELT_TOTAL_LEN;
      const info = positionOnBeltOuter(st.outerGroup, st.s, 0, st.z);
      st.zone = info.zone;
      st.localX = info.localX;

      // 已清洗干净的位置回到上层入口时，模拟新一轮生产黏附新污渍
      if (st.cleanProgress >= 0.92 && st.zone === 'top' && st.lastZone !== 'top') {
        st.cleanProgress = 0;
        st.detected = false;
        st.countedClean = false;
        st.z = randomStainZ(st.rand);
        positionOnBeltOuter(st.outerGroup, st.s, 0, st.z);
      }

      // 上层视觉检测龙门架检出固体污渍
      if (
        state.visionOn &&
        st.zone === 'top' &&
        st.cleanProgress < 0.85 &&
        Math.abs(st.localX - visionX) < 0.36
      ) {
        st.detected = true;
        anyDetectedNow = true;
      }

      // 下层气刀高速气流剥离清洗污渍
      if (
        state.airKnifeOn &&
        st.zone === 'bottom' &&
        st.cleanProgress < 1 &&
        Math.abs(st.localX - airX) < 0.32
      ) {
        st.cleanProgress = Math.min(1, st.cleanProgress + dt * 2.8);
        spawnDebrisBurst(conveyor, st.localX, -R_BELT_OUT, st.z, 3);
        if (st.cleanProgress >= 0.92 && !st.countedClean) {
          st.countedClean = true;
          conveyor.cleanedCount++;
        }
      }

      applyStainVisual(st, state.visionOn);
    });

    conveyor.scanConeMat.color.setHex(anyDetectedNow ? 0xf59e0b : 0x38bdf8);
    conveyor.scanConeMat.opacity = anyDetectedNow ? 0.28 : 0.12;
    conveyor.towerGreenMat.emissiveIntensity = anyDetectedNow ? 0.18 : 1.3;
    conveyor.towerAmberMat.emissiveIntensity = anyDetectedNow ? 1.8 : 0.08;
    conveyor.towerRedMat.emissiveIntensity = state.visionOn ? 0.05 : 0.9;
    metrics = computeConveyorMetrics(conveyor, state.visionOn);
  }

  // 5. 气刀高速气流粒子动画 (精准止于白色下皮带外表面)
  if (state.airKnifeOn) {
    const posAttr = conveyor.airParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < AIR_PARTICLE_COUNT; i++) {
      arr[i * 3 + 1] += dt * 1.65;
      if (arr[i * 3 + 1] > conveyor.airTravelMax) {
        arr[i * 3 + 1] = 0;
        arr[i * 3] = (Math.random() - 0.5) * 0.08;
      }
    }
    posAttr.needsUpdate = true;
  }

  // 6. 被吹落的固体污渍碎屑下落散射动画
  const pool = conveyor.debrisPool;
  let debrisDirty = false;
  for (let i = 0; i < DEBRIS_COUNT; i++) {
    if (pool.life[i] > 0) {
      pool.life[i] -= dt;
      pool.velocities[i].y -= dt * 3.8;
      pool.positions[i * 3] += pool.velocities[i].x * dt;
      pool.positions[i * 3 + 1] += pool.velocities[i].y * dt;
      pool.positions[i * 3 + 2] += pool.velocities[i].z * dt;
      if (pool.life[i] <= 0 || pool.positions[i * 3 + 1] < -1.8) {
        pool.positions[i * 3 + 1] = -99;
        pool.life[i] = 0;
      }
      debrisDirty = true;
    }
  }
  if (debrisDirty) {
    const debrisAttr = pool.particles.geometry.getAttribute('position') as THREE.BufferAttribute;
    debrisAttr.needsUpdate = true;
  }

  return metrics;
}
