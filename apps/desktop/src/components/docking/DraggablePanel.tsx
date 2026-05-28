'use client';

import {
  GripVertical as GripVerticalIcon,
  Maximize2 as Maximize2Icon,
  Minimize2 as Minimize2Icon,
  X as XIcon,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useLayoutStore, type Panel } from '../../store/layoutStore';

const X = XIcon as React.ElementType;
const Maximize2 = Maximize2Icon as React.ElementType;
const Minimize2 = Minimize2Icon as React.ElementType;
const GripVertical = GripVerticalIcon as React.ElementType;

interface DraggablePanelProps {
  panel: Panel;
  children: React.ReactNode;
}

export function DraggablePanel({ panel, children }: DraggablePanelProps) {
  const { setActivePanel, undockPanel, dockPanel, startDrag, endDrag, resizePanel } =
    useLayoutStore();

  const panelRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [position, setPosition] = useState(panel.position || { x: 0, y: 0 });
  const [dimensions, setDimensions] = useState(panel.dimensions || { width: 400, height: 300 });
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    if (panel.position) setPosition(panel.position);
    if (panel.dimensions) setDimensions(panel.dimensions);
  }, [panel.position, panel.dimensions]);

  const handleMouseDown = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('.panel-header')) {
      setIsDragging(true);
      startDrag(panel.id);

      const offsetX = e.clientX - position.x;
      const offsetY = e.clientY - position.y;

      const handleMouseMove = (moveEvent: MouseEvent) => {
        setPosition({
          x: moveEvent.clientX - offsetX,
          y: moveEvent.clientY - offsetY,
        });
      };

      const handleMouseUp = () => {
        setIsDragging(false);
        endDrag();
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };

      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }
  };

  const handleResizeStart = (e: React.MouseEvent, direction: 'horizontal' | 'vertical') => {
    e.stopPropagation();

    const startX = e.clientX;
    const startY = e.clientY;
    const startWidth = dimensions.width;
    const startHeight = dimensions.height;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (direction === 'horizontal') {
        const newWidth = startWidth + (moveEvent.clientX - startX);
        setDimensions({ ...dimensions, width: Math.max(200, newWidth) });
        resizePanel(panel.id, newWidth);
      } else {
        const newHeight = startHeight + (moveEvent.clientY - startY);
        setDimensions({ ...dimensions, height: Math.max(150, newHeight) });
        resizePanel(panel.id, newHeight);
      }
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const handleUndock = () => {
    undockPanel(panel.id);
  };

  const handleDock = (zone: 'left' | 'right' | 'top' | 'bottom' | 'center') => {
    dockPanel(panel.id, zone);
  };

  const handleMaximize = () => {
    setIsMaximized(!isMaximized);
  };

  const handleClose = () => {
    // Remove panel logic
  };

  if (panel.type === 'floating') {
    return (
      <div
        ref={panelRef}
        className="fixed bg-[#0a1018] border border-[#1e2d42] shadow-2xl rounded-sm overflow-hidden"
        style={{
          left: position.x,
          top: position.y,
          width: isMaximized ? '100vw' : dimensions.width,
          height: isMaximized ? '100vh' : dimensions.height,
          zIndex: isDragging ? 1000 : 100,
        }}
        onMouseDown={() => setActivePanel(panel.id)}
      >
        {/* Header */}
        <div
          className="panel-header flex items-center justify-between px-3 py-2 bg-[#0d1420] border-b border-[#1e2d42] cursor-move select-none"
          onMouseDown={handleMouseDown}
        >
          <div className="flex items-center gap-2">
            <GripVertical size={12} className="text-slate-500" />
            <span className="text-xs font-medium text-slate-300">
              {panel.tabs[0]?.title || 'Panel'}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={handleMaximize}
              className="p-1 hover:bg-[#1e2d42] rounded transition-colors"
              title={isMaximized ? 'Restore' : 'Maximize'}
            >
              {isMaximized ? (
                <Minimize2 size={12} className="text-slate-400" />
              ) : (
                <Maximize2 size={12} className="text-slate-400" />
              )}
            </button>
            <button
              onClick={() => handleDock('center')}
              className="p-1 hover:bg-[#1e2d42] rounded transition-colors"
              title="Dock"
            >
              <div className="w-3 h-3 border border-slate-500 rounded-sm" />
            </button>
            <button
              onClick={handleClose}
              className="p-1 hover:bg-red-500/20 rounded transition-colors"
              title="Close"
            >
              <X size={12} className="text-slate-400 hover:text-red-400" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div
          className="overflow-auto"
          style={{ height: isMaximized ? 'calc(100vh - 32px)' : dimensions.height - 32 }}
        >
          {children}
        </div>

        {/* Resize handles */}
        {!isMaximized && (
          <>
            <div
              className="absolute right-0 top-0 bottom-0 w-1 cursor-ew-resize hover:bg-cyan-500/50 transition-colors"
              onMouseDown={(e) => handleResizeStart(e, 'horizontal')}
            />
            <div
              className="absolute bottom-0 left-0 right-0 h-1 cursor-ns-resize hover:bg-cyan-500/50 transition-colors"
              onMouseDown={(e) => handleResizeStart(e, 'vertical')}
            />
            <div
              className="absolute bottom-0 right-0 w-2 h-2 cursor-se-resize hover:bg-cyan-500/50 transition-colors"
              onMouseDown={(e) => handleResizeStart(e, 'horizontal')}
            />
          </>
        )}
      </div>
    );
  }

  return (
    <div
      ref={panelRef}
      className="flex flex-col bg-[#0a1018] border-r border-[#1e2d42] overflow-hidden"
      style={{ width: panel.size || 300 }}
      onMouseDown={() => setActivePanel(panel.id)}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1.5 bg-[#0d1420] border-b border-[#1e2d42]">
        <span className="text-xs font-medium text-slate-300">
          {panel.tabs[0]?.title || 'Panel'}
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={handleUndock}
            className="p-1 hover:bg-[#1e2d42] rounded transition-colors"
            title="Undock"
          >
            <div className="w-2 h-2 border border-slate-500" />
          </button>
          <button
            onClick={handleClose}
            className="p-1 hover:bg-red-500/20 rounded transition-colors"
            title="Close"
          >
            <X size={10} className="text-slate-400 hover:text-red-400" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto">{children}</div>

      {/* Resize handle */}
      <div
        className="absolute right-0 top-0 bottom-0 w-1 cursor-ew-resize hover:bg-cyan-500/50 transition-colors"
        onMouseDown={(e) => handleResizeStart(e, 'horizontal')}
      />
    </div>
  );
}
