import * as THREE from 'three';

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createBeltArcGeometry(
  innerR: number,
  outerR: number,
  width: number,
  segments = 32
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const halfW = width / 2;

  const pushQuad = (a: number, b: number, c: number, d: number, flip = false) => {
    if (!flip) indices.push(a, c, b, b, c, d);
    else indices.push(a, b, c, b, d, c);
  };

  const outerStart = positions.length / 3;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const theta = t * Math.PI;
    const sx = Math.sin(theta);
    const cy = Math.cos(theta);
    positions.push(sx * outerR, cy * outerR, -halfW);
    uvs.push(t, 0);
    positions.push(sx * outerR, cy * outerR, halfW);
    uvs.push(t, 1);
  }
  for (let i = 0; i < segments; i++) {
    const a = outerStart + i * 2;
    pushQuad(a, a + 2, a + 1, a + 3, false);
  }

  const innerStart = positions.length / 3;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const theta = t * Math.PI;
    const sx = Math.sin(theta);
    const cy = Math.cos(theta);
    positions.push(sx * innerR, cy * innerR, -halfW);
    uvs.push(t, 0);
    positions.push(sx * innerR, cy * innerR, halfW);
    uvs.push(t, 1);
  }
  for (let i = 0; i < segments; i++) {
    const a = innerStart + i * 2;
    pushQuad(a, a + 2, a + 1, a + 3, true);
  }

  ([1, -1] as const).forEach((zSign) => {
    const z = zSign * halfW;
    const rimStart = positions.length / 3;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const theta = t * Math.PI;
      const sx = Math.sin(theta);
      const cy = Math.cos(theta);
      positions.push(sx * innerR, cy * innerR, z);
      uvs.push(t, 0);
      positions.push(sx * outerR, cy * outerR, z);
      uvs.push(t, 0.2);
    }
    for (let i = 0; i < segments; i++) {
      const i0 = rimStart + i * 2;
      if (zSign > 0) indices.push(i0, i0 + 2, i0 + 1, i0 + 1, i0 + 2, i0 + 3);
      else indices.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createLumpGeometry(
  radiusX: number,
  height: number,
  radiusZ: number,
  seed: number,
  detail = 2
): THREE.BufferGeometry {
  const rand = mulberry32(seed);
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const pos = geo.attributes.position;
  const phases = [rand() * 6.28, rand() * 6.28, rand() * 6.28, rand() * 6.28];

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);

    const n =
      1 +
      0.24 * Math.sin(x * 3.1 + phases[0]) * Math.cos(z * 2.9 + phases[1]) +
      0.16 * Math.sin(y * 4.2 + z * 3.4 + phases[2]) +
      0.12 * Math.cos(x * 5.0 - z * 4.1 + phases[3]);

    let yy = y < 0 ? y * 0.08 : Math.pow(y, 0.85);
    x *= radiusX * n;
    z *= radiusZ * n;
    yy = (yy + 0.08) * height * (0.85 + 0.25 * n);
    pos.setXYZ(i, x, Math.max(0, yy), z);
  }

  geo.computeVertexNormals();
  return geo;
}
