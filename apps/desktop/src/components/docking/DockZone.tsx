'use client';

import React from 'react';
import { useLayoutStore, type DockZone as DockZoneType } from '../../store/layoutStore';

interface DockZoneProps {
  zone: DockZoneType;
  children: React.ReactNode;
  onDrop: (panelId: string) => void;
  className?: string;
}

export function DockZone({ zone, children, onDrop, className = '' }: DockZoneProps) {
  const { isDragging, dragTarget, setDragTarget } = useLayoutStore();
  const [isHovered, setIsHovered] = React.useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (isDragging) {
      setDragTarget(zone);
      setIsHovered(true);
    }
  };

  const handleDragLeave = () => {
    setIsHovered(false);
    setDragTarget(null);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsHovered(false);
    const panelId = e.dataTransfer.getData('panelId');
    if (panelId) {
      onDrop(panelId);
    }
    setDragTarget(null);
  };

  const zoneStyles: Record<DockZoneType, string> = {
    left: 'border-r border-[#1e2d42]',
    right: 'border-l border-[#1e2d42]',
    top: 'border-b border-[#1e2d42]',
    bottom: 'border-t border-[#1e2d42]',
    center: 'border border-[#1e2d42]',
    floating: '',
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`relative ${zoneStyles[zone]} ${isHovered && dragTarget === zone ? 'bg-cyan-500/10' : ''} ${className}`}
    >
      {children}
      {isHovered && dragTarget === zone && (
        <div className="absolute inset-0 border-2 border-cyan-500/50 pointer-events-none" />
      )}
    </div>
  );
}
