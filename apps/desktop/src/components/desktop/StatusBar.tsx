'use client';

import React from 'react';
import { useNexusStore } from '../../store/nexusStore';
import {
  Cpu,
  HardDrive,
  Activity,
  Clock,
  Zap,
  Wifi as WifiIcon,
  Terminal,
  Play,
  Square,
} from 'lucide-react';

const CpuIcon = Cpu as React.ElementType;
const HardDriveIcon = HardDrive as React.ElementType;
const ActivityIcon = Activity as React.ElementType;
const ClockIcon = Clock as React.ElementType;
const ZapIcon = Zap as React.ElementType;
const Wifi = WifiIcon as React.ElementType;
const TerminalIcon = Terminal as React.ElementType;
const PlayIcon = Play as React.ElementType;
const SquareIcon = Square as React.ElementType;

export function StatusBar() {
  const { simulationState, systemSnapshot, firmwareBuild } = useNexusStore();

  return (
    <div className="flex items-center justify-between px-4 py-1.5 bg-[#0a1018] border-t border-[#1e2d42] text-xs">
      {/* Left Section - Runtime Status */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-slate-400">
          <ActivityIcon size={12} className={simulationState.isRunning ? 'text-green-400' : 'text-slate-500'} />
          <span className={simulationState.isRunning ? 'text-green-400' : 'text-slate-500'}>
            {simulationState.isRunning ? 'Simulation Running' : 'Simulation Standby'}
          </span>
        </div>

        <div className="flex items-center gap-2 text-slate-400">
          <ClockIcon size={12} />
          <span>Tick: {simulationState.tick}</span>
        </div>

        <div className="flex items-center gap-2 text-slate-400">
          <ZapIcon size={12} />
          <span>Temp: {simulationState.temperature.toFixed(1)}°C</span>
        </div>

        <div className="flex items-center gap-2 text-slate-400">
          <CpuIcon size={12} />
          <span>Load: {simulationState.coreLoad.toFixed(0)}%</span>
        </div>
      </div>

      {/* Center Section - Build Status */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-slate-400">
          <TerminalIcon size={12} />
          <span>
            Build: {firmwareBuild.status === 'building' ? 'Compiling...' : firmwareBuild.status === 'success' ? 'Success' : firmwareBuild.status === 'failed' ? 'Failed' : 'Idle'}
          </span>
          {firmwareBuild.status === 'building' && (
            <div className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse" />
          )}
          {firmwareBuild.status === 'success' && (
            <div className="w-2 h-2 bg-green-400 rounded-full" />
          )}
          {firmwareBuild.status === 'failed' && (
            <div className="w-2 h-2 bg-red-400 rounded-full" />
          )}
        </div>

        <div className="flex items-center gap-2 text-slate-400">
          <HardDriveIcon size={12} />
          <span>Nodes: {simulationState.activeNodes}</span>
        </div>
      </div>

      {/* Right Section - System Info */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-slate-400">
          <Wifi size={12} className={systemSnapshot.bridge.connected ? 'text-green-400' : 'text-slate-500'} />
          <span className={systemSnapshot.bridge.connected ? 'text-green-400' : 'text-slate-500'}>
            {systemSnapshot.bridge.connected ? 'Bridge Connected' : 'Bridge Disconnected'}
          </span>
        </div>

        <div className="flex items-center gap-2 text-slate-400">
          <span>{systemSnapshot.runtime}</span>
        </div>

        <div className="flex items-center gap-2 text-slate-400">
          <span>v{systemSnapshot.version}</span>
        </div>

        <div className="w-px h-4 bg-[#1e2d42]" />

        <button
          className="flex items-center gap-1 text-slate-400 hover:text-slate-200 transition-colors"
          title={simulationState.isRunning ? 'Stop Simulation' : 'Start Simulation'}
        >
          {simulationState.isRunning ? <SquareIcon size={12} /> : <PlayIcon size={12} />}
        </button>
      </div>
    </div>
  );
}
