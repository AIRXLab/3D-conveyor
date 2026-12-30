import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CONVEYOR_CONFIG } from '../three/config';
import { buildConveyorSystem } from '../three/buildConveyor';
import {
  applyStainVisual,
  computeConveyorMetrics,
  resetConveyorStains,
  stepConveyorKinematics,
  updateConveyorSlope,
} from '../three/kinematics';
import { exportConveyorToGlb } from '../three/exportGlb';
import type {
  BeltDirection,
  CameraPresetKey,
  ConveyorMetrics,
  ConveyorSimState,
  ConveyorSystem,
} from '../three/types';

export interface ConveyorViewportHandle {
  setCameraPreset: (presetKey: CameraPresetKey) => void;
  resetStains: () => void;
  exportGlb: (onStatus?: (message: string) => void) => void;
}

export interface ConveyorViewportProps {
  isRunning: boolean;
  direction: BeltDirection;
  beltSpeed: number;
  slopeDeg: number;
  visionOn: boolean;
  airKnifeOn: boolean;
  onMetricsChange: (metrics: ConveyorMetrics) => void;
}

interface SceneContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  controls: OrbitControls;
  conveyor: ConveyorSystem;
}

const ConveyorViewport = forwardRef<ConveyorViewportHandle, ConveyorViewportProps>(
  function ConveyorViewport(
    { isRunning, direction, beltSpeed, slopeDeg, visionOn, airKnifeOn, onMetricsChange },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const sceneCtxRef = useRef<SceneContext | null>(null);
    const initialSlopeRef = useRef<number>(slopeDeg);
    const onMetricsChangeRef = useRef(onMetricsChange);
    const lastMetricsRef = useRef<ConveyorMetrics>({ active: -1, detected: -1, cleaned: -1 });
    const simStateRef = useRef<ConveyorSimState>({
      isRunning,
      direction,
      beltSpeed,
      visionOn,
      airKnifeOn,
    });

    useEffect(() => {
      onMetricsChangeRef.current = onMetricsChange;
    }, [onMetricsChange]);

    const emitMetricsIfChanged = (next: ConveyorMetrics) => {
      const prev = lastMetricsRef.current;
      if (
        prev.active !== next.active ||
        prev.detected !== next.detected ||
        prev.cleaned !== next.cleaned
      ) {
        lastMetricsRef.current = next;
        onMetricsChangeRef.current(next);
      }
    };

    // 同步最新运行参数给动画循环
    useEffect(() => {
      simStateRef.current = {
        isRunning,
        direction,
        beltSpeed,
        visionOn,
        airKnifeOn,
      };
    }, [isRunning, direction, beltSpeed, visionOn, airKnifeOn]);

    // 同步坡度与自适应支腿
    useEffect(() => {
      const ctx = sceneCtxRef.current;
      if (ctx) {
        updateConveyorSlope(ctx.conveyor, slopeDeg);
      }
    }, [slopeDeg]);

    // 同步视觉检测开关
    useEffect(() => {
      const ctx = sceneCtxRef.current;
      if (!ctx) return;
      ctx.conveyor.scanCone.visible = visionOn;
      ctx.conveyor.ledMat.emissiveIntensity = visionOn ? 1.5 : 0;
      ctx.conveyor.stainItems.forEach((st) => {
        if (!visionOn) st.detected = false;
        applyStainVisual(st, visionOn);
      });
      emitMetricsIfChanged(computeConveyorMetrics(ctx.conveyor, visionOn));
    }, [visionOn]);

    // 同步气刀清洗开关
    useEffect(() => {
      const ctx = sceneCtxRef.current;
      if (ctx) {
        ctx.conveyor.airParticles.visible = airKnifeOn;
      }
    }, [airKnifeOn]);

    useImperativeHandle(ref, () => ({
      setCameraPreset(presetKey: CameraPresetKey) {
        const ctx = sceneCtxRef.current;
        if (!ctx) return;
        const { camera, controls, conveyor } = ctx;
        const { R_DRUM, R_TOP, R_BELT_OUT } = CONVEYOR_CONFIG;
        const tmpVec = new THREE.Vector3();

        const setCam = (
          pos: [number, number, number],
          target: [number, number, number]
        ) => {
          camera.position.set(...pos);
          controls.target.set(...target);
          controls.update();
        };

        const focusLocal = (
          lx: number,
          ly: number,
          lz: number,
          offX: number,
          offY: number,
          offZ: number
        ) => {
          tmpVec.set(lx, ly, lz);
          conveyor.tiltAssembly.updateMatrixWorld(true);
          conveyor.tiltAssembly.localToWorld(tmpVec);
          setCam(
            [tmpVec.x + offX, tmpVec.y + offY, tmpVec.z + offZ],
            [tmpVec.x, tmpVec.y, tmpVec.z]
          );
        };

        switch (presetKey) {
          case 'iso':
            setCam([-6.2, 3.8, 6.2], [0.2, 1.0, 0]);
            break;
          case 'side':
            setCam(
              [0, conveyor.tiltAssembly.position.y + 0.1, 8.8],
              [0, conveyor.tiltAssembly.position.y, 0]
            );
            break;
          case 'roller':
            focusLocal(0.5, R_DRUM - R_TOP, 0.2, 0.5, 0.22, 1.7);
            break;
          case 'vision':
            focusLocal(-0.6, 0.82, 0, -1.25, 0.42, 2.35);
            break;
          case 'air':
            focusLocal(-2.0, -0.35, 0, -1.15, -0.18, 1.75);
            break;
          case 'stain': {
            const targetStain =
              conveyor.stainItems.find((st) => st.zone === 'top' && st.cleanProgress < 0.8) ??
              conveyor.stainItems[0];
            if (targetStain) {
              focusLocal(targetStain.localX, R_BELT_OUT + 0.02, targetStain.z, -0.45, 0.42, 0.92);
            }
            break;
          }
        }
      },
      resetStains() {
        const ctx = sceneCtxRef.current;
        if (!ctx) return;
        const next = resetConveyorStains(ctx.conveyor, simStateRef.current.visionOn);
        emitMetricsIfChanged(next);
      },
      exportGlb(onStatus?: (message: string) => void) {
        const ctx = sceneCtxRef.current;
        if (!ctx) return;
        exportConveyorToGlb(
          ctx.conveyor.conveyorRoot,
          'white_conveyor_stain_cleaning.glb',
          onStatus
        );
      },
    }));

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return undefined;

      // === 场景与渲染器 ===
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x1b2028);
      scene.fog = new THREE.Fog(0x1b2028, 18, 45);

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;
      const camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 100);
      camera.position.set(-5.8, 3.6, 5.4);

      const renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      container.appendChild(renderer.domElement);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.target.set(0, 1.0, 0);

      // === 灯光 ===
      const hemiLight = new THREE.HemisphereLight(0xdbe8ff, 0x2c313a, 0.85);
      scene.add(hemiLight);

      const dirLight = new THREE.DirectionalLight(0xffffff, 1.6);
      dirLight.position.set(6, 12, 8);
      dirLight.castShadow = true;
      dirLight.shadow.mapSize.set(2048, 2048);
      dirLight.shadow.camera.near = 1;
      dirLight.shadow.camera.far = 30;
      const d = 7;
      dirLight.shadow.camera.left = -d;
      dirLight.shadow.camera.right = d;
      dirLight.shadow.camera.top = d;
      dirLight.shadow.camera.bottom = -d;
      scene.add(dirLight);

      const fillLight = new THREE.DirectionalLight(0x88b4ff, 0.52);
      fillLight.position.set(-6, 4, -6);
      scene.add(fillLight);

      const bottomFillLight = new THREE.DirectionalLight(0xdbeafe, 0.45);
      bottomFillLight.position.set(-2, -3, 4);
      scene.add(bottomFillLight);

      // === 地面与网格 ===
      const floorGeo = new THREE.PlaneGeometry(40, 40);
      const floorMat = new THREE.MeshStandardMaterial({ color: 0x232830, roughness: 0.85, metalness: 0.1 });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);

      const grid = new THREE.GridHelper(30, 30, 0x3b4452, 0x2a313c);
      grid.position.y = 0.002;
      scene.add(grid);

      // === 传送带 3D 模型 ===
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const conveyor = buildConveyorSystem(maxAniso);
      scene.add(conveyor.conveyorRoot);

      updateConveyorSlope(conveyor, initialSlopeRef.current);
      conveyor.scanCone.visible = simStateRef.current.visionOn;
      conveyor.ledMat.emissiveIntensity = simStateRef.current.visionOn ? 1.5 : 0;
      conveyor.airParticles.visible = simStateRef.current.airKnifeOn;
      emitMetricsIfChanged(computeConveyorMetrics(conveyor, simStateRef.current.visionOn));

      sceneCtxRef.current = { scene, camera, renderer, controls, conveyor };

      // === 动画循环 ===
      const clock = new THREE.Clock();
      let frameId = 0;

      const animate = () => {
        frameId = requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.05);
        const nextMetrics = stepConveyorKinematics(conveyor, simStateRef.current, dt);
        if (nextMetrics) {
          emitMetricsIfChanged(nextMetrics);
        }
        controls.update();
        renderer.render(scene, camera);
      };
      animate();

      const handleResize = () => {
        const nextW = container.clientWidth || window.innerWidth;
        const nextH = container.clientHeight || window.innerHeight;
        camera.aspect = nextW / nextH;
        camera.updateProjectionMatrix();
        renderer.setSize(nextW, nextH);
      };
      window.addEventListener('resize', handleResize);

      return () => {
        cancelAnimationFrame(frameId);
        window.removeEventListener('resize', handleResize);
        controls.dispose();
        conveyor.dispose();
        floorGeo.dispose();
        floorMat.dispose();
        grid.geometry.dispose();
        if (Array.isArray(grid.material)) {
          grid.material.forEach((m) => m.dispose());
        } else {
          grid.material.dispose();
        }
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
        sceneCtxRef.current = null;
      };
    }, []);

    return <div id="canvas-container" ref={containerRef} />;
  }
);

export default ConveyorViewport;
