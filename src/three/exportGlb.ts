import type * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

export function exportConveyorToGlb(
  rootObject: THREE.Object3D | null,
  filename = 'white_conveyor_stain_cleaning.glb',
  onStatus?: (message: string) => void
): void {
  if (!rootObject) return;
  const exporter = new GLTFExporter();
  onStatus?.('正在导出...');
  exporter.parse(
    rootObject,
    (result) => {
      if (!(result instanceof ArrayBuffer)) return;
      const blob = new Blob([result], { type: 'model/gltf-binary' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      onStatus?.(`已触发下载 ${filename}`);
    },
    (err) => {
      console.error('导出 .glb 失败:', err);
      onStatus?.('导出失败，请查看控制台日志');
    },
    { binary: true }
  );
}
