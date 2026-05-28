'use client';

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';

export interface Point {
  x: number;
  y: number;
}

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
  minZoom: number;
  maxZoom: number;
}

export interface GridConfig {
  enabled: boolean;
  majorSpacing: number;
  minorSpacing: number;
  snapEnabled: boolean;
  snapSize: number;
}

export interface Selection {
  ids: string[];
  bounds: { x: number; y: number; width: number; height: number } | null;
}

interface CanvasState {
  viewport: Viewport;
  grid: GridConfig;
  selection: Selection;
  isDragging: boolean;
  isPanning: boolean;
  isSelecting: boolean;
  hoverId: string | null;
  dragStart: Point | null;
  mousePosition: Point;

  // Viewport operations
  setViewport: (viewport: Partial<Viewport>) => void;
  pan: (deltaX: number, deltaY: number) => void;
  zoom: (factor: number, center?: Point) => void;
  zoomToFit: (bounds: { x: number; y: number; width: number; height: number }) => void;
  resetViewport: () => void;

  // Grid operations
  setGrid: (grid: Partial<GridConfig>) => void;
  toggleGrid: () => void;
  toggleSnap: () => void;
  snapToGrid: (point: Point) => Point;

  // Selection operations
  setSelection: (selection: Selection) => void;
  clearSelection: () => void;
  addToSelection: (id: string) => void;
  removeFromSelection: (id: string) => void;
  selectAll: () => void;

  // Interaction operations
  setDragging: (isDragging: boolean) => void;
  setPanning: (isPanning: boolean) => void;
  setSelecting: (isSelecting: boolean) => void;
  setHoverId: (id: string | null) => void;
  setDragStart: (point: Point | null) => void;
  setMousePosition: (point: Point) => void;

  // Coordinate transformations
  screenToWorld: (screenPoint: Point) => Point;
  worldToScreen: (worldPoint: Point) => Point;
}

const defaultViewport: Viewport = {
  x: 0,
  y: 0,
  zoom: 1,
  minZoom: 0.1,
  maxZoom: 10,
};

const defaultGrid: GridConfig = {
  enabled: true,
  majorSpacing: 50,
  minorSpacing: 10,
  snapEnabled: true,
  snapSize: 10,
};

export const useCanvasStore = create<CanvasState>()(
  immer((set, get) => ({
    viewport: defaultViewport,
    grid: defaultGrid,
    selection: { ids: [], bounds: null },
    isDragging: false,
    isPanning: false,
    isSelecting: false,
    hoverId: null,
    dragStart: null,
    mousePosition: { x: 0, y: 0 },

    setViewport: (viewport) => {
      set((state) => {
        Object.assign(state.viewport, viewport);
      });
    },

    pan: (deltaX, deltaY) => {
      set((state) => {
        state.viewport.x += deltaX;
        state.viewport.y += deltaY;
      });
    },

    zoom: (factor, center) => {
      set((state) => {
        const { viewport } = state;
        const newZoom = Math.max(
          viewport.minZoom,
          Math.min(viewport.maxZoom, viewport.zoom * factor)
        );

        if (center) {
          // Zoom towards center point
          const worldCenter = get().screenToWorld(center);
          viewport.zoom = newZoom;
          const newScreenCenter = get().worldToScreen(worldCenter);
          viewport.x += center.x - newScreenCenter.x;
          viewport.y += center.y - newScreenCenter.y;
        } else {
          viewport.zoom = newZoom;
        }
      });
    },

    zoomToFit: (bounds) => {
      set((state) => {
        const padding = 50;
        const { viewport } = state;
        const scaleX = (window.innerWidth - padding * 2) / bounds.width;
        const scaleY = (window.innerHeight - padding * 2) / bounds.height;
        const newZoom = Math.min(scaleX, scaleY, viewport.maxZoom);
        viewport.zoom = Math.max(newZoom, viewport.minZoom);
        viewport.x =
          -bounds.x * viewport.zoom + (window.innerWidth - bounds.width * viewport.zoom) / 2;
        viewport.y =
          -bounds.y * viewport.zoom + (window.innerHeight - bounds.height * viewport.zoom) / 2;
      });
    },

    resetViewport: () => {
      set((state) => {
        state.viewport = { ...defaultViewport };
      });
    },

    setGrid: (grid) => {
      set((state) => {
        Object.assign(state.grid, grid);
      });
    },

    toggleGrid: () => {
      set((state) => {
        state.grid.enabled = !state.grid.enabled;
      });
    },

    toggleSnap: () => {
      set((state) => {
        state.grid.snapEnabled = !state.grid.snapEnabled;
      });
    },

    snapToGrid: (point) => {
      const { grid } = get();
      if (!grid.snapEnabled) return point;
      return {
        x: Math.round(point.x / grid.snapSize) * grid.snapSize,
        y: Math.round(point.y / grid.snapSize) * grid.snapSize,
      };
    },

    setSelection: (selection) => {
      set((state) => {
        state.selection = selection;
      });
    },

    clearSelection: () => {
      set((state) => {
        state.selection = { ids: [], bounds: null };
      });
    },

    addToSelection: (id) => {
      set((state) => {
        if (!state.selection.ids.includes(id)) {
          state.selection.ids.push(id);
        }
      });
    },

    removeFromSelection: (id) => {
      set((state) => {
        state.selection.ids = state.selection.ids.filter((i) => i !== id);
      });
    },

    selectAll: () => {
      set((state) => {
        // This would need to be implemented with actual object data
        state.selection.ids = [];
      });
    },

    setDragging: (isDragging) => {
      set((state) => {
        state.isDragging = isDragging;
      });
    },

    setPanning: (isPanning) => {
      set((state) => {
        state.isPanning = isPanning;
      });
    },

    setSelecting: (isSelecting) => {
      set((state) => {
        state.isSelecting = isSelecting;
      });
    },

    setHoverId: (id) => {
      set((state) => {
        state.hoverId = id;
      });
    },

    setDragStart: (point) => {
      set((state) => {
        state.dragStart = point;
      });
    },

    setMousePosition: (point) => {
      set((state) => {
        state.mousePosition = point;
      });
    },

    screenToWorld: (screenPoint) => {
      const { viewport } = get();
      return {
        x: (screenPoint.x - viewport.x) / viewport.zoom,
        y: (screenPoint.y - viewport.y) / viewport.zoom,
      };
    },

    worldToScreen: (worldPoint) => {
      const { viewport } = get();
      return {
        x: worldPoint.x * viewport.zoom + viewport.x,
        y: worldPoint.y * viewport.zoom + viewport.y,
      };
    },
  }))
);
