'use client';

import { Box, Info, Layers, Settings } from 'lucide-react';
import React from 'react';

const InfoIcon = Info as React.ElementType;
const SettingsIcon = Settings as React.ElementType;
const LayersIcon = Layers as React.ElementType;
const BoxIcon = Box as React.ElementType;

interface Property {
  name: string;
  value: string | number;
  type: 'string' | 'number' | 'boolean';
  readonly?: boolean;
}

interface PropertiesPanelProps {
  title?: string;
  properties: Property[];
  onPropertyChange?: (name: string, value: string | number | boolean) => void;
}

export function PropertiesPanel({
  title = 'Properties',
  properties,
  onPropertyChange,
}: PropertiesPanelProps) {
  return (
    <div className="flex flex-col h-full bg-[#0a1018] border border-[#1e2d42]">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#1e2d42] bg-[#0d1420]">
        <div className="flex items-center gap-2">
          <SettingsIcon size={14} className="text-slate-400" />
          <span className="text-xs font-medium text-slate-300">{title}</span>
        </div>
      </div>

      {/* Properties List */}
      <div className="flex-1 overflow-y-auto">
        {properties.map((prop, index) => (
          <div
            key={index}
            className="flex items-center justify-between px-3 py-2 border-b border-[#1e2d42]/50 hover:bg-[#0f1824] transition-colors"
          >
            <div className="flex items-center gap-2 flex-1 min-w-0">
              {prop.type === 'boolean' && (
                <BoxIcon size={12} className="text-slate-500 flex-shrink-0" />
              )}
              {prop.type === 'number' && (
                <LayersIcon size={12} className="text-slate-500 flex-shrink-0" />
              )}
              {prop.type === 'string' && (
                <InfoIcon size={12} className="text-slate-500 flex-shrink-0" />
              )}
              <span className="text-xs text-slate-400 truncate">{prop.name}</span>
            </div>
            <div className="flex items-center gap-2">
              {prop.readonly ? (
                <span className="text-xs text-slate-500 font-mono">{String(prop.value)}</span>
              ) : prop.type === 'boolean' ? (
                <input
                  type="checkbox"
                  checked={prop.value as unknown as boolean}
                  onChange={(e) => onPropertyChange?.(prop.name, e.target.checked)}
                  className="w-3 h-3 accent-cyan-500"
                />
              ) : prop.type === 'number' ? (
                <input
                  type="number"
                  value={prop.value as number}
                  onChange={(e) => onPropertyChange?.(prop.name, parseFloat(e.target.value))}
                  className="w-16 px-1 py-0.5 text-xs bg-[#0f1824] border border-[#1e2d42] rounded text-slate-300 focus:outline-none focus:border-cyan-500"
                />
              ) : (
                <input
                  type="text"
                  value={prop.value as string}
                  onChange={(e) => onPropertyChange?.(prop.name, e.target.value)}
                  className="w-24 px-1 py-0.5 text-xs bg-[#0f1824] border border-[#1e2d42] rounded text-slate-300 focus:outline-none focus:border-cyan-500"
                />
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
