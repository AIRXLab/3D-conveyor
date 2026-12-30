import * as THREE from 'three';
import { CONVEYOR_CONFIG } from './config';

export function createWhiteBeltTexture(
  maxAniso: number,
  repeatX: number = CONVEYOR_CONFIG.BELT_REPEAT_X,
  repeatY = 2
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // 洁净柔和的工业白底 (避免过曝，保留表面细节层次)
    ctx.fillStyle = '#dde3ea';
    ctx.fillRect(0, 0, 256, 256);

    // 细微编织纹理
    ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
    for (let y = 0; y < 256; y += 8) {
      for (let x = y % 16 === 0 ? 0 : 4; x < 256; x += 8) {
        ctx.fillRect(x, y, 4, 2);
      }
    }

    // 横向浅灰接缝/防滑筋纹
    ctx.strokeStyle = '#bec8d4';
    ctx.lineWidth = 4;
    for (let x = 0; x < 256; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    ctx.strokeStyle = '#eef2f6';
    ctx.lineWidth = 2;
    for (let x = 4; x < 256; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }

    // 纵向导纹
    ctx.fillStyle = '#cfd7e2';
    for (let y = 0; y < 256; y += 32) {
      ctx.fillRect(0, y, 256, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

export function createRollerTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#9aa3ad';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#6f7780';
    for (let x = 0; x < 128; x += 32) {
      ctx.fillRect(x, 0, 10, 128);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createStainHaloTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    const g = ctx.createRadialGradient(64, 64, 14, 64, 64, 60);
    g.addColorStop(0, 'rgba(62, 42, 26, 0.78)');
    g.addColorStop(0.55, 'rgba(82, 58, 36, 0.42)');
    g.addColorStop(0.82, 'rgba(110, 82, 50, 0.16)');
    g.addColorStop(1, 'rgba(110, 82, 50, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + (i % 3) * 0.25;
      const dist = 26 + ((i * 19) % 24);
      const rad = 5 + ((i * 7) % 10);
      ctx.fillStyle = 'rgba(74, 52, 32, 0.28)';
      ctx.beginPath();
      ctx.arc(64 + Math.cos(a) * dist, 64 + Math.sin(a) * dist, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHazardTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#d4a72c';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#1f2328';
    for (let x = -128; x < 384; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 22, 0);
      ctx.lineTo(x - 42, 128);
      ctx.lineTo(x - 64, 128);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#8a6d14';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 248, 120);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createGaugeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#334155';
    ctx.stroke();

    ctx.lineWidth = 8;
    ctx.strokeStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(64, 64, 44, Math.PI * 0.85, Math.PI * 1.75);
    ctx.stroke();
    ctx.strokeStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(64, 64, 44, Math.PI * 1.75, Math.PI * 2.15);
    ctx.stroke();

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * 0.85 + (i / 8) * Math.PI * 1.3;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(a) * 34, 64 + Math.sin(a) * 34);
      ctx.lineTo(64 + Math.cos(a) * 48, 64 + Math.sin(a) * 48);
      ctx.stroke();
    }

    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(64, 64);
    ctx.lineTo(94, 40);
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(64, 64, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHmiTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 160, 80);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 156, 76);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('LINE ACTIVE', 18, 28);
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 26px monospace';
    ctx.fillText('1.20 m/s', 18, 60);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
