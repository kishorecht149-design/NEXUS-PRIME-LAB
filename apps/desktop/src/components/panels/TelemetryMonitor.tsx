'use client';

import React, { useEffect, useState } from 'react';
import { Activity, Zap, Thermometer, Cpu, HardDrive } from 'lucide-react';
import { useNexusStore } from '../../store/nexusStore';

const ActivityIcon = Activity as React.ElementType;
const ZapIcon = Zap as React.ElementType;
const ThermometerIcon = Thermometer as React.ElementType;
const CpuIcon = Cpu as React.ElementType;
const HardDriveIcon = HardDrive as React.ElementType;

interface TelemetryChannel {
  id: string;
  name: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  color: string;
}

export function TelemetryMonitor() {
  const { simulationState, telemetryLogs } = useNexusStore();
  const [channels, setChannels] = useState<TelemetryChannel[]>([
    { id: 'voltage', name: 'Voltage', value: 7.42, unit: 'V', min: 0, max: 12, color: '#22c55e' },
    { id: 'current', name: 'Current', value: 1.23, unit: 'A', min: 0, max: 5, color: '#3b82f6' },
    { id: 'temperature', name: 'Temperature', value: 36.5, unit: '°C', min: 0, max: 100, color: '#f97316' },
    { id: 'rpm', name: 'Motor RPM', value: 1200, unit: 'RPM', min: 0, max: 3000, color: '#a855f7' },
  ]);

  useEffect(() => {
    if (!simulationState.isRunning) return;

    const interval = setInterval(() => {
      setChannels((prev) =>
        prev.map((ch) => ({
          ...ch,
          value: ch.value + (Math.random() - 0.5) * (ch.max - ch.min) * 0.1,
        }))
      );
    }, 500);

    return () => clearInterval(interval);
  }, [simulationState.isRunning]);

  return (
    <div className="flex flex-col h-full bg-[#0a1018] border border-[#1e2d42]">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#1e2d42] bg-[#0d1420]">
        <div className="flex items-center gap-2">
          <ActivityIcon size={14} className="text-cyan-400" />
          <span className="text-xs font-medium text-slate-300">Telemetry Monitor</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
          <span className="text-xs text-slate-500">Live</span>
        </div>
      </div>

      {/* Channels */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {channels.map((channel) => (
          <div key={channel.id} className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">{channel.name}</span>
              <span className="text-xs font-mono text-slate-300">
                {channel.value.toFixed(2)} {channel.unit}
              </span>
            </div>
            <div className="h-2 bg-[#0f1824] rounded-full overflow-hidden">
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${((channel.value - channel.min) / (channel.max - channel.min)) * 100}%`,
                  backgroundColor: channel.color,
                }}
              />
            </div>
          </div>
        ))}

        {/* System Metrics */}
        <div className="pt-3 border-t border-[#1e2d42]/50 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ThermometerIcon size={12} className="text-slate-500" />
              <span className="text-xs text-slate-400">Core Temp</span>
            </div>
            <span className="text-xs font-mono text-slate-300">{simulationState.temperature.toFixed(1)}°C</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CpuIcon size={12} className="text-slate-500" />
              <span className="text-xs text-slate-400">CPU Load</span>
            </div>
            <span className="text-xs font-mono text-slate-300">{simulationState.coreLoad.toFixed(0)}%</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <HardDriveIcon size={12} className="text-slate-500" />
              <span className="text-xs text-slate-400">Active Nodes</span>
            </div>
            <span className="text-xs font-mono text-slate-300">{simulationState.activeNodes}</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ZapIcon size={12} className="text-slate-500" />
              <span className="text-xs text-slate-400">Simulation Tick</span>
            </div>
            <span className="text-xs font-mono text-slate-300">{simulationState.tick}</span>
          </div>
        </div>
      </div>

      {/* Recent Events */}
      <div className="border-t border-[#1e2d42] p-3">
        <div className="text-xs text-slate-500 mb-2">Recent Events</div>
        <div className="space-y-1 max-h-24 overflow-y-auto">
          {telemetryLogs.slice(0, 3).map((log) => (
            <div key={log.timestamp} className="text-xs text-slate-400 truncate">
              [{new Date(log.timestamp).toLocaleTimeString()}] {log.message}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
