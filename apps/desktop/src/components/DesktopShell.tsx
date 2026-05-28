'use client';

import { useEffect, useState } from 'react';
import { useNexusStore } from '../store/nexusStore';
import { ActivityBar } from './desktop/ActivityBar';
import { CommandPalette } from './desktop/CommandPalette';
import { StatusBar } from './desktop/StatusBar';
import { PanelSystem } from './PanelSystem';
import { TitleBar } from './TitleBar';

export function DesktopShell() {
  const initialize = useNexusStore((state) => state.initialize);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'P') {
        e.preventDefault();
        setCommandPaletteOpen(true);
      }
      if (e.key === 'Escape' && commandPaletteOpen) {
        setCommandPaletteOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [commandPaletteOpen]);

  return (
    <main className="flex h-screen w-screen flex-col overflow-hidden bg-nexus-bg-darkest text-slate-100">
      <TitleBar />
      <div className="flex flex-1 overflow-hidden">
        <ActivityBar />
        <PanelSystem />
      </div>
      <StatusBar />
      <CommandPalette isOpen={commandPaletteOpen} onClose={() => setCommandPaletteOpen(false)} />
    </main>
  );
}
