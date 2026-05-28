'use client';

import { isTauri } from '@nexus/ipc-client';
import { Minus, Orbit, Square, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { NexusBrand } from './NexusBrand';
import { useNexusStore } from '../store/nexusStore';

const MinusIcon = Minus as unknown as React.ElementType;
const OrbitIcon = Orbit as unknown as React.ElementType;
const SquareIcon = Square as unknown as React.ElementType;
const XIcon = X as unknown as React.ElementType;

export const TitleBar: React.FC = () => {
  const activeWorkspace = useNexusStore((state) => state.activeWorkspace);
  const systemSnapshot = useNexusStore((state) => state.systemSnapshot);
  const simulationState = useNexusStore((state) => state.simulationState);
  const [tauriWindow, setTauriWindow] = useState<any>(null);

  useEffect(() => {
    if (!isTauri()) {
      return;
    }

    import('@tauri-apps/api/window').then((module) => {
      setTauriWindow(module.getCurrentWindow());
    });
  }, []);

  return (
    <div
      className="flex h-12 w-full items-center justify-between border-b border-cyan-950/30 bg-black/40 px-4 backdrop-blur-xl"
      data-tauri-drag-region
    >
      <div className="flex items-center gap-4" data-tauri-drag-region>
        <NexusBrand compact className="shrink-0" />
        <div className="hidden border-l border-slate-800 pl-4 lg:block" data-tauri-drag-region>
          <div className="text-[10px] font-mono uppercase tracking-[0.35em] text-cyan-300">
            Active Workspace
          </div>
          <div className="text-sm text-slate-300">
            {activeWorkspace?.name ?? 'No active workspace'}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 text-[11px] font-mono" data-tauri-drag-region>
        <span
          className={`inline-flex items-center rounded-full border px-3 py-1 uppercase tracking-[0.22em] ${
            simulationState.isRunning
              ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
              : 'border-amber-500/25 bg-amber-500/10 text-amber-300'
          }`}
        >
          {simulationState.isRunning ? 'simulation live' : 'simulation standby'}
        </span>
        <div className="hidden items-center gap-2 rounded-full border border-slate-800 bg-slate-950/60 px-3 py-1.5 text-slate-400 xl:flex">
          <OrbitIcon className="h-3.5 w-3.5 text-cyan-400" />
          <span>{systemSnapshot.runtime}</span>
          <span className="text-slate-600">/</span>
          <span>{systemSnapshot.gpu}</span>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <button
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-900/70 hover:text-slate-100"
          onClick={() => tauriWindow?.minimize()}
          title="Minimize"
        >
          <MinusIcon className="h-4 w-4" />
        </button>
        <button
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-900/70 hover:text-slate-100"
          onClick={() => tauriWindow?.toggleMaximize()}
          title="Maximize"
        >
          <SquareIcon className="h-4 w-4" />
        </button>
        <button
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-950/60 hover:text-rose-300"
          onClick={() => tauriWindow?.close()}
          title="Close"
        >
          <XIcon className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
