import { OscilloscopeSettings, SignalChannel } from '@nexus/electronics-types';
import React, { useEffect, useRef, useState } from 'react';

interface OscilloscopeProps {
  channels: SignalChannel[];
  settings: OscilloscopeSettings;
  onSettingsChange?: (settings: OscilloscopeSettings) => void;
}

export const Oscilloscope: React.FC<OscilloscopeProps> = ({
  channels,
  settings,
  onSettingsChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isRunning, setIsRunning] = useState(true);
  const [triggerLevel, setTriggerLevel] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.fillStyle = '#0b132b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw grid
    drawGrid(ctx, canvas.width, canvas.height, settings);

    // Draw signals
    channels.forEach((channel, index) => {
      if (channel.enabled && channel.data.length > 0) {
        drawSignal(ctx, channel, index, settings, canvas.height);
      }
    });

    // Draw trigger line
    drawTriggerLine(ctx, triggerLevel, canvas.height, settings);
  }, [channels, settings, triggerLevel]);

  const drawGrid = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    settings: OscilloscopeSettings
  ) => {
    const { timebase, voltageScale } = settings;

    ctx.strokeStyle = '#1c2541';
    ctx.lineWidth = 1;

    // Vertical lines (time divisions)
    const timeDivisions = 10;
    for (let i = 0; i <= timeDivisions; i++) {
      const x = (i / timeDivisions) * width;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    // Horizontal lines (voltage divisions)
    const voltageDivisions = 8;
    for (let i = 0; i <= voltageDivisions; i++) {
      const y = (i / voltageDivisions) * height;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Draw center lines
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 2;

    // Center horizontal
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();

    // Center vertical
    ctx.beginPath();
    ctx.moveTo(width / 2, 0);
    ctx.lineTo(width / 2, height);
    ctx.stroke();

    // Draw scale labels
    ctx.fillStyle = '#ffffff';
    ctx.font = '10px Arial';
    ctx.textAlign = 'center';

    // Time scale labels
    for (let i = 0; i <= timeDivisions; i++) {
      const x = (i / timeDivisions) * width;
      const time = (i * timebase).toFixed(2);
      ctx.fillText(`${time}s`, x, height - 5);
    }

    // Voltage scale labels
    ctx.textAlign = 'right';
    for (let i = 0; i <= voltageDivisions; i++) {
      const y = (i / voltageDivisions) * height;
      const voltage = ((voltageDivisions / 2 - i) * voltageScale).toFixed(2);
      ctx.fillText(`${voltage}V`, width - 5, y + 3);
    }
  };

  const drawSignal = (
    ctx: CanvasRenderingContext2D,
    channel: SignalChannel,
    index: number,
    settings: OscilloscopeSettings,
    height: number
  ) => {
    const { timebase, voltageScale } = settings;
    const colors = ['#00f0ff', '#ff6b6b', '#4ecdc4', '#ffe66d', '#95e1d3', '#f38181'];
    const color = colors[index % colors.length] || '#00f0ff';

    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();

    const data = channel.data;
    const width = ctx.canvas.width;

    for (let i = 0; i < data.length; i++) {
      const point = data[i];
      if (!point) continue;

      const x = (point.time / timebase) * width;
      const y = height / 2 - (point.value / voltageScale) * (height / 2);

      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }

    ctx.stroke();

    // Draw channel label
    ctx.fillStyle = color;
    ctx.font = '12px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(channel.name, 10, 20 + index * 15);
  };

  const drawTriggerLine = (
    ctx: CanvasRenderingContext2D,
    level: number,
    height: number,
    settings: OscilloscopeSettings
  ) => {
    const { voltageScale } = settings;
    const y = height / 2 - (level / voltageScale) * (height / 2);

    ctx.strokeStyle = '#ffff00';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(ctx.canvas.width, y);
    ctx.stroke();
    ctx.setLineDash([]);
  };

  const handleToggle = () => {
    setIsRunning(!isRunning);
  };

  const handleTriggerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTriggerLevel(parseFloat(e.target.value));
  };

  const handleTimeScaleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    if (onSettingsChange) {
      onSettingsChange({
        ...settings,
        timebase: parseFloat(e.target.value),
      });
    }
  };

  const handleVoltageScaleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    if (onSettingsChange) {
      onSettingsChange({
        ...settings,
        voltageScale: parseFloat(e.target.value),
      });
    }
  };

  return (
    <div className="oscilloscope" style={{ border: '1px solid #00f0ff', backgroundColor: '#0b132b' }}>
      <canvas
        ref={canvasRef}
        width={800}
        height={400}
        style={{ display: 'block' }}
      />
      <div style={{ padding: '10px', display: 'flex', gap: '10px', alignItems: 'center' }}>
        <button
          onClick={handleToggle}
          style={{
            padding: '5px 15px',
            backgroundColor: isRunning ? '#ff6b6b' : '#4ecdc4',
            color: '#ffffff',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          {isRunning ? 'Stop' : 'Start'}
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <label style={{ color: '#ffffff', fontSize: '12px' }}>Time Scale:</label>
          <select
            value={settings.timebase}
            onChange={handleTimeScaleChange}
            style={{
              padding: '5px',
              backgroundColor: '#1c2541',
              color: '#ffffff',
              border: '1px solid #00f0ff',
            }}
          >
            <option value="0.001">1ms</option>
            <option value="0.01">10ms</option>
            <option value="0.1">100ms</option>
            <option value="1">1s</option>
            <option value="10">10s</option>
          </select>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <label style={{ color: '#ffffff', fontSize: '12px' }}>Voltage Scale:</label>
          <select
            value={settings.voltageScale}
            onChange={handleVoltageScaleChange}
            style={{
              padding: '5px',
              backgroundColor: '#1c2541',
              color: '#ffffff',
              border: '1px solid #00f0ff',
            }}
          >
            <option value="0.1">0.1V/div</option>
            <option value="0.5">0.5V/div</option>
            <option value="1">1V/div</option>
            <option value="5">5V/div</option>
            <option value="10">10V/div</option>
          </select>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <label style={{ color: '#ffffff', fontSize: '12px' }}>Trigger Level:</label>
          <input
            type="range"
            min="-10"
            max="10"
            step="0.1"
            value={triggerLevel}
            onChange={handleTriggerChange}
            style={{ width: '100px' }}
          />
          <span style={{ color: '#ffffff', fontSize: '12px' }}>{triggerLevel.toFixed(1)}V</span>
        </div>
      </div>
    </div>
  );
};
