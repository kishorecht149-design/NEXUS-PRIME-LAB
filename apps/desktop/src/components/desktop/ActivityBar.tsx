'use client';

import {
  Activity,
  Bot,
  CircuitBoard,
  Code,
  Cpu,
  Layers,
  LayoutDashboard,
  Search,
  Settings,
  ShoppingBag,
  Wifi,
} from 'lucide-react';
import React from 'react';
import { useNexusStore } from '../../store/nexusStore';

const LayoutDashboardIcon = LayoutDashboard as React.ElementType;
const CircuitBoardIcon = CircuitBoard as React.ElementType;
const CpuIcon = Cpu as React.ElementType;
const LayersIcon = Layers as React.ElementType;
const ActivityIcon = Activity as React.ElementType;
const CodeIcon = Code as React.ElementType;
const BotIcon = Bot as React.ElementType;
const WifiIcon = Wifi as React.ElementType;
const SearchIcon = Search as React.ElementType;
const ShoppingBagIcon = ShoppingBag as React.ElementType;
const SettingsIcon = Settings as React.ElementType;

interface ActivityItem {
  id: string;
  label: string;
  icon: React.ElementType;
  panelId: string;
}

const activityItems: ActivityItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboardIcon, panelId: 'mission-control' },
  { id: 'schematic', label: 'Schematic', icon: CircuitBoardIcon, panelId: 'schematic' },
  { id: 'breadboard', label: 'Breadboard', icon: LayersIcon, panelId: 'cad-scene' },
  { id: 'pcb', label: 'PCB', icon: CpuIcon, panelId: 'pcb' },
  { id: 'simulation', label: 'Simulation', icon: ActivityIcon, panelId: 'simulation' },
  { id: 'telemetry', label: 'Telemetry', icon: ActivityIcon, panelId: 'telemetry' },
  { id: 'firmware', label: 'Firmware', icon: CodeIcon, panelId: 'firmware' },
  { id: 'robotics', label: 'Robotics', icon: BotIcon, panelId: 'robotics' },
  { id: 'iot', label: 'IoT', icon: WifiIcon, panelId: 'digital-twin' },
  { id: 'components', label: 'Components', icon: SearchIcon, panelId: 'copilot' },
  { id: 'plugins', label: 'Plugins', icon: ShoppingBagIcon, panelId: 'terminal' },
  { id: 'settings', label: 'Settings', icon: SettingsIcon, panelId: 'terminal' },
];

export function ActivityBar() {
  const { visiblePanelIds, togglePanel } = useNexusStore();

  return (
    <div className="flex flex-col items-center py-2 bg-[#0a1018] border-r border-[#1e2d42] w-12">
      {activityItems.map((item) => (
        <button
          key={item.id}
          onClick={() => togglePanel(item.panelId)}
          className={`relative w-10 h-10 flex items-center justify-center rounded-md transition-colors mb-1 ${
            visiblePanelIds.includes(item.panelId)
              ? 'bg-cyan-500/20 text-cyan-300'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0f1824]'
          }`}
          title={item.label}
        >
          <item.icon size={18} />
          {visiblePanelIds.includes(item.panelId) && (
            <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-cyan-500" />
          )}
        </button>
      ))}

      <div className="flex-1" />

      <div className="w-8 h-0.5 bg-[#1e2d42] my-2" />

      <button
        className="w-10 h-10 flex items-center justify-center rounded-md text-slate-400 hover:text-slate-200 hover:bg-[#0f1824] transition-colors"
        title="Command Palette (Ctrl+Shift+P)"
      >
        <SearchIcon size={18} />
      </button>
    </div>
  );
}
