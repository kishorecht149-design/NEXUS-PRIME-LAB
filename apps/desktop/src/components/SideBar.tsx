'use client';

import {
  Bot,
  Boxes,
  CircuitBoard,
  Code2,
  Cpu,
  FolderKanban,
  LayoutGrid,
  RadioTower,
  Settings,
  Sparkles,
  Waypoints,
  Wrench,
} from 'lucide-react';
import React from 'react';
import { NexusMark } from './NexusBrand';
import { useNexusStore } from '../store/nexusStore';

const railItems = [
  { id: 'dashboard', label: 'Home', icon: LayoutGrid as unknown as React.ElementType },
  { id: 'projects', label: 'Projects', icon: FolderKanban as unknown as React.ElementType },
  { id: 'explorer', label: 'Explorer', icon: Boxes as unknown as React.ElementType },
  { id: 'components', label: 'Components', icon: CircuitBoard as unknown as React.ElementType },
  { id: 'firmware', label: 'Firmware', icon: Code2 as unknown as React.ElementType },
  { id: 'simulation', label: 'Simulation', icon: Cpu as unknown as React.ElementType },
  { id: 'telemetry', label: 'Telemetry', icon: RadioTower as unknown as React.ElementType },
  { id: 'robotics', label: 'Robotics', icon: Bot as unknown as React.ElementType },
  { id: 'iot', label: 'IoT Hub', icon: Waypoints as unknown as React.ElementType },
  { id: 'copilot', label: 'AI Copilot', icon: Sparkles as unknown as React.ElementType },
  { id: 'plugins', label: 'Plugins', icon: Wrench as unknown as React.ElementType },
  { id: 'settings', label: 'Settings', icon: Settings as unknown as React.ElementType },
];

export const SideBar: React.FC = () => {
  const activeWorkspace = useNexusStore((state) => state.activeWorkspace);

  return (
    <aside className="flex h-full w-[92px] flex-col justify-between border-r border-cyan-950/30 bg-[#060912]/95 px-3 py-4">
      <div>
        <div className="mb-5 flex justify-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-500/25 bg-cyan-500/10 shadow-glow-cyan">
            <NexusMark className="h-8 w-8" />
          </div>
        </div>

        <div className="space-y-2">
          {railItems.map((item, index) => {
            const Icon = item.icon;
            const active = index === 0;
            return (
              <button
                key={item.id}
                className={`flex w-full flex-col items-center gap-1 rounded-2xl border px-2 py-3 text-center transition ${
                  active
                    ? 'border-violet-500/30 bg-violet-500/15 text-violet-200 shadow-[0_0_18px_rgba(124,58,237,0.18)]'
                    : 'border-transparent text-slate-400 hover:border-slate-800 hover:bg-slate-900/60 hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="text-[10px] leading-4">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-black/30 p-3 text-center">
        <div className="text-[10px] uppercase tracking-[0.2em] text-slate-500">Scope</div>
        <div className="mt-2 text-xs text-slate-300">{activeWorkspace?.name.split(' ')[0] ?? 'NEXUS'}</div>
      </div>
    </aside>
  );
};
