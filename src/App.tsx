import { useCallback, useRef, useState } from 'react';
import { INITIAL_STATE } from './three/config';
import type { BeltDirection, CameraPresetKey, ConveyorMetrics } from './three/types';
import ConveyorViewport, { type ConveyorViewportHandle } from './components/ConveyorViewport';
import ControlPanel from './components/ControlPanel';
import StatusBar from './components/StatusBar';

export default function App() {
  const viewportRef = useRef<ConveyorViewportHandle | null>(null);

  const [isRunning, setIsRunning] = useState<boolean>(INITIAL_STATE.isRunning);
  const [direction, setDirection] = useState<BeltDirection>(INITIAL_STATE.direction);
  const [beltSpeed, setBeltSpeed] = useState<number>(INITIAL_STATE.beltSpeed);
  const [slopeDeg, setSlopeDeg] = useState<number>(INITIAL_STATE.slopeDeg);
  const [visionOn, setVisionOn] = useState<boolean>(INITIAL_STATE.visionOn);
  const [airKnifeOn, setAirKnifeOn] = useState<boolean>(INITIAL_STATE.airKnifeOn);
  const [metrics, setMetrics] = useState<ConveyorMetrics>({ active: 0, detected: 0, cleaned: 0 });
  const [exportTip, setExportTip] = useState<string>('');

  const handleMetricsChange = useCallback((next: ConveyorMetrics) => {
    setMetrics(next);
  }, []);

  return (
    <>
      <ConveyorViewport
        ref={viewportRef}
        isRunning={isRunning}
        direction={direction}
        beltSpeed={beltSpeed}
        slopeDeg={slopeDeg}
        visionOn={visionOn}
        airKnifeOn={airKnifeOn}
        onMetricsChange={handleMetricsChange}
      />

      <ControlPanel
        metrics={metrics}
        isRunning={isRunning}
        direction={direction}
        beltSpeed={beltSpeed}
        slopeDeg={slopeDeg}
        visionOn={visionOn}
        airKnifeOn={airKnifeOn}
        exportTip={exportTip}
        onTogglePlay={() => setIsRunning((prev) => !prev)}
        onToggleDirection={() => setDirection((prev) => (prev === 1 ? -1 : 1))}
        onSpeedChange={setBeltSpeed}
        onSlopeChange={setSlopeDeg}
        onToggleVision={() => setVisionOn((prev) => !prev)}
        onToggleAirKnife={() => setAirKnifeOn((prev) => !prev)}
        onResetStains={() => viewportRef.current?.resetStains()}
        onSelectCamera={(presetKey: CameraPresetKey) =>
          viewportRef.current?.setCameraPreset(presetKey)
        }
        onExportGlb={() => viewportRef.current?.exportGlb(setExportTip)}
      />

      <StatusBar isRunning={isRunning} beltSpeed={beltSpeed} />
    </>
  );
}
