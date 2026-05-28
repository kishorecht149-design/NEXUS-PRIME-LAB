'use client';

import React from 'react';
import { Eye, EyeOff, Lock, Unlock, Layers } from 'lucide-react';

const EyeIcon = Eye as React.ElementType;
const EyeOffIcon = EyeOff as React.ElementType;
const LockIcon = Lock as React.ElementType;
const UnlockIcon = Unlock as React.ElementType;
const LayersIcon = Layers as React.ElementType;

interface Layer {
  id: string;
  name: string;
  color: string;
  visible: boolean;
  locked: boolean;
  type: 'copper' | 'silkscreen' | 'mask' | 'mechanical';
}

interface LayerManagerProps {
  layers?: Layer[];
  onLayerToggle?: (layerId: string) => void;
  onLayerLock?: (layerId: string) => void;
}

const defaultLayers: Layer[] = [
  { id: 'top-copper', name: 'Top Copper', color: '#ef4444', visible: true, locked: false, type: 'copper' },
  { id: 'bottom-copper', name: 'Bottom Copper', color: '#3b82f6', visible: true, locked: false, type: 'copper' },
  { id: 'top-silkscreen', name: 'Top Silkscreen', color: '#e5e7eb', visible: true, locked: false, type: 'silkscreen' },
  { id: 'bottom-silkscreen', name: 'Bottom Silkscreen', color: '#64748b', visible: false, locked: false, type: 'silkscreen' },
  { id: 'top-mask', name: 'Top Solder Mask', color: '#10b981', visible: true, locked: false, type: 'mask' },
  { id: 'bottom-mask', name: 'Bottom Solder Mask', color: '#06b6d4', visible: false, locked: false, type: 'mask' },
  { id: 'board-outline', name: 'Board Outline', color: '#f59e0b', visible: true, locked: true, type: 'mechanical' },
  { id: 'drill', name: 'Drill Holes', color: '#8b5cf6', visible: true, locked: false, type: 'mechanical' },
];

export function LayerManager({ layers = defaultLayers, onLayerToggle, onLayerLock }: LayerManagerProps) {
  const handleToggle = (layerId: string) => {
    onLayerToggle?.(layerId);
  };

  const handleLock = (layerId: string) => {
    onLayerLock?.(layerId);
  };

  return (
    <div className="flex flex-col h-full bg-[#0a1018] border border-[#1e2d42]">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#1e2d42] bg-[#0d1420]">
        <div className="flex items-center gap-2">
          <LayersIcon size={14} className="text-cyan-400" />
          <span className="text-xs font-medium text-slate-300">Layer Manager</span>
        </div>
      </div>

      {/* Layer List */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-2 py-1">
          <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">Copper</div>
          {layers.filter((l) => l.type === 'copper').map((layer) => (
            <LayerItem key={layer.id} layer={layer} onToggle={handleToggle} onLock={handleLock} />
          ))}

          <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1 mt-2">Silkscreen</div>
          {layers.filter((l) => l.type === 'silkscreen').map((layer) => (
            <LayerItem key={layer.id} layer={layer} onToggle={handleToggle} onLock={handleLock} />
          ))}

          <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1 mt-2">Mask</div>
          {layers.filter((l) => l.type === 'mask').map((layer) => (
            <LayerItem key={layer.id} layer={layer} onToggle={handleToggle} onLock={handleLock} />
          ))}

          <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1 mt-2">Mechanical</div>
          {layers.filter((l) => l.type === 'mechanical').map((layer) => (
            <LayerItem key={layer.id} layer={layer} onToggle={handleToggle} onLock={handleLock} />
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="border-t border-[#1e2d42] p-2">
        <button className="w-full px-2 py-1.5 text-xs text-slate-400 hover:text-slate-200 hover:bg-[#0f1824] rounded transition-colors">
          + Add Custom Layer
        </button>
      </div>
    </div>
  );
}

interface LayerItemProps {
  layer: Layer;
  onToggle: (layerId: string) => void;
  onLock: (layerId: string) => void;
}

function LayerItem({ layer, onToggle, onLock }: LayerItemProps) {
  return (
    <div className="flex items-center gap-2 px-2 py-1.5 hover:bg-[#0f1824] rounded transition-colors group">
      <button
        onClick={() => onToggle(layer.id)}
        className="text-slate-400 hover:text-slate-200 transition-colors"
      >
        {layer.visible ? <EyeIcon size={12} /> : <EyeOffIcon size={12} />}
      </button>
      
      <div
        className="w-3 h-3 rounded-sm"
        style={{ backgroundColor: layer.color, opacity: layer.visible ? 1 : 0.3 }}
      />
      
      <span className="flex-1 text-xs text-slate-300">{layer.name}</span>
      
      <button
        onClick={() => onLock(layer.id)}
        className="text-slate-500 hover:text-slate-300 transition-colors opacity-0 group-hover:opacity-100"
      >
        {layer.locked ? <LockIcon size={10} /> : <UnlockIcon size={10} />}
      </button>
    </div>
  );
}
