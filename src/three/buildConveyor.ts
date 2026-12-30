import * as THREE from 'three';
import { CONVEYOR_CONFIG } from './config';
import {
  createGaugeTexture,
  createHazardTexture,
  createHmiTexture,
  createRollerTexture,
  createStainHaloTexture,
  createWhiteBeltTexture,
} from './textures';
import { createBeltArcGeometry, createLumpGeometry, mulberry32 } from './geometry';
import { applyStainVisual, positionOnBeltOuter, randomStainZ } from './kinematics';
import type {
  CleatItem,
  ConveyorSystem,
  DebrisVelocity,
  LegPair,
  RotatingPart,
  StainItem,
} from './types';

export function buildConveyorSystem(maxAniso: number): ConveyorSystem {
  const {
    L,
    W,
    R_DRUM,
    R_TOP,
    R_BOT,
    BELT_T,
    BASE_H,
    BEAM_H,
    BEAM_W,
    R_BELT_OUT,
    BELT_ARC_LEN,
    BELT_TOTAL_LEN,
    BELT_REPEAT_X,
    BELT_UV_PER_METER,
    NUM_CLEATS,
    NUM_STAINS,
    STAIN_SLOTS,
    DEBRIS_COUNT,
    AIR_PARTICLE_COUNT,
    AIR_NOZZLE_TOP,
    LEG_XS,
    FOOT_H,
    SCREW_H,
    CLEVIS_DROP,
  } = CONVEYOR_CONFIG;

  const sides: readonly (1 | -1)[] = [-1, 1];

  // === 程序化纹理 ===
  const beltTexTop = createWhiteBeltTexture(maxAniso, BELT_REPEAT_X, 2);
  const beltTexBot = createWhiteBeltTexture(maxAniso, BELT_REPEAT_X, 2);
  const beltTexArc = createWhiteBeltTexture(maxAniso, BELT_UV_PER_METER * BELT_ARC_LEN, 2);
  const rollerTex = createRollerTexture(maxAniso);
  const stainHaloTex = createStainHaloTexture();
  const hazardTex = createHazardTexture(maxAniso);
  const gaugeTex = createGaugeTexture();
  const hmiTex = createHmiTexture();

  // === 材质 ===
  const matSteel = new THREE.MeshStandardMaterial({ color: 0x9aa4b0, metalness: 0.72, roughness: 0.34 });
  const matDarkSteel = new THREE.MeshStandardMaterial({ color: 0x434a54, metalness: 0.65, roughness: 0.45 });
  const matYellow = new THREE.MeshStandardMaterial({ color: 0xb59b32, metalness: 0.45, roughness: 0.45 });
  const matBeltTop = new THREE.MeshStandardMaterial({ map: beltTexTop, roughness: 0.62, metalness: 0.04 });
  const matBeltBot = new THREE.MeshStandardMaterial({ map: beltTexBot, roughness: 0.62, metalness: 0.04 });
  const matBeltArc = new THREE.MeshStandardMaterial({ map: beltTexArc, roughness: 0.62, metalness: 0.04 });
  const matBeltCleat = new THREE.MeshStandardMaterial({ color: 0xc5ced9, roughness: 0.58, metalness: 0.04 });
  const matRoller = new THREE.MeshStandardMaterial({ map: rollerTex, metalness: 0.78, roughness: 0.28 });
  const matRed = new THREE.MeshStandardMaterial({ color: 0xd93025, roughness: 0.35, metalness: 0.2 });
  const matHazard = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.48, metalness: 0.25 });
  const matChrome = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, metalness: 0.9, roughness: 0.2 });
  const matBrass = new THREE.MeshStandardMaterial({ color: 0xc8a44d, metalness: 0.85, roughness: 0.28 });
  const matRubber = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.92, metalness: 0.05 });
  const matGauge = new THREE.MeshStandardMaterial({ map: gaugeTex, roughness: 0.25, metalness: 0.1 });
  const matHmi = new THREE.MeshStandardMaterial({
    map: hmiTex,
    emissive: 0x1e3a5f,
    emissiveIntensity: 0.45,
    roughness: 0.2,
  });
  const matClearBlue = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.48,
    roughness: 0.15,
    metalness: 0.1,
  });
  const matClearAmber = new THREE.MeshStandardMaterial({
    color: 0xfcd34d,
    transparent: true,
    opacity: 0.42,
    roughness: 0.15,
    metalness: 0.1,
  });

  const conveyorRoot = new THREE.Group();
  conveyorRoot.name = 'IndustrialConveyorRoot';

  const tiltAssembly = new THREE.Group();
  tiltAssembly.name = 'TiltingConveyorFrame';
  tiltAssembly.position.y = BASE_H;
  conveyorRoot.add(tiltAssembly);

  // 1. 两侧真 C 型槽钢机架、横向撑梁、螺栓阵列与警示端护板
  const beamLen = L + 0.3;
  const sideZ = W / 2 + 0.09;

  const cShape = new THREE.Shape();
  const bw = BEAM_W / 2;
  const bh = BEAM_H / 2;
  const webT = 0.014;
  const flgT = 0.018;
  cShape.moveTo(-bw, -bh);
  cShape.lineTo(bw, -bh);
  cShape.lineTo(bw, -bh + flgT);
  cShape.lineTo(-bw + webT, -bh + flgT);
  cShape.lineTo(-bw + webT, bh - flgT);
  cShape.lineTo(bw, bh - flgT);
  cShape.lineTo(bw, bh);
  cShape.lineTo(-bw, bh);
  cShape.closePath();

  const cBeamGeo = new THREE.ExtrudeGeometry(cShape, { depth: beamLen, bevelEnabled: false });
  cBeamGeo.translate(0, 0, -beamLen / 2);
  cBeamGeo.rotateY(Math.PI / 2);

  const boltGeoSmall = new THREE.CylinderGeometry(0.011, 0.011, 0.014, 6);
  boltGeoSmall.rotateX(Math.PI / 2);

  sides.forEach((side) => {
    const beam = new THREE.Mesh(cBeamGeo, matSteel);
    beam.position.set(0, 0, side * sideZ);
    if (side > 0) beam.rotation.y = Math.PI;
    beam.castShadow = true;
    beam.receiveShadow = true;
    tiltAssembly.add(beam);

    for (let bx = -L / 2 + 0.4; bx <= L / 2 - 0.4; bx += 0.95) {
      [-0.055, 0.055].forEach((by) => {
        const bolt = new THREE.Mesh(boltGeoSmall, matDarkSteel);
        bolt.position.set(bx, by, side * (sideZ - bw + webT + 0.005));
        tiltAssembly.add(bolt);
      });
    }

    [-L / 2, L / 2].forEach((endX) => {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.27, 0.025), matHazard);
      plate.position.set(endX, 0, side * (sideZ + 0.036));
      plate.castShadow = true;
      tiltAssembly.add(plate);
      [-0.22, 0.22].forEach((ox) => {
        [-0.095, 0.095].forEach((oy) => {
          const pb = new THREE.Mesh(boltGeoSmall, matChrome);
          pb.position.set(endX + ox, oy, side * (sideZ + 0.052));
          tiltAssembly.add(pb);
        });
      });
    });
  });

  const crossTieGeo = new THREE.BoxGeometry(0.05, 0.05, (sideZ - bw) * 2);
  [-2.9, -1.5, 0.0, 1.5, 2.95].forEach((tx) => {
    const tie = new THREE.Mesh(crossTieGeo, matDarkSteel);
    tie.position.set(tx, -0.06, 0);
    tie.castShadow = true;
    tiltAssembly.add(tie);
  });

  // 2. 主/从动滚筒 + 轴承座与主轴
  const rotatingDrums: RotatingPart[] = [];
  const drumGeo = new THREE.CylinderGeometry(R_DRUM, R_DRUM, W + 0.04, 32);
  drumGeo.rotateX(Math.PI / 2);
  const drumShaftGeo = new THREE.CylinderGeometry(0.032, 0.032, sideZ * 2 + 0.16, 16);
  drumShaftGeo.rotateX(Math.PI / 2);
  const pillowBlockGeo = new THREE.BoxGeometry(0.16, 0.18, 0.08);

  [-L / 2, L / 2].forEach((xPos, idx) => {
    const drumGroup = new THREE.Group();
    drumGroup.name = idx === 0 ? 'DriveDrum_Left' : 'TailDrum_Right';
    drumGroup.position.set(xPos, 0, 0);

    const drumMesh = new THREE.Mesh(drumGeo, matRoller);
    drumMesh.castShadow = true;
    drumGroup.add(drumMesh);
    drumGroup.add(new THREE.Mesh(drumShaftGeo, matDarkSteel));

    for (let a = 0; a < 6; a++) {
      const ang = (a / 6) * Math.PI * 2;
      const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, W + 0.07), matDarkSteel);
      bolt.position.set(Math.cos(ang) * (R_DRUM * 0.65), Math.sin(ang) * (R_DRUM * 0.65), 0);
      drumGroup.add(bolt);
    }

    sides.forEach((side) => {
      const pb = new THREE.Mesh(pillowBlockGeo, matDarkSteel);
      pb.position.set(xPos, 0, side * (sideZ + 0.01));
      pb.castShadow = true;
      tiltAssembly.add(pb);
    });

    tiltAssembly.add(drumGroup);
    rotatingDrums.push({ group: drumGroup, radius: R_DRUM, sign: -1 });
  });

  // 3. 上层承载托辊 (10组)
  const topRollers: RotatingPart[] = [];
  const topRollerGeo = new THREE.CylinderGeometry(R_TOP, R_TOP, W - 0.04, 24);
  topRollerGeo.rotateX(Math.PI / 2);
  const rollerAxleGeo = new THREE.CylinderGeometry(0.014, 0.014, (sideZ - BEAM_W / 2) * 2 + 0.02, 12);
  rollerAxleGeo.rotateX(Math.PI / 2);
  const topRollerY = R_DRUM - R_TOP;

  for (let i = 0; i < 10; i++) {
    const rx = -L / 2 + 0.65 + i * ((L - 1.3) / 9);
    sides.forEach((side) => {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.04), matDarkSteel);
      bracket.position.set(rx, topRollerY - 0.07, side * (sideZ - BEAM_W / 2 - 0.02));
      tiltAssembly.add(bracket);
    });
    const axle = new THREE.Mesh(rollerAxleGeo, matDarkSteel);
    axle.position.set(rx, topRollerY, 0);
    tiltAssembly.add(axle);

    const rGroup = new THREE.Group();
    rGroup.name = `TopCarrierRoller_${i + 1}`;
    rGroup.position.set(rx, topRollerY, 0);
    const rMesh = new THREE.Mesh(topRollerGeo, matRoller);
    rMesh.castShadow = true;
    rGroup.add(rMesh);
    tiltAssembly.add(rGroup);
    topRollers.push({ group: rGroup, radius: R_TOP, sign: -1 });
  }

  // 4. 下层回程托辊 (4组)
  const botRollers: RotatingPart[] = [];
  const botRollerGeo = new THREE.CylinderGeometry(R_BOT, R_BOT, W - 0.04, 20);
  botRollerGeo.rotateX(Math.PI / 2);
  const botRollerY = -(R_DRUM + BELT_T + R_BOT);
  const botBracketTop = -0.04;
  const botBracketBot = botRollerY - 0.053;
  const botBracketH = botBracketTop - botBracketBot;
  const botBracketY = (botBracketTop + botBracketBot) / 2;

  for (let i = 0; i < 4; i++) {
    const rx = -L / 2 + 1.4 + i * ((L - 2.8) / 3);
    sides.forEach((side) => {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.07, botBracketH, 0.04), matDarkSteel);
      bracket.position.set(rx, botBracketY, side * (sideZ - BEAM_W / 2 - 0.02));
      tiltAssembly.add(bracket);
    });
    const axle = new THREE.Mesh(rollerAxleGeo, matDarkSteel);
    axle.position.set(rx, botRollerY, 0);
    tiltAssembly.add(axle);

    const rGroup = new THREE.Group();
    rGroup.name = `BottomReturnRoller_${i + 1}`;
    rGroup.position.set(rx, botRollerY, 0);
    rGroup.add(new THREE.Mesh(botRollerGeo, matRoller));
    tiltAssembly.add(rGroup);
    botRollers.push({ group: rGroup, radius: R_BOT, sign: 1 });
  }

  // 5. 白色闭环皮带上下段与两端包覆弧面
  const beltTopMesh = new THREE.Mesh(new THREE.BoxGeometry(L, BELT_T, W), matBeltTop);
  beltTopMesh.name = 'WhiteBelt_Top';
  beltTopMesh.position.set(0, R_DRUM + BELT_T / 2, 0);
  beltTopMesh.castShadow = true;
  beltTopMesh.receiveShadow = true;
  tiltAssembly.add(beltTopMesh);

  const beltBotMesh = new THREE.Mesh(new THREE.BoxGeometry(L, BELT_T, W), matBeltBot);
  beltBotMesh.name = 'WhiteBelt_Bottom';
  beltBotMesh.position.set(0, -(R_DRUM + BELT_T / 2), 0);
  beltBotMesh.castShadow = true;
  beltBotMesh.receiveShadow = true;
  tiltAssembly.add(beltBotMesh);

  const beltArcGeo = createBeltArcGeometry(R_DRUM, R_BELT_OUT, W, 32);
  const beltRightArc = new THREE.Mesh(beltArcGeo, matBeltArc);
  beltRightArc.name = 'WhiteBelt_WrapRight';
  beltRightArc.position.set(L / 2, 0, 0);
  beltRightArc.castShadow = true;
  beltRightArc.receiveShadow = true;
  tiltAssembly.add(beltRightArc);

  const beltLeftArc = new THREE.Mesh(beltArcGeo, matBeltArc);
  beltLeftArc.name = 'WhiteBelt_WrapLeft';
  beltLeftArc.position.set(-L / 2, 0, 0);
  beltLeftArc.rotation.z = Math.PI;
  beltLeftArc.castShadow = true;
  beltLeftArc.receiveShadow = true;
  tiltAssembly.add(beltLeftArc);

  // 6. 浅灰 TPU 防滑横条
  const cleats: CleatItem[] = [];
  const cleatGeo = new THREE.BoxGeometry(0.032, 0.018, W - 0.06);
  for (let i = 0; i < NUM_CLEATS; i++) {
    const m = new THREE.Mesh(cleatGeo, matBeltCleat);
    m.castShadow = true;
    m.receiveShadow = true;
    const initS = (i / NUM_CLEATS) * BELT_TOTAL_LEN;
    positionOnBeltOuter(m, initS, 0.0085, 0);
    tiltAssembly.add(m);
    cleats.push({ mesh: m, s: initS });
  }

  // 7. 固体黏附污渍与碎屑粒子池
  const stainMaterials = [
    new THREE.MeshStandardMaterial({ color: 0x453123, roughness: 0.9, metalness: 0.04 }),
    new THREE.MeshStandardMaterial({ color: 0x2b221d, roughness: 0.68, metalness: 0.09 }),
    new THREE.MeshStandardMaterial({ color: 0x61442a, roughness: 0.86, metalness: 0.03 }),
    new THREE.MeshStandardMaterial({ color: 0x4f463b, roughness: 0.94, metalness: 0.02 }),
  ];
  const stainHaloMatBase = new THREE.MeshBasicMaterial({
    map: stainHaloTex,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const stainItems: StainItem[] = [];
  for (let i = 0; i < NUM_STAINS; i++) {
    const rand = mulberry32(1000 + i * 97);
    const outerGroup = new THREE.Group();
    outerGroup.name = `SolidStainCluster_${i + 1}`;
    const bodyGroup = new THREE.Group();
    outerGroup.add(bodyGroup);

    const haloScaleX = 0.22 + rand() * 0.14;
    const haloScaleZ = 0.2 + rand() * 0.14;
    const haloMat = stainHaloMatBase.clone();
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(haloScaleX * 2, haloScaleZ * 2), haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.rotation.z = rand() * Math.PI * 2;
    halo.position.y = 0.002;
    bodyGroup.add(halo);

    const primaryMat = stainMaterials[i % stainMaterials.length];
    const secondaryMat = stainMaterials[(i + 1) % stainMaterials.length];
    const mainCount = 2 + (i % 2);

    for (let m = 0; m < mainCount; m++) {
      const rx = (m === 0 ? 0.095 : 0.062) * (0.85 + rand() * 0.45);
      const rz = (m === 0 ? 0.085 : 0.055) * (0.85 + rand() * 0.45);
      const h = (m === 0 ? 0.036 : 0.025) * (0.82 + rand() * 0.55);
      const lump = new THREE.Mesh(
        createLumpGeometry(rx, h, rz, i * 31 + m * 17 + 7, 2),
        m === 0 ? primaryMat : secondaryMat
      );
      if (m > 0) {
        const ang = rand() * Math.PI * 2;
        const dist = 0.045 + rand() * 0.048;
        lump.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
      }
      lump.rotation.y = rand() * Math.PI * 2;
      lump.castShadow = true;
      lump.receiveShadow = true;
      bodyGroup.add(lump);
    }

    const crumbCount = 7 + Math.floor(rand() * 5);
    for (let c = 0; c < crumbCount; c++) {
      const cr = 0.012 + rand() * 0.022;
      const ch = 0.008 + rand() * 0.016;
      const crumb = new THREE.Mesh(
        createLumpGeometry(cr, ch, cr * (0.75 + rand() * 0.5), i * 101 + c * 23, 1),
        c % 2 === 0 ? primaryMat : secondaryMat
      );
      const ang = rand() * Math.PI * 2;
      const dist = 0.08 + rand() * 0.11;
      crumb.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
      crumb.rotation.y = rand() * Math.PI * 2;
      crumb.castShadow = true;
      bodyGroup.add(crumb);
    }

    const targetRingMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const maxHalo = Math.max(haloScaleX, haloScaleZ);
    const targetRing = new THREE.Mesh(
      new THREE.RingGeometry(maxHalo * 0.88, maxHalo * 0.98, 28),
      targetRingMat
    );
    targetRing.rotation.x = -Math.PI / 2;
    targetRing.position.y = 0.005;
    outerGroup.add(targetRing);

    const s = (STAIN_SLOTS[i] / NUM_CLEATS) * BELT_TOTAL_LEN;
    const z = randomStainZ(rand);
    const info = positionOnBeltOuter(outerGroup, s, 0, z);
    tiltAssembly.add(outerGroup);

    const item: StainItem = {
      outerGroup,
      bodyGroup,
      haloMat,
      targetRingMat,
      rand,
      colorHex: primaryMat.color.getHex(),
      s,
      z,
      zone: info.zone,
      lastZone: info.zone,
      localX: info.localX,
      cleanProgress: 0,
      detected: false,
      countedClean: false,
    };
    applyStainVisual(item, true);
    stainItems.push(item);
  }

  const debrisGeo = new THREE.BufferGeometry();
  const debrisPos = new Float32Array(DEBRIS_COUNT * 3);
  const debrisVel: DebrisVelocity[] = [];
  const debrisLife = new Float32Array(DEBRIS_COUNT);
  for (let i = 0; i < DEBRIS_COUNT; i++) {
    debrisPos[i * 3 + 1] = -99;
    debrisVel.push({ x: 0, y: 0, z: 0 });
    debrisLife[i] = 0;
  }
  debrisGeo.setAttribute('position', new THREE.BufferAttribute(debrisPos, 3));
  const debrisMat = new THREE.PointsMaterial({
    color: 0x4b3626,
    size: 0.042,
    transparent: true,
    opacity: 0.92,
  });
  const debrisParticles = new THREE.Points(debrisGeo, debrisMat);
  debrisParticles.name = 'StrippedStainDebris';
  tiltAssembly.add(debrisParticles);

  // 8. 左侧电机与涡轮减速机
  const motorGroup = new THREE.Group();
  motorGroup.name = 'DriveMotorAssembly';
  motorGroup.position.set(-L / 2, 0, sideZ + 0.25);

  const gearbox = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.28), matDarkSteel);
  gearbox.castShadow = true;
  motorGroup.add(gearbox);

  [-0.1, 0.1].forEach((ry) => {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.022, 0.3), matSteel);
    rib.position.y = ry;
    motorGroup.add(rib);
  });
  const eyeBolt = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.008, 8, 16), matChrome);
  eyeBolt.position.set(0, 0.2, 0);
  motorGroup.add(eyeBolt);

  const motorMount = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.08), matSteel);
  motorMount.position.set(0, 0, -0.18);
  motorGroup.add(motorMount);

  const gbFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 20), matSteel);
  gbFlange.rotation.z = Math.PI / 2;
  gbFlange.position.set(0.18, 0, 0);
  motorGroup.add(gbFlange);

  const coupling = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 16), matChrome);
  coupling.rotation.x = Math.PI / 2;
  coupling.position.set(0, 0, -0.14);
  motorGroup.add(coupling);

  const motorBody = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.138, 0.44, 24), matSteel);
  motorBody.rotation.z = Math.PI / 2;
  motorBody.position.set(0.41, 0, 0);
  motorBody.castShadow = true;
  motorGroup.add(motorBody);

  for (let f = 0; f < 12; f++) {
    const ang = (f / 12) * Math.PI * 2;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.012, 0.026), matDarkSteel);
    fin.position.set(0.38, Math.cos(ang) * 0.143, Math.sin(ang) * 0.143);
    fin.rotation.x = -ang;
    motorGroup.add(fin);
  }

  const fanCowl = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.125, 0.12, 24), matDarkSteel);
  fanCowl.rotation.z = Math.PI / 2;
  fanCowl.position.set(0.66, 0, 0);
  fanCowl.castShadow = true;
  motorGroup.add(fanCowl);
  [0.05, 0.09].forEach((gr) => {
    const grille = new THREE.Mesh(new THREE.TorusGeometry(gr, 0.004, 6, 20), matChrome);
    grille.rotation.y = Math.PI / 2;
    grille.position.set(0.722, 0, 0);
    motorGroup.add(grille);
  });

  const jBox = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.14), matDarkSteel);
  jBox.position.set(0.35, 0.17, 0);
  motorGroup.add(jBox);
  const gland = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 10), matBrass);
  gland.rotation.z = Math.PI / 2;
  gland.position.set(0.45, 0.17, 0);
  motorGroup.add(gland);
  tiltAssembly.add(motorGroup);

  // 9. 上层视觉检测龙门架 + 三色工业状态灯塔
  const visionGroup = new THREE.Group();
  visionGroup.name = 'VisionInspectionGantry';
  visionGroup.position.set(-0.6, 0, 0);
  sides.forEach((side) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.35, 0.1), matSteel);
    post.position.set(0, 0.65, side * (sideZ + 0.05));
    post.castShadow = true;
    visionGroup.add(post);

    const postBase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.03), matDarkSteel);
    postBase.position.set(0, 0.02, side * (sideZ + 0.015));
    visionGroup.add(postBase);

    const gusset = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.16), matDarkSteel);
    gusset.position.set(0, 1.21, side * (sideZ - 0.04));
    visionGroup.add(gusset);
  });
  const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, (sideZ + 0.05) * 2 + 0.1), matSteel);
  crossBar.position.set(0, 1.3, 0);
  crossBar.castShadow = true;
  visionGroup.add(crossBar);

  const towerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.14, 12), matChrome);
  towerPole.position.set(0, 1.42, sideZ + 0.05);
  visionGroup.add(towerPole);
  const towerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.03, 16), matDarkSteel);
  towerBase.position.set(0, 1.365, sideZ + 0.05);
  visionGroup.add(towerBase);

  const towerGreenMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });
  const towerAmberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.1,
    roughness: 0.2,
  });
  const towerRedMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.05,
    roughness: 0.2,
  });
  [
    { y: 1.515, mat: towerGreenMat },
    { y: 1.575, mat: towerAmberMat },
    { y: 1.635, mat: towerRedMat },
  ].forEach(({ y, mat }) => {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.052, 18), mat);
    seg.position.set(0, y, sideZ + 0.05);
    visionGroup.add(seg);
  });
  const towerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.016, 18), matDarkSteel);
  towerCap.position.set(0, 1.67, sideZ + 0.05);
  visionGroup.add(towerCap);

  const camFlange = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.22), matSteel);
  camFlange.position.set(0, 1.24, 0);
  visionGroup.add(camFlange);

  const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.18), matDarkSteel);
  camBody.position.set(0, 1.15, 0);
  camBody.castShadow = true;
  visionGroup.add(camBody);

  const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.13, 24), matDarkSteel);
  camLens.position.set(0, 1.005, 0);
  visionGroup.add(camLens);
  [1.035, 0.975].forEach((ry) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.016, 24), matChrome);
    ring.position.set(0, ry, 0);
    visionGroup.add(ring);
  });
  const lensGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.008, 24),
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      roughness: 0.05,
      metalness: 0.9,
    })
  );
  lensGlass.position.set(0, 0.94, 0);
  visionGroup.add(lensGlass);

  const ledCrossTie = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.56), matDarkSteel);
  ledCrossTie.position.set(0, 1.245, 0);
  visionGroup.add(ledCrossTie);

  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x66ccff,
    emissiveIntensity: 1.5,
  });
  sides.forEach((xSide) => {
    const barGroup = new THREE.Group();
    barGroup.position.set(xSide * 0.16, 1.06, 0);
    barGroup.rotation.z = xSide * 0.16;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.034, 0.74), matDarkSteel);
    housing.position.y = 0.012;
    barGroup.add(housing);
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.016, 0.71), ledMat);
    diffuser.position.y = -0.01;
    barGroup.add(diffuser);
    visionGroup.add(barGroup);

    [-0.24, 0.24].forEach((zOff) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.19, 0.03), matSteel);
      arm.position.set(xSide * 0.16, 1.155, zOff);
      visionGroup.add(arm);
    });
  });

  const lensBottomY = 0.94;
  const coneH = lensBottomY - R_BELT_OUT;
  const scanConeMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const scanCone = new THREE.Mesh(new THREE.ConeGeometry(0.56, coneH, 4, 1, true), scanConeMat);
  scanCone.position.set(0, R_BELT_OUT + coneH / 2, 0);
  scanCone.rotation.y = Math.PI / 4;
  visionGroup.add(scanCone);
  tiltAssembly.add(visionGroup);

  // 10. 下部气刀清洗设备 + 集屑盘 + FRL 气动三联件
  const airKnifeLocalY = -(R_BELT_OUT + 0.22);
  const airKnifeGroup = new THREE.Group();
  airKnifeGroup.name = 'AirKnifeCleaningSystem';
  airKnifeGroup.position.set(-2.0, airKnifeLocalY, 0);

  const akShape = new THREE.Shape();
  akShape.moveTo(-0.075, -0.045);
  akShape.quadraticCurveTo(0, -0.068, 0.075, -0.045);
  akShape.lineTo(0.038, 0.045);
  akShape.lineTo(-0.038, 0.045);
  akShape.closePath();
  const akGeo = new THREE.ExtrudeGeometry(akShape, { depth: W + 0.1, bevelEnabled: false });
  akGeo.translate(0, 0, -(W + 0.1) / 2);
  const knifeBar = new THREE.Mesh(akGeo, matSteel);
  knifeBar.castShadow = true;
  airKnifeGroup.add(knifeBar);

  const nozzleSlit = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.01, W + 0.04), matDarkSteel);
  nozzleSlit.position.y = 0.046;
  airKnifeGroup.add(nozzleSlit);

  sides.forEach((side) => {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.095, 0.018), matDarkSteel);
    cap.position.set(0, -0.004, side * ((W + 0.1) / 2 + 0.006));
    airKnifeGroup.add(cap);
  });

  const knifeBracketTop = -0.05 - airKnifeLocalY;
  sides.forEach((side) => {
    const kBracket = new THREE.Mesh(new THREE.BoxGeometry(0.1, knifeBracketTop, 0.035), matDarkSteel);
    kBracket.position.set(0, knifeBracketTop / 2, side * (sideZ - BEAM_W / 2 - 0.0175));
    airKnifeGroup.add(kBracket);
  });

  const trayGroup = new THREE.Group();
  trayGroup.position.set(0, -0.14, 0);
  const trayBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.016, W + 0.06), matDarkSteel);
  trayBase.receiveShadow = true;
  trayGroup.add(trayBase);
  sides.forEach((xs) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.065, W + 0.06), matSteel);
    wall.position.set(xs * 0.23, 0.03, 0);
    trayGroup.add(wall);
  });
  sides.forEach((zs) => {
    const hang = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.025), matDarkSteel);
    hang.position.set(0.18, 0.07, zs * (W / 2 + 0.02));
    trayGroup.add(hang);
  });
  airKnifeGroup.add(trayGroup);

  const frlGroup = new THREE.Group();
  frlGroup.position.set(-0.35, 0.1, sideZ + 0.14);
  const frlHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.09), matDarkSteel);
  frlHead.position.y = 0.06;
  frlGroup.add(frlHead);

  const fBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.12, 16), matClearBlue);
  fBowl.position.set(-0.075, -0.025, 0);
  frlGroup.add(fBowl);
  const fCore = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.08, 12), matChrome);
  fCore.position.set(-0.075, -0.02, 0);
  frlGroup.add(fCore);

  const regKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.055, 16), matRed);
  regKnob.position.set(0, 0.115, 0);
  frlGroup.add(regKnob);
  const gaugeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.026, 20), matDarkSteel);
  gaugeBody.rotation.x = Math.PI / 2;
  gaugeBody.position.set(0, 0.06, 0.055);
  frlGroup.add(gaugeBody);
  const gaugeFace = new THREE.Mesh(new THREE.CircleGeometry(0.034, 20), matGauge);
  gaugeFace.position.set(0, 0.06, 0.069);
  frlGroup.add(gaugeFace);

  const lBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.12, 16), matClearAmber);
  lBowl.position.set(0.075, -0.025, 0);
  frlGroup.add(lBowl);
  airKnifeGroup.add(frlGroup);

  const frlBracketTop = -0.05 - airKnifeLocalY;
  const frlBracket = new THREE.Mesh(new THREE.BoxGeometry(0.1, frlBracketTop - 0.17, 0.14), matSteel);
  frlBracket.position.set(-0.35, (frlBracketTop + 0.17) / 2, sideZ + 0.08);
  airKnifeGroup.add(frlBracket);

  const airPipeX = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.35, 12), matChrome);
  airPipeX.rotation.z = Math.PI / 2;
  airPipeX.position.set(-0.175, 0, sideZ + 0.14);
  airKnifeGroup.add(airPipeX);
  const airPipeDrop = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 12), matChrome);
  airPipeDrop.position.set(-0.35, 0.055, sideZ + 0.14);
  airKnifeGroup.add(airPipeDrop);
  const airPipeZ = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, sideZ + 0.14 - (W / 2 + 0.05) + 0.02, 12),
    matChrome
  );
  airPipeZ.rotation.x = Math.PI / 2;
  airPipeZ.position.set(0, 0, (W / 2 + 0.05 + sideZ + 0.14) / 2 - 0.01);
  airKnifeGroup.add(airPipeZ);
  const elbowFitting = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 12), matBrass);
  elbowFitting.position.set(0, 0, sideZ + 0.14);
  airKnifeGroup.add(elbowFitting);
  const elbowFitting2 = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 12), matBrass);
  elbowFitting2.position.set(-0.35, 0, sideZ + 0.14);
  airKnifeGroup.add(elbowFitting2);
  const inletCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.022, 6), matBrass);
  inletCollar.rotation.x = Math.PI / 2;
  inletCollar.position.set(0, 0, (W + 0.1) / 2 + 0.018);
  airKnifeGroup.add(inletCollar);

  const airTravelMax = -R_BELT_OUT - airKnifeLocalY - AIR_NOZZLE_TOP;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(AIR_PARTICLE_COUNT * 3);
  for (let i = 0; i < AIR_PARTICLE_COUNT; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 0.08;
    pPos[i * 3 + 1] = Math.random() * airTravelMax;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * W;
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({ color: 0x7dd3fc, size: 0.036, transparent: true, opacity: 0.78 });
  const airParticles = new THREE.Points(pGeo, pMat);
  airParticles.position.y = AIR_NOZZLE_TOP;
  airKnifeGroup.add(airParticles);
  tiltAssembly.add(airKnifeGroup);

  // 11. 侧面工业电控箱 (门缝、HMI 数显屏、急停蘑菇头、启停按钮)
  const ctrlGroup = new THREE.Group();
  ctrlGroup.position.set(0.55, -0.05, sideZ + 0.12);
  const ctrlBox = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.4, 0.18), matSteel);
  ctrlBox.castShadow = true;
  ctrlGroup.add(ctrlBox);

  const ctrlDoor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.36, 0.016), matDarkSteel);
  ctrlDoor.position.z = 0.092;
  ctrlGroup.add(ctrlDoor);

  const hmiScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), matHmi);
  hmiScreen.position.set(0, 0.1, 0.103);
  ctrlGroup.add(hmiScreen);

  const eStopCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.012, 20), matYellow);
  eStopCollar.rotation.x = Math.PI / 2;
  eStopCollar.position.set(-0.055, -0.04, 0.105);
  ctrlGroup.add(eStopCollar);
  const eStop = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.045, 20), matRed);
  eStop.rotation.x = Math.PI / 2;
  eStop.position.set(-0.055, -0.04, 0.125);
  ctrlGroup.add(eStop);

  const startBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.02, 16),
    new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.7 })
  );
  startBtn.rotation.x = Math.PI / 2;
  startBtn.position.set(0.065, -0.015, 0.108);
  ctrlGroup.add(startBtn);
  const stopBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 16), matRed);
  stopBtn.rotation.x = Math.PI / 2;
  stopBtn.position.set(0.065, -0.075, 0.108);
  ctrlGroup.add(stopBtn);

  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.055, 0.016), matChrome);
  latch.position.set(0.135, 0.0, 0.105);
  ctrlGroup.add(latch);
  tiltAssembly.add(ctrlGroup);

  // 12. 四组自适应伸缩支腿 (橡胶垫 + 丝杆地脚 + 横向连杆 + 同心铰接托板)
  const legAssemblies: LegPair[] = [];
  LEG_XS.forEach((lx, idx) => {
    const tieBar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, sideZ * 2 - 0.06), matDarkSteel);
    tieBar.name = `SupportLegTie_${idx + 1}`;
    tieBar.castShadow = true;
    conveyorRoot.add(tieBar);

    const legPair: LegPair = { localX: lx, tieBar, columns: [] };
    sides.forEach((side) => {
      const colGroup = new THREE.Group();
      colGroup.name = `SupportLeg_${idx + 1}_${side > 0 ? 'Front' : 'Back'}`;
      const colMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1, 0.11), matSteel);
      colMesh.castShadow = true;

      const rubberPad = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.145, 0.016, 18), matRubber);
      rubberPad.position.y = 0.008;
      const footMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, FOOT_H - 0.016, 18), matDarkSteel);
      footMesh.position.y = 0.016 + (FOOT_H - 0.016) / 2;

      const screwRod = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, SCREW_H + 0.02, 12), matChrome);
      screwRod.position.y = FOOT_H + SCREW_H / 2;
      const hexNut = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.024, 6), matBrass);
      hexNut.position.y = FOOT_H + 0.022;

      const saddleGroup = new THREE.Group();
      const saddlePlate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.13), matDarkSteel);
      saddlePlate.position.y = -0.015;
      saddleGroup.add(saddlePlate);

      const clevisPin = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.15, 12), matChrome);
      clevisPin.rotation.x = Math.PI / 2;
      clevisPin.position.y = -CLEVIS_DROP;
      saddleGroup.add(clevisPin);

      const clevisEar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.125), matDarkSteel);
      clevisEar.position.y = -CLEVIS_DROP + 0.012;
      saddleGroup.add(clevisEar);

      colGroup.add(colMesh);
      colGroup.add(rubberPad);
      colGroup.add(footMesh);
      colGroup.add(screwRod);
      colGroup.add(hexNut);
      colGroup.add(saddleGroup);
      conveyorRoot.add(colGroup);
      legPair.columns.push({ group: colGroup, mesh: colMesh, saddleGroup, side });
    });
    legAssemblies.push(legPair);
  });

  const dispose = (): void => {
    [beltTexTop, beltTexBot, beltTexArc, rollerTex, stainHaloTex, hazardTex, gaugeTex, hmiTex].forEach((t) =>
      t.dispose()
    );
    stainHaloMatBase.dispose();
    conveyorRoot.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  };

  return {
    conveyorRoot,
    tiltAssembly,
    sideZ,
    airKnifeLocalY,
    airTravelMax,
    beltTexTop,
    beltTexBot,
    beltTexArc,
    allRotatingParts: [...rotatingDrums, ...topRollers, ...botRollers],
    cleats,
    stainItems,
    debrisPool: {
      particles: debrisParticles,
      positions: debrisPos,
      velocities: debrisVel,
      life: debrisLife,
      cursor: 0,
    },
    visionGroup,
    airKnifeGroup,
    scanCone,
    scanConeMat,
    ledMat,
    towerGreenMat,
    towerAmberMat,
    towerRedMat,
    airParticles,
    legAssemblies,
    cleanedCount: 0,
    dispose,
  };
}
