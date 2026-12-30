export interface StatusBarProps {
  isRunning: boolean;
  beltSpeed: number;
}

export default function StatusBar({ isRunning, beltSpeed }: StatusBarProps) {
  const statusLabel = !isRunning
    ? '已暂停'
    : beltSpeed > 0
      ? '正常运行中'
      : '怠速待机 (0 m/s)';

  return (
    <div className="status-bar">
      左键旋转 · 右键平移 · 滚轮缩放 | 状态: <span>{statusLabel}</span>
    </div>
  );
}
