import type { CameraPresetKey, ConveyorAppState } from './types';

const L = 7.6;
const R_DRUM = 0.22;
const BELT_T = 0.022;
const R_BELT_OUT = R_DRUM + BELT_T;
const BELT_ARC_LEN = Math.PI * R_BELT_OUT;
const BELT_TOTAL_LEN = 2 * L + 2 * BELT_ARC_LEN;
const BELT_REPEAT_X = 14;

export const CONVEYOR_CONFIG = {
  L,                                        // 两端滚筒中心距
  W: 1.15,                                  // 皮带宽度
  R_DRUM,                                   // 主/从动滚筒半径
  R_TOP: 0.055,                             // 上层承载托辊半径
  R_BOT: 0.05,                              // 下层回程托辊半径
  BELT_T,                                   // 皮带厚度
  BASE_H: 1.35,                             // 中心枢纽默认离地高度
  BEAM_H: 0.22,                             // C型槽钢高度
  BEAM_W: 0.06,                             // C型槽钢宽度
  R_BELT_OUT,                               // 皮带外表面半径
  BELT_ARC_LEN,                             // 单端半圆弧长
  BELT_TOTAL_LEN,                           // 闭环皮带外表面总长
  BELT_REPEAT_X,                            // 直线段纹理重复次数
  BELT_UV_PER_METER: BELT_REPEAT_X / L,     // 每米 UV 偏移量
  NUM_CLEATS: 16,                           // 浅灰 TPU 防滑横条数量
  NUM_STAINS: 8,                            // 固体黏附污渍数量
  STAIN_SLOTS: [0.5, 2.5, 4.5, 6.5, 8.5, 10.5, 12.5, 14.5] as const,
  DEBRIS_COUNT: 90,                         // 被吹落污渍碎屑粒子数
  AIR_PARTICLE_COUNT: 150,                  // 气刀高速气流粒子数
  AIR_NOZZLE_TOP: 0.045,
  LEG_XS: [-2.9, -0.95, 1.0, 2.95] as const,
  MIN_FLOOR_CLEARANCE: 0.12,
  FOOT_H: 0.04,
  SCREW_H: 0.065,
  CLEVIS_DROP: 0.045,
} as const;

export const CAMERA_BUTTONS: readonly { key: CameraPresetKey; label: string }[] = [
  { key: 'iso', label: '第三视角' },
  { key: 'side', label: '标准侧视图' },
  { key: 'roller', label: '托辊接触特写' },
  { key: 'vision', label: '视觉龙门特写' },
  { key: 'air', label: '下部气刀特写' },
  { key: 'stain', label: '污渍贴合特写' },
];

export const INITIAL_STATE: ConveyorAppState = {
  isRunning: true,
  direction: 1, // 1: 左 -> 右, -1: 右 -> 左
  beltSpeed: 1.2,
  slopeDeg: -10,
  visionOn: true,
  airKnifeOn: true,
};
