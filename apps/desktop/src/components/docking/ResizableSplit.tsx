'use client';

import React, { useRef, useState } from 'react';

interface ResizableSplitProps {
  direction: 'horizontal' | 'vertical';
  children: [React.ReactNode, React.ReactNode];
  defaultSizes?: [number, number];
  minSize?: number;
  className?: string;
}

export function ResizableSplit({
  direction,
  children,
  defaultSizes = [50, 50],
  minSize = 100,
  className = '',
}: ResizableSplitProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [sizes, setSizes] = useState(defaultSizes);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();

    const startX = e.clientX;
    const startY = e.clientY;
    const startSizes = [...sizes] as [number, number];

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!containerRef.current) return;

      const containerRect = containerRef.current.getBoundingClientRect();
      let newSize1: number;
      let newSize2: number;

      if (direction === 'horizontal') {
        const deltaX = moveEvent.clientX - startX;
        const containerWidth = containerRect.width;
        const percentDelta = (deltaX / containerWidth) * 100;
        newSize1 = Math.max(
          minSize,
          Math.min(containerWidth - minSize, startSizes[0] + percentDelta)
        );
        newSize2 = 100 - newSize1;
      } else {
        const deltaY = moveEvent.clientY - startY;
        const containerHeight = containerRect.height;
        const percentDelta = (deltaY / containerHeight) * 100;
        newSize1 = Math.max(
          minSize,
          Math.min(containerHeight - minSize, startSizes[0] + percentDelta)
        );
        newSize2 = 100 - newSize1;
      }

      setSizes([newSize1, newSize2]);
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const style =
    direction === 'horizontal'
      ? { flexDirection: 'row' as const }
      : { flexDirection: 'column' as const };

  return (
    <div ref={containerRef} className={`flex ${className}`} style={style}>
      <div style={{ flex: `${sizes[0]} 0 0%` }}>{children[0]}</div>

      <div
        onMouseDown={handleMouseDown}
        className={`cursor-${direction === 'horizontal' ? 'col' : 'row'}-resize hover:bg-cyan-500/30 transition-colors ${
          direction === 'horizontal' ? 'w-1' : 'h-1'
        }`}
        style={{ flex: '0 0 auto' }}
      />

      <div style={{ flex: `${sizes[1]} 0 0%` }}>{children[1]}</div>
    </div>
  );
}
