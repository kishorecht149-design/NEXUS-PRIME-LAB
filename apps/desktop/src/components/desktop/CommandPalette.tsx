'use client';

import {
  FileText as FileTextIcon,
  LayoutTemplate as LayoutTemplateIcon,
  Play as PlayIcon,
  Save as SaveIcon,
  Search as SearchIcon,
  Settings as SettingsIcon,
  Square as SquareIcon,
  Terminal as TerminalIcon,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

const Search = SearchIcon as React.ElementType;
const Terminal = TerminalIcon as React.ElementType;
const LayoutTemplate = LayoutTemplateIcon as React.ElementType;
const Settings = SettingsIcon as React.ElementType;
const FileText = FileTextIcon as React.ElementType;
const Play = PlayIcon as React.ElementType;
const Square = SquareIcon as React.ElementType;
const Save = SaveIcon as React.ElementType;

interface Command {
  id: string;
  label: string;
  shortcut?: string;
  icon: React.ElementType;
  action: () => void;
  category: 'workspace' | 'panel' | 'simulation' | 'file' | 'settings';
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CommandPalette({ isOpen, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const commands: Command[] = [
    {
      id: 'new-schematic',
      label: 'New Schematic',
      shortcut: 'Ctrl+N',
      icon: FileText,
      action: () => console.log('New Schematic'),
      category: 'file',
    },
    {
      id: 'new-pcb',
      label: 'New PCB Layout',
      shortcut: 'Ctrl+Shift+N',
      icon: LayoutTemplate,
      action: () => console.log('New PCB'),
      category: 'file',
    },
    {
      id: 'save-project',
      label: 'Save Project',
      shortcut: 'Ctrl+S',
      icon: Save,
      action: () => console.log('Save Project'),
      category: 'file',
    },
    {
      id: 'toggle-simulation',
      label: 'Toggle Simulation',
      shortcut: 'F5',
      icon: Play,
      action: () => console.log('Toggle Simulation'),
      category: 'simulation',
    },
    {
      id: 'stop-simulation',
      label: 'Stop Simulation',
      shortcut: 'Shift+F5',
      icon: Square,
      action: () => console.log('Stop Simulation'),
      category: 'simulation',
    },
    {
      id: 'open-terminal',
      label: 'Open Terminal',
      shortcut: 'Ctrl+`',
      icon: Terminal,
      action: () => console.log('Open Terminal'),
      category: 'panel',
    },
    {
      id: 'open-settings',
      label: 'Open Settings',
      shortcut: 'Ctrl+,',
      icon: Settings,
      action: () => console.log('Open Settings'),
      category: 'settings',
    },
  ];

  const filteredCommands = commands.filter((cmd) =>
    cmd.label.toLowerCase().includes(query.toLowerCase())
  );

  const categories = Array.from(new Set(filteredCommands.map((cmd) => cmd.category)));

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
      setSelectedIndex(0);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(prev + 1, filteredCommands.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        filteredCommands[selectedIndex]?.action();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredCommands, selectedIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-start justify-center pt-[15vh] z-50">
      <div className="w-[600px] max-w-[90vw] bg-[#0a1018] border border-[#1e2d42] rounded-lg shadow-2xl overflow-hidden">
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#1e2d42]">
          <Search size={18} className="text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Type a command or search..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 bg-transparent text-slate-200 placeholder:text-slate-500 outline-none text-sm"
          />
          <span className="text-xs text-slate-500">ESC</span>
        </div>

        {/* Command List */}
        <div className="max-h-[400px] overflow-y-auto">
          {filteredCommands.length === 0 ? (
            <div className="px-4 py-8 text-center text-slate-500 text-sm">No commands found</div>
          ) : (
            categories.map((category) => (
              <div key={category}>
                <div className="px-4 py-2 text-xs font-medium text-slate-500 uppercase tracking-wider bg-[#0d1420]">
                  {category}
                </div>
                {filteredCommands
                  .filter((cmd) => cmd.category === category)
                  .map((cmd) => {
                    const globalIndex = filteredCommands.indexOf(cmd);
                    const Icon = cmd.icon;
                    return (
                      <button
                        key={cmd.id}
                        onClick={() => {
                          cmd.action();
                          onClose();
                        }}
                        className={`w-full flex items-center gap-3 px-4 py-2 text-sm transition-colors ${
                          globalIndex === selectedIndex
                            ? 'bg-cyan-500/20 text-cyan-300'
                            : 'text-slate-300 hover:bg-[#0f1824]'
                        }`}
                      >
                        <Icon size={16} className="text-slate-400" />
                        <span className="flex-1 text-left">{cmd.label}</span>
                        {cmd.shortcut && (
                          <span className="text-xs text-slate-500 font-mono">{cmd.shortcut}</span>
                        )}
                      </button>
                    );
                  })}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2 border-t border-[#1e2d42] flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-4">
            <span>↑↓ to navigate</span>
            <span>Enter to select</span>
            <span>ESC to close</span>
          </div>
        </div>
      </div>
    </div>
  );
}
