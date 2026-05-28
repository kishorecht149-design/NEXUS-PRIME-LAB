'use client';

import type { TelemetryPacket } from '@nexus/types';
import {
  Activity,
  Bot,
  Boxes,
  BrainCircuit,
  ChevronDown,
  Circle,
  CircuitBoard,
  Code2,
  Cpu,
  Disc3,
  Gauge,
  LayoutTemplate,
  Play,
  Search,
  Sparkles,
  Square,
  Waves,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useNexusStore } from '../store/nexusStore';

const topTabs = ['Dashboard', 'Schematic', 'Breadboard', 'PCB Layout', 'Code', 'Simulation', 'Telemetry', 'Robotics', 'IoT', 'AI Copilot'];
const ActivityIcon = Activity as unknown as React.ElementType;
const BotIcon = Bot as unknown as React.ElementType;
const BoxesIcon = Boxes as unknown as React.ElementType;
const BrainCircuitIcon = BrainCircuit as unknown as React.ElementType;
const ChevronDownIcon = ChevronDown as unknown as React.ElementType;
const CircleIcon = Circle as unknown as React.ElementType;
const CircuitBoardIcon = CircuitBoard as unknown as React.ElementType;
const Code2Icon = Code2 as unknown as React.ElementType;
const CpuIcon = Cpu as unknown as React.ElementType;
const Disc3Icon = Disc3 as unknown as React.ElementType;
const GaugeIcon = Gauge as unknown as React.ElementType;
const LayoutTemplateIcon = LayoutTemplate as unknown as React.ElementType;
const PlayIcon = Play as unknown as React.ElementType;
const SearchIcon = Search as unknown as React.ElementType;
const SparklesIcon = Sparkles as unknown as React.ElementType;
const SquareIcon = Square as unknown as React.ElementType;
const WavesIcon = Waves as unknown as React.ElementType;

