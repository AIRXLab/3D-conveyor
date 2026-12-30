import { useState } from 'react';
import { CAMERA_BUTTONS } from '../three/config';
import type { BeltDirection, CameraPresetKey, ConveyorMetrics } from '../three/types';

export interface ControlPanelProps {
  metrics: ConveyorMetrics;
  isRunning: boolean;
  direction: BeltDirection;
  beltSpeed: number;
  slopeDeg: number;
  visionOn: boolean;
  airKnifeOn: boolean;
  exportTip: string;
  onTogglePlay: () => void;
  onToggleDirection: () => void;
  onSpeedChange: (speed: number) => void;
  onSlopeChange: (slopeDeg: number) => void;
  onToggleVision: () => void;
  onToggleAirKnife: () => void;
  onResetStains: () => void;
  onSelectCamera: (presetKey: CameraPresetKey) => void;
  onExportGlb: () => void;
}

export default function ControlPanel({
  metrics,
  isRunning,
  direction,
  beltSpeed,
  slopeDeg,
  visionOn,
  airKnifeOn,
  exportTip,
  onTogglePlay,
  onToggleDirection,
  onSpeedChange,
  onSlopeChange,
  onToggleVision,
  onToggleAirKnife,
  onResetStains,
  onSelectCamera,
  onExportGlb,
}: ControlPanelProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside id="ui-panel" className={collapsed ? 'collapsed' : ''}>
      <h2>
        <span>工业传送带控制台</span>
        <span className="header-actions">
          <span className="badge">污渍清洗</span>
          <button
            id="btn-toggle-ui"
            type="button"
            title="收起/展开面板"
            onClick={() => setCollapsed((prev) => !prev)}
          >
            {collapsed ? '展开' : '收起'}
          </button>
        </span>
      </h2>

      <div className="section">
        <div className="metrics">
          <div>
            <div className="m-label">皮带污渍</div>
            <div className="m-val warn">{metrics.active}</div>
          </div>
          <div>
            <div className="m-label">视觉检出</div>
            <div className="m-val">{metrics.detected}</div>
          </div>
          <div>
            <div className="m-label">气刀已清除</div>
            <div className="m-val ok">{metrics.cleaned}</div>
          </div>
        </div>
      </div>

      <div className="section">
        <div className="section-title">运行控制</div>
        <div className="btn-group-2">
          <button
            type="button"
            className={isRunning ? 'active' : ''}
            onClick={onTogglePlay}
          >
            {isRunning ? '运行中 (暂停)' : '已暂停 (启动)'}
          </button>
          <button type="button" onClick={onToggleDirection}>
            {direction > 0 ? '方向: 左 → 右' : '方向: 右 → 左'}
          </button>
        </div>
        <div className="row">
          <span className="label">皮带线速度</span>
          <span className="val">{beltSpeed.toFixed(2)} m/s</span>
        </div>
        <input
          type="range"
          min="0"
          max="3"
          step="0.1"
          value={beltSpeed}
          onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
        />
      </div>

      <div className="section">
        <div className="section-title">落差坡度调节 (支腿自动贴地)</div>
        <div className="btn-group">
          <button
            type="button"
            className={slopeDeg < -1 ? 'active' : ''}
            onClick={() => onSlopeChange(-10)}
          >
            左高右低
          </button>
          <button
            type="button"
            className={Math.abs(slopeDeg) <= 1 ? 'active' : ''}
            onClick={() => onSlopeChange(0)}
          >
            水平
          </button>
          <button
            type="button"
            className={slopeDeg > 1 ? 'active' : ''}
            onClick={() => onSlopeChange(10)}
          >
            左低右高
          </button>
        </div>
        <div className="row">
          <span className="label">倾角</span>
          <span className="val">{slopeDeg.toFixed(1)}°</span>
        </div>
        <input
          type="range"
          min="-18"
          max="18"
          step="0.5"
          value={slopeDeg}
          onChange={(e) => onSlopeChange(parseFloat(e.target.value))}
        />
      </div>

      <div className="section">
        <div className="section-title">设备开关</div>
        <div className="btn-group-2">
          <button
            type="button"
            className={visionOn ? 'active' : ''}
            onClick={onToggleVision}
          >
            视觉检测: {visionOn ? '开' : '关'}
          </button>
          <button
            type="button"
            className={airKnifeOn ? 'active' : ''}
            onClick={onToggleAirKnife}
          >
            气刀清洗: {airKnifeOn ? '开' : '关'}
          </button>
        </div>
        <button type="button" className="full" onClick={onResetStains}>
          重新生成固体污渍
        </button>
      </div>

      <div className="section">
        <div className="section-title">视角切换</div>
        <div className="btn-group-2">
          {CAMERA_BUTTONS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => onSelectCamera(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="section section-last">
        <button type="button" className="primary" onClick={onExportGlb}>
          导出 .glb 3D 模型 (适配 Blender)
        </button>
        <div id="export-tip">{exportTip}</div>
      </div>
    </aside>
  );
}
