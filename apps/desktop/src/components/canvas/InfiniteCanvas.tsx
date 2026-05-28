'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CanvasRenderer } from '../../canvas/CanvasRenderer';
import { SceneGraph } from '../../canvas/SceneGraph';
import { SchematicInteraction } from '../../canvas/SchematicInteraction';
import {
  useCanvasStore,
  type GridConfig,
  type Point,
  type Viewport,
} from '../../store/canvasStore';

interface InfiniteCanvasProps {
  children?: React.ReactNode;
  className?: string;
}

export function InfiniteCanvas({ children, className = '' }: InfiniteCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>();
  const [spacePressed, setSpacePressed] = useState(false);
  const sceneGraphRef = useRef<SceneGraph>(new SceneGraph());
  const rendererRef = useRef<CanvasRenderer>(new CanvasRenderer(sceneGraphRef.current));
  const interactionRef = useRef<SchematicInteraction>(
    new SchematicInteraction(sceneGraphRef.current)
  );

  const {
    viewport,
    grid,
    selection,
    isPanning,
    isSelecting,
    mousePosition,
    pan,
    zoom,
    setPanning,
    setMousePosition,
  } = useCanvasStore();

  const render = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    canvas.width = width * window.devicePixelRatio;
    canvas.height = height * window.devicePixelRatio;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    ctx.clearRect(0, 0, width, height);

    // Apply viewport transform
    ctx.save();
    ctx.translate(viewport.x, viewport.y);
    ctx.scale(viewport.zoom, viewport.zoom);

    // Render scene objects
    rendererRef.current.render({
      ctx,
      viewport,
      devicePixelRatio: window.devicePixelRatio,
    });

    // Render grid
    if (grid.enabled) {
      renderGrid(ctx, width, height, viewport, grid);
    }

    // Render selection box
    if (isSelecting && selection.bounds) {
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1 / viewport.zoom;
      ctx.setLineDash([5 / viewport.zoom, 5 / viewport.zoom]);
      ctx.strokeRect(
        selection.bounds.x,
        selection.bounds.y,
        selection.bounds.width,
        selection.bounds.height
      );
      ctx.setLineDash([]);
    }

    // Render rulers
    renderRulers(ctx, width, height, viewport, grid);

    ctx.restore();

    // Render overlay UI (screen space)
    renderOverlay(ctx, width, height, viewport, mousePosition);
  }, [viewport, grid, selection, isSelecting, mousePosition, rendererRef]);

  useEffect(() => {
    const animate = () => {
      render();
      rafRef.current = requestAnimationFrame(animate);
    };
    animate();
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [render]);

  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;

      const center: Point = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };

      if (e.ctrlKey || e.metaKey) {
        // Zoom
        const factor = e.deltaY > 0 ? 0.9 : 1.1;
        zoom(factor, center);
      } else {
        // Pan
        pan(-e.deltaX, -e.deltaY);
      }
    },
    [pan, zoom]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;

      const point: Point = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };

      if (e.button === 1 || (e.button === 0 && spacePressed)) {
        // Middle mouse or space+click for panning
        setPanning(true);
      } else if (e.button === 0) {
        // Left click for interaction
        const worldPoint = useCanvasStore.getState().screenToWorld(point);
        interactionRef.current.handleClick(worldPoint, grid.snapEnabled, grid.snapSize);
        interactionRef.current.handleDragStart(worldPoint, grid.snapEnabled, grid.snapSize);
      }
    },
    [setPanning, spacePressed, grid.snapEnabled, grid.snapSize]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;

      const point: Point = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };

      setMousePosition(point);

      if (isPanning) {
        const deltaX = e.movementX;
        const deltaY = e.movementY;
        pan(-deltaX, -deltaY);
      } else {
        const worldPoint = useCanvasStore.getState().screenToWorld(point);
        interactionRef.current.handleDragMove(worldPoint, grid.snapEnabled, grid.snapSize);
      }
    },
    [isPanning, pan, setMousePosition, grid.snapEnabled, grid.snapSize]
  );

  const handleMouseUp = useCallback(() => {
    setPanning(false);
    interactionRef.current.handleDragEnd();
  }, [setPanning]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(true);
      } else if (e.code === 'KeyR' && !e.shiftKey) {
        interactionRef.current.rotateSelectedObject();
      } else if (e.code === 'Delete' || e.code === 'Backspace') {
        interactionRef.current.deleteSelectedObjects();
      } else if (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey)) {
        if (e.shiftKey) {
          interactionRef.current.redo();
        } else {
          interactionRef.current.undo();
        }
      }
    },
    [setSpacePressed]
  );

  const handleKeyUp = useCallback(
    (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    },
    [setSpacePressed]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [handleKeyDown, handleKeyUp]);

  return (
    <div ref={containerRef} className={`relative overflow-hidden bg-[#0a1018] ${className}`}>
      <canvas
        ref={canvasRef}
        className="absolute inset-0 cursor-crosshair"
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      />
      {children}
    </div>
  );
}

function renderGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  viewport: Viewport,
  grid: GridConfig
) {
  const zoom = viewport.zoom;
  const startX = Math.floor(-viewport.x / zoom / grid.minorSpacing) * grid.minorSpacing;
  const startY = Math.floor(-viewport.y / zoom / grid.minorSpacing) * grid.minorSpacing;
  const endX = startX + width / zoom + grid.minorSpacing * 2;
  const endY = startY + height / zoom + grid.minorSpacing * 2;

  // Minor grid
  ctx.strokeStyle = '#1e2d42';
  ctx.lineWidth = 0.5 / zoom;
  ctx.beginPath();
  for (let x = startX; x < endX; x += grid.minorSpacing) {
    ctx.moveTo(x, startY);
    ctx.lineTo(x, endY);
  }
  for (let y = startY; y < endY; y += grid.minorSpacing) {
    ctx.moveTo(startX, y);
    ctx.lineTo(endX, y);
  }
  ctx.stroke();

  // Major grid
  ctx.strokeStyle = '#2d3f5a';
  ctx.lineWidth = 1 / zoom;
  ctx.beginPath();
  for (let x = startX; x < endX; x += grid.majorSpacing) {
    ctx.moveTo(x, startY);
    ctx.lineTo(x, endY);
  }
  for (let y = startY; y < endY; y += grid.majorSpacing) {
    ctx.moveTo(startX, y);
    ctx.lineTo(endX, y);
  }
  ctx.stroke();

  // Origin
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 2 / zoom;
  ctx.beginPath();
  ctx.moveTo(startX, 0);
  ctx.lineTo(endX, 0);
  ctx.moveTo(0, startY);
  ctx.lineTo(0, endY);
  ctx.stroke();
}

function renderRulers(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  viewport: Viewport,
  grid: GridConfig
) {
  const rulerSize = 20;
  const zoom = viewport.zoom;

  // Horizontal ruler
  ctx.fillStyle = '#0d1420';
  ctx.fillRect(0, 0, width, rulerSize);
  ctx.strokeStyle = '#1e2d42';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, rulerSize);
  ctx.lineTo(width, rulerSize);
  ctx.stroke();

  // Vertical ruler
  ctx.fillStyle = '#0d1420';
  ctx.fillRect(0, 0, rulerSize, height);
  ctx.strokeStyle = '#1e2d42';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(rulerSize, 0);
  ctx.lineTo(rulerSize, height);
  ctx.stroke();

  // Ticks
  ctx.fillStyle = '#475569';
  ctx.font = '9px monospace';

  const startX = Math.floor(-viewport.x / zoom / grid.majorSpacing) * grid.majorSpacing;
  const endX = startX + width / zoom + grid.majorSpacing;

  for (let x = startX; x < endX; x += grid.majorSpacing) {
    const screenX = x * zoom + viewport.x;
    if (screenX > rulerSize && screenX < width) {
      ctx.fillRect(screenX, rulerSize - 5, 1, 5);
      ctx.fillText(Math.abs(x).toString(), screenX + 2, rulerSize - 7);
    }
  }
}

function renderOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  viewport: Viewport,
  mousePosition: Point
) {
  // Coordinate display
  ctx.fillStyle = '#0d1420';
  ctx.fillRect(width - 150, height - 30, 150, 30);
  ctx.strokeStyle = '#1e2d42';
  ctx.strokeRect(width - 150, height - 30, 150, 30);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '10px monospace';
  ctx.fillText(`X: ${mousePosition.x.toFixed(2)}`, width - 140, height - 18);
  ctx.fillText(`Y: ${mousePosition.y.toFixed(2)}`, width - 140, height - 8);

  // Zoom display
  ctx.fillStyle = '#0d1420';
  ctx.fillRect(width - 150, height - 60, 150, 25);
  ctx.strokeStyle = '#1e2d42';
  ctx.strokeRect(width - 150, height - 60, 150, 25);

  ctx.fillStyle = '#22d3ee';
  ctx.fillText(`Zoom: ${(viewport.zoom * 100).toFixed(0)}%`, width - 140, height - 43);
}