function ActionButton({
  children,
  variant = 'cyan',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'cyan' | 'green' | 'orange';
}) {
  const variants = {
    cyan: 'border-cyan-500/25 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/18',
    green: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/18',
    orange: 'border-amber-500/25 bg-amber-500/10 text-amber-200 hover:bg-amber-500/18',
  };

  return (
    <button
      className={`inline-flex items-center justify-center rounded-xl border px-4 py-2 text-sm transition ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

function Surface({
  title,
  subtitle,
  icon: Icon,
  right,
  className = '',
  children,
}: {
  title: string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  right?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`rounded-[22px] border border-[#1a2236] bg-[#09111d]/95 shadow-[0_20px_60px_rgba(0,0,0,0.35)] ${className}`}>
      <div className="flex items-center justify-between border-b border-[#162032] px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-cyan-500/20 bg-cyan-500/8">
            <Icon className="h-4 w-4 text-cyan-300" />
          </div>
          <div>
            <div className="text-sm font-medium text-slate-100">{title}</div>
            {subtitle ? <div className="text-[11px] text-slate-500">{subtitle}</div> : null}
          </div>
        </div>
        {right}
      </div>
      <div className="p-3">{children}</div>
    </section>
  );
}

function TinyMetric({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="rounded-2xl border border-[#162032] bg-black/20 p-3">
      <div className="text-[10px] uppercase tracking-[0.22em] text-slate-500">{label}</div>
      <div className="mt-2 text-2xl font-semibold" style={{ color: accent }}>
        {value}
      </div>
    </div>
  );
}

function Sparkline({ color = '#22c55e' }: { color?: string }) {
  return (
    <svg viewBox="0 0 160 48" className="h-14 w-full">
      <path d="M0 36 L12 30 L24 34 L36 18 L48 28 L60 12 L72 24 L84 20 L96 10 L108 18 L120 14 L132 26 L144 16 L160 20" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

function SignalChart() {
  const channels = [
    { label: 'CH1 D2 (PWM)', color: '#4ade80' },
    { label: 'CH2 D4 (PWM)', color: '#facc15' },
    { label: 'CH3 TRIG', color: '#38bdf8' },
    { label: 'CH4 ECHO', color: '#ec4899' },
  ];

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#162032] bg-[#07101b] p-4">
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(20,32,50,0.6)_1px,transparent_1px),linear-gradient(to_bottom,rgba(20,32,50,0.6)_1px,transparent_1px)] bg-[size:34px_34px]" />
      <div className="relative space-y-6">
        {channels.map((channel) => (
          <div key={channel.label} className="flex items-center gap-3">
            <div className="w-20 text-[11px] text-slate-400">{channel.label}</div>
            <svg viewBox="0 0 360 28" className="h-8 flex-1">
              <path
                d="M0 18 L25 18 L25 4 L55 4 L55 18 L85 18 L85 4 L115 4 L115 18 L145 18 L145 4 L175 4 L175 18 L205 18 L205 4 L235 4 L235 18 L265 18 L265 4 L295 4 L295 18 L325 18 L325 4 L360 4"
                fill="none"
                stroke={channel.color}
                strokeWidth="2.6"
              />
            </svg>
            <div className="w-10 text-right text-[11px] text-slate-500">3.3V</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ComponentExplorer() {
  const items = [
    ['Controllers', 32],
    ['Microcontrollers', 18],
    ['Sensors', 64],
    ['Actuators', 28],
    ['Passive', 245],
    ['Communication', 45],
    ['Power', 38],
    ['Robotics', 34],
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-2xl border border-[#162032] bg-black/20 px-3 py-2">
        <SearchIcon className="h-4 w-4 text-slate-500" />
        <span className="text-sm text-slate-500">Search components...</span>
      </div>
      <div className="rounded-2xl border border-[#162032] bg-black/20 p-3">
        <div className="mb-3 text-[11px] uppercase tracking-[0.22em] text-slate-500">Library</div>
        <div className="space-y-2">
          {items.map(([label, count]) => (
            <div key={label} className="flex items-center justify-between rounded-xl border border-transparent px-2 py-2 text-sm text-slate-300 hover:border-[#1c2840] hover:bg-slate-950/60">
              <span>{label}</span>
              <span className="text-slate-500">{count}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-2xl border border-[#162032] bg-black/20 p-3">
        <div className="mb-3 text-[11px] uppercase tracking-[0.22em] text-slate-500">Recently Used</div>
        <div className="space-y-2 text-sm text-slate-300">
          {['ESP32 DevKit V1', 'MPU6050', '0.96" OLED Display', 'SG90 Servo Motor', 'HC-SR04'].map((item) => (
            <div key={item} className="rounded-xl border border-[#162032] bg-slate-950/70 px-3 py-2">
              {item}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SchematicViewport() {
  return (
    <div className="relative h-[420px] overflow-hidden rounded-2xl border border-[#162032] bg-[#07101b]">
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(20,32,50,0.45)_1px,transparent_1px),linear-gradient(to_bottom,rgba(20,32,50,0.45)_1px,transparent_1px)] bg-[size:22px_22px]" />
      <div className="absolute left-4 right-4 top-4 flex items-center justify-between rounded-2xl border border-[#162032] bg-[#08101b]/90 px-3 py-2">
        <div className="flex items-center gap-3 text-xs text-slate-300">
          <span className="rounded-lg bg-violet-500/20 px-3 py-1 text-violet-200">SCHEMATIC</span>
          <span className="text-slate-500">VISUAL</span>
        </div>
        <div className="flex items-center gap-2 text-slate-500">
          {Array.from({ length: 6 }).map((_, index) => (
            <CircleIcon key={index} className="h-3 w-3" />
          ))}
        </div>
      </div>

      {[
        { left: '7%', top: '24%', w: '18%', h: '22%', title: 'U2', subtitle: 'MPU6050' },
        { left: '30%', top: '16%', w: '20%', h: '40%', title: 'U1', subtitle: 'ESP32' },
        { left: '55%', top: '18%', w: '18%', h: '28%', title: 'U4', subtitle: 'L298N' },
        { left: '72%', top: '48%', w: '12%', h: '16%', title: 'U5', subtitle: 'SERVO' },
        { left: '5%', top: '58%', w: '14%', h: '16%', title: 'U3', subtitle: 'HC-SR04' },
      ].map((box) => (
        <div
          key={box.title}
          className="absolute rounded-xl border border-yellow-500/80 bg-slate-950/80 p-2 text-center text-[11px] text-slate-200"
          style={{ left: box.left, top: box.top, width: box.w, height: box.h }}
        >
          <div>{box.title}</div>
          <div className="mt-1 text-yellow-300">{box.subtitle}</div>
        </div>
      ))}

      <svg viewBox="0 0 900 420" className="absolute inset-0 h-full w-full">
        <path d="M124 132 H278 V104 H394" stroke="#22d3ee" strokeWidth="3" fill="none" />
        <path d="M122 188 H302 V210 H494" stroke="#f97316" strokeWidth="3" fill="none" />
        <path d="M120 248 H260 V292 H420 V332 H640" stroke="#4ade80" strokeWidth="3" fill="none" />
        <path d="M442 120 H565 V136 H640 V168 H745" stroke="#ec4899" strokeWidth="3" fill="none" />
        <path d="M438 250 H594 V224 H740" stroke="#38bdf8" strokeWidth="3" fill="none" />
        <path d="M210 290 H316 V80 H318" stroke="#ef4444" strokeWidth="3" fill="none" />
      </svg>
    </div>
  );
}

function BreadboardViewport() {
  return (
    <div className="relative h-[420px] overflow-hidden rounded-2xl border border-[#162032] bg-[#0a1017] p-5">
      <div className="absolute inset-4 rounded-[28px] border border-[#ddd3c7]/40 bg-[radial-gradient(circle,rgba(255,255,255,0.11)_1px,transparent_1px)] bg-[size:16px_16px]" />
      <div className="absolute left-[14%] top-[13%] h-24 w-20 rounded-xl border border-slate-300/30 bg-[#214f83]" />
      <div className="absolute left-[38%] top-[16%] h-48 w-24 rounded-2xl border border-slate-300/25 bg-[#2f3136]" />
      <div className="absolute right-[13%] top-[14%] h-20 w-28 rounded-2xl border border-slate-300/25 bg-[#1d3963]" />
      <div className="absolute right-[14%] bottom-[22%] h-24 w-28 rounded-xl border border-slate-300/25 bg-[#862d22]" />
      <div className="absolute left-[20%] bottom-[14%] h-16 w-24 rounded-xl border border-slate-300/25 bg-[#132a42]" />
      <div className="absolute left-[56%] bottom-[11%] h-12 w-24 rounded-full border border-yellow-500/40 bg-[#c28d0c]" />
      <div className="absolute right-[18%] bottom-[11%] h-12 w-24 rounded-full border border-yellow-500/40 bg-[#8a8a8a]" />
      <svg viewBox="0 0 640 420" className="absolute inset-0 h-full w-full">
        {[
          ['M84 104 C132 170, 180 120, 240 180', '#ef4444'],
          ['M148 84 C208 120, 304 82, 404 92', '#22c55e'],
          ['M214 202 C294 248, 414 182, 502 222', '#38bdf8'],
          ['M178 258 C260 328, 318 322, 420 280', '#eab308'],
          ['M282 150 C318 210, 324 280, 302 340', '#a855f7'],
          ['M408 110 C378 188, 452 260, 540 290', '#f97316'],
        ].map(([d, color]) => (
          <path key={d} d={d} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" />
        ))}
      </svg>
      <div className="absolute left-4 top-4 rounded-xl border border-cyan-500/20 bg-black/60 px-3 py-1 text-xs text-cyan-300">
        Realistic
      </div>
    </div>
  );
}

function PcbViewport() {
  return (
    <div className="relative h-[420px] overflow-hidden rounded-2xl border border-[#162032] bg-[#060b12] p-4">
      <div className="absolute inset-6 rounded-[26px] border border-yellow-500/70" />
      <svg viewBox="0 0 600 420" className="relative h-full w-full">
        {[
          ['M60 60 H200 V110 H260 V80 H340 V140 H500', '#ef4444'],
          ['M80 300 H220 V220 H320 V300 H520', '#2563eb'],
          ['M100 100 V200 H160 V320', '#ef4444'],
          ['M340 120 V210 H420 V260 H500', '#2563eb'],
          ['M210 170 H290 V230 H360', '#ef4444'],
          ['M220 320 V280 H420 V200', '#2563eb'],
          ['M150 250 H260 V360 H440', '#ef4444'],
          ['M420 90 H470 V170 H530', '#2563eb'],
        ].map(([d, color], index) => (
          <path key={index} d={d} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round" />
        ))}
        <rect x="210" y="110" width="110" height="110" rx="10" fill="#0b1220" stroke="#f59e0b" strokeWidth="2" />
        <rect x="360" y="250" width="70" height="52" rx="8" fill="#0b1220" stroke="#38bdf8" strokeWidth="2" />
        <rect x="115" y="260" width="56" height="56" rx="8" fill="#0b1220" stroke="#ef4444" strokeWidth="2" />
      </svg>
      <div className="absolute right-4 top-4 w-40 rounded-2xl border border-[#162032] bg-[#07101b]/95 p-3">
        <div className="mb-2 text-[11px] uppercase tracking-[0.2em] text-slate-500">Layers</div>
        <div className="space-y-2 text-sm">
          {[
            ['Top Layer', '#ef4444'],
            ['Bottom Layer', '#2563eb'],
            ['Top Silkscreen', '#e5e7eb'],
            ['Bottom Silkscreen', '#64748b'],
            ['Board Outline', '#facc15'],
          ].map(([label, color]) => (
            <div key={label} className="flex items-center gap-2 text-slate-300">
              <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: color }} />
              {label}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CodeEditor() {
  const lines = [
    '#include <Arduino.h>',
    '#include "Wire.h"',
    '#include "MPU6050.h"',
    '',
    'MPU6050 imu;',
    '',
    'void setup() {',
    '  Serial.begin(115200);',
    '  Wire.begin();',
    '  imu.initialize();',
    '}',
    '',
    'void loop() {',
    '  auto data = imu.getMotion6();',
    '  delay(10);',
    '}',
  ];

  return (
    <div className="rounded-2xl border border-[#162032] bg-[#07101b]">
      <div className="flex items-center justify-between border-b border-[#162032] px-3 py-2 text-xs text-slate-400">
        <span>main.cpp</span>
        <span>PlatformIO</span>
      </div>
      <div className="grid grid-cols-[40px_1fr] font-mono text-sm">
        <div className="border-r border-[#162032] bg-black/20 px-2 py-3 text-right text-slate-600">
          {lines.map((_, index) => (
            <div key={index} className="leading-7">
              {index + 1}
            </div>
          ))}
        </div>
        <div className="px-4 py-3 text-slate-300">
          {lines.map((line, index) => (
            <div key={index} className="leading-7">
              {line}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CopilotPanel() {
  const messages = useNexusStore((state) => state.copilotMessages);
  const sendCopilotMessage = useNexusStore((state) => state.sendCopilotMessage);
  const [input, setInput] = useState('');

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-[#162032] bg-black/20 p-3">
        <div className="mb-3 flex gap-2 text-xs">
          {['Chat', 'Analyze', 'Generate', 'Agents'].map((tab, index) => (
            <span
              key={tab}
              className={`rounded-full px-3 py-1 ${index === 0 ? 'bg-violet-500/20 text-violet-200' : 'text-slate-500'}`}
            >
              {tab}
            </span>
          ))}
        </div>
        <div className="space-y-3">
          {messages.slice(-3).map((message) => (
            <div key={message.id} className={`rounded-2xl border px-3 py-2 text-sm ${message.sender === 'nexus' ? 'border-[#1c2840] bg-slate-950/80 text-slate-200' : 'border-violet-500/20 bg-violet-500/10 text-violet-100'}`}>
              {message.text}
            </div>
          ))}
        </div>
      </div>
      <div className="flex gap-2">
        <input
          className="flex-1 rounded-2xl border border-[#1c2840] bg-[#07101b] px-4 py-3 text-sm text-slate-200 outline-none placeholder:text-slate-600"
          placeholder="Ask anything..."
          value={input}
          onChange={(event) => setInput(event.target.value)}
        />
        <ActionButton
          variant="cyan"
          onClick={() => {
            sendCopilotMessage(input);
            setInput('');
          }}
        >
          Send
        </ActionButton>
      </div>
    </div>
  );
}

function formatTelemetry(packet: TelemetryPacket) {
  const time = new Date(packet.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return `[${time}] ${packet.message}`;
}

export const PanelSystem: React.FC = () => {
  const workspaces = useNexusStore((state) => state.workspacesList);
  const activeWorkspace = useNexusStore((state) => state.activeWorkspace);
  const systemSnapshot = useNexusStore((state) => state.systemSnapshot);
  const simulationState = useNexusStore((state) => state.simulationState);
  const runtimeConnected = useNexusStore((state) => state.runtimeConnected);
  const runtimeSnapshot = useNexusStore((state) => state.runtimeSnapshot);
  const ercReport = useNexusStore((state) => state.ercReport);
  const drcReport = useNexusStore((state) => state.drcReport);
  const telemetryLogs = useNexusStore((state) => state.telemetryLogs);
  const terminalEntries = useNexusStore((state) => state.terminalEntries);
  const setWorkspace = useNexusStore((state) => state.setWorkspace);
  const fetchSimulationState = useNexusStore((state) => state.fetchSimulationState);
  const syncRuntimeState = useNexusStore((state) => state.syncRuntimeState);
  const saveRuntimeProject = useNexusStore((state) => state.saveRuntimeProject);
  const startSimulation = useNexusStore((state) => state.startSimulation);
  const stopSimulation = useNexusStore((state) => state.stopSimulation);
  const runFirmwareBuild = useNexusStore((state) => state.runFirmwareBuild);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (simulationState.isRunning) {
        void fetchSimulationState();
      }
    }, 1200);
    return () => window.clearInterval(timer);
  }, [fetchSimulationState, simulationState.isRunning]);

  const topTelemetry = useMemo(() => telemetryLogs.slice(0, 6), [telemetryLogs]);

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[radial-gradient(circle_at_top,rgba(37,99,235,0.08),transparent_30%),linear-gradient(180deg,#04070d_0%,#070b12_100%)]">
      <div className="border-b border-[#162032] px-4 py-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {topTabs.map((tab, index) => (
              <button
                key={tab}
                className={`rounded-xl border px-4 py-2 text-sm transition ${
                  index === 1
                    ? 'border-violet-500/30 bg-violet-500/15 text-violet-100'
                    : 'border-[#1a2236] bg-[#09111d]/90 text-slate-300 hover:border-slate-700 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <ActionButton variant="cyan" onClick={() => void syncRuntimeState()}>
              Sync Runtime
            </ActionButton>
            <ActionButton variant="orange" onClick={() => void saveRuntimeProject()}>
              Save Project
            </ActionButton>
            <ActionButton variant="green" onClick={() => (simulationState.isRunning ? stopSimulation() : startSimulation())}>
              {simulationState.isRunning ? <SquareIcon className="mr-2 h-4 w-4" /> : <PlayIcon className="mr-2 h-4 w-4" />}
              {simulationState.isRunning ? 'Stop' : 'Run'}
            </ActionButton>
            <div className="rounded-xl border border-[#1a2236] bg-[#09111d] px-4 py-2 text-sm text-slate-300">
              Runtime <span className={`ml-2 ${runtimeConnected ? 'text-emerald-400' : 'text-amber-300'}`}>{runtimeConnected ? 'Attached' : 'Preview'}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div className="flex gap-2">
            {workspaces.map((workspace) => (
              <button
                key={workspace.id}
                className={`rounded-xl border px-4 py-2 text-sm ${
                  activeWorkspace?.id === workspace.id
                    ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-200'
                    : 'border-[#1a2236] bg-[#09111d]/80 text-slate-400'
                }`}
                onClick={() => setWorkspace(workspace.id)}
              >
                {workspace.name}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 rounded-2xl border border-[#1a2236] bg-[#09111d]/80 px-4 py-2 text-sm text-slate-400">
            <LayoutTemplateIcon className="h-4 w-4 text-cyan-300" />
            {systemSnapshot.runtime}
            <ChevronDownIcon className="h-4 w-4" />
          </div>
        </div>

        <div className="grid min-w-[1380px] grid-cols-12 gap-4">
          <Surface title="Component Explorer" subtitle="Library and active parts" icon={CircuitBoardIcon as React.ComponentType<{ className?: string }>} className="col-span-2 row-span-2">
            <ComponentExplorer />
          </Surface>

          <Surface title="Schematic Editor" subtitle="Robot controller.sch" icon={CpuIcon as React.ComponentType<{ className?: string }>} className="col-span-4">
            <SchematicViewport />
          </Surface>

          <Surface title="Breadboard View" subtitle="Layout 1" icon={BoxesIcon as React.ComponentType<{ className?: string }>} className="col-span-3">
            <BreadboardViewport />
          </Surface>

          <Surface title="PCB Layout" subtitle="Top Layer" icon={Disc3Icon as React.ComponentType<{ className?: string }>} className="col-span-3">
            <PcbViewport />
          </Surface>

          <Surface title="Simulation Console" subtitle="Realtime runtime events" icon={ActivityIcon as React.ComponentType<{ className?: string }>} className="col-span-2">
            <div className="space-y-3">
              <div className="flex gap-2">
                <ActionButton className="px-3 py-1.5 text-xs" variant="green" onClick={() => void startSimulation()}>
                  Start
                </ActionButton>
                <ActionButton className="px-3 py-1.5 text-xs" variant="orange" onClick={() => void stopSimulation()}>
                  Pause
                </ActionButton>
              </div>
              <div className="rounded-2xl border border-[#162032] bg-[#07101b] p-3 font-mono text-sm text-emerald-400">
                {topTelemetry.slice(0, 7).map((packet) => (
                  <div key={packet.timestamp} className="mb-2 last:mb-0">
                    {formatTelemetry(packet)}
                  </div>
                ))}
              </div>
            </div>
          </Surface>

          <Surface title="Telemetry Monitor" subtitle="Mission metrics and stream health" icon={GaugeIcon as React.ComponentType<{ className?: string }>} className="col-span-3">
            <div className="grid grid-cols-2 gap-3">
              <TinyMetric label="Graph Rev" value={String(runtimeSnapshot.graphRevision)} accent="#22c55e" />
              <TinyMetric label="Nets" value={String(runtimeSnapshot.schematicNetCount)} accent="#22d3ee" />
              <TinyMetric label="ERC" value={String(ercReport.violations.length)} accent="#4ade80" />
              <TinyMetric label="DRC" value={String(drcReport.violationCount)} accent="#60a5fa" />
            </div>
            <div className="mt-3 rounded-2xl border border-[#162032] bg-black/20 p-3">
              <div className="mb-2 text-[11px] uppercase tracking-[0.22em] text-slate-500">Runtime Trace Length</div>
              <div className="mb-2 text-sm text-slate-300">{drcReport.totalTraceLengthMm.toFixed(2)} mm routed</div>
              <Sparkline color="#22d3ee" />
            </div>
          </Surface>

          <Surface title="Signal Analyzer" subtitle="PWM and trigger channels" icon={WavesIcon as React.ComponentType<{ className?: string }>} className="col-span-3">
            <SignalChart />
          </Surface>

          <Surface title="Code Editor" subtitle="Embedded target bundle" icon={Code2Icon as React.ComponentType<{ className?: string }>} className="col-span-2">
            <CodeEditor />
          </Surface>

          <Surface title="Projects" subtitle="Recently active workspaces" icon={LayoutTemplateIcon as React.ComponentType<{ className?: string }>} className="col-span-3">
            <div className="grid grid-cols-2 gap-3">
              {['Robot Controller', 'Smart Home Hub', 'Drone Flight Controller', 'IoT Weather Station'].map((project) => (
                <div key={project} className="rounded-2xl border border-[#162032] bg-black/20 p-4">
                  <div className="text-sm text-slate-200">{project}</div>
                  <div className="mt-2 text-xs text-slate-500">Last opened: 2 hours ago</div>
                </div>
              ))}
            </div>
          </Surface>

          <Surface title="Recent Components" subtitle="Pinned engineering parts" icon={CircuitBoardIcon as React.ComponentType<{ className?: string }>} className="col-span-3">
            <div className="grid grid-cols-3 gap-3">
              {['ESP32', 'MPU6050', 'L298N', 'HC-SR04', 'Servo', 'OLED'].map((item) => (
                <div key={item} className="rounded-2xl border border-[#162032] bg-black/20 p-3 text-center">
                  <div className="mx-auto mb-2 h-10 w-10 rounded-xl border border-cyan-500/20 bg-cyan-500/10" />
                  <div className="text-xs text-slate-300">{item}</div>
                </div>
              ))}
            </div>
          </Surface>

          <Surface
            title="Quick Actions"
            subtitle="High-frequency engineering flows"
            icon={SparklesIcon as React.ComponentType<{ className?: string }>}
            className="col-span-3"
            right={<ActionButton className="px-3 py-1.5 text-xs" variant="cyan" onClick={() => void runFirmwareBuild()}>Build & Flash</ActionButton>}
          >
            <div className="grid grid-cols-2 gap-3">
              {['New Schematic', 'New PCB', 'New Simulation', 'Firmware Builder', 'Import Project', 'Plugin Manager'].map((action) => (
                <button key={action} className="rounded-2xl border border-[#162032] bg-black/20 px-4 py-4 text-left text-sm text-slate-200 transition hover:border-cyan-500/20 hover:bg-cyan-500/5">
                  {action}
                </button>
              ))}
            </div>
          </Surface>

          <Surface title="AI Copilot" subtitle="Context-aware engineering assistant" icon={BrainCircuitIcon as React.ComponentType<{ className?: string }>} className="col-span-3">
            <CopilotPanel />
          </Surface>

          <Surface title="Runtime Metrics" subtitle="Desktop shell health" icon={BotIcon as React.ComponentType<{ className?: string }>} className="col-span-3">
            <div className="grid grid-cols-3 gap-3">
              <TinyMetric label="Dirty Nodes" value={String(runtimeSnapshot.dirtyNodeCount)} accent="#38bdf8" />
              <TinyMetric label="Unrouted" value={String(drcReport.unroutedNets.length)} accent="#22d3ee" />
              <TinyMetric label="Revision" value={String(runtimeSnapshot.revision)} accent="#a855f7" />
            </div>
            <div className="mt-3 rounded-2xl border border-[#162032] bg-black/20 p-3">
              <div className="mb-2 text-[11px] uppercase tracking-[0.22em] text-slate-500">Terminal Stream</div>
              <div className="space-y-2 text-xs text-slate-400">
                {terminalEntries.slice(0, 4).map((entry) => (
                  <div key={entry.id}>{entry.text}</div>
                ))}
              </div>
            </div>
          </Surface>
        </div>
      </div>

      <div className="border-t border-[#162032] bg-[#060b12]/95 px-5 py-3">
        <div className="mx-auto flex max-w-5xl items-center justify-center gap-4 rounded-[24px] border border-[#1a2236] bg-[#09111d]/95 px-6 py-3">
          {['Dashboard', 'Schematic', 'Breadboard', 'PCB Layout', 'Simulation', 'Telemetry', 'Robotics', 'IoT', 'Code', 'AI Copilot'].map((item, index) => (
            <div key={item} className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm ${index === 0 ? 'bg-violet-500/15 text-violet-100' : 'text-slate-400'}`}>
              <CircleIcon className="h-3 w-3" />
              {item}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
