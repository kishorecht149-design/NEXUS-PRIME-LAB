'use client';

import { type Viewport } from '../store/canvasStore';
import { SceneGraph, type SceneObject } from './SceneGraph';

export interface DirtyRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RenderBatch {
  layer: string;
  objects: SceneObject[];
  bounds: { x: number; y: number; width: number; height: number } | null;
}

export interface RenderStats {
  totalObjects: number;
  visibleObjects: number;
  culledObjects: number;
  batches: number;
  dirtyRegions: number;
  renderTime: number;
  fps: number;
}

export class RenderingOptimizer {
  private sceneGraph: SceneGraph;
  private dirtyRegions: DirtyRegion[] = [];
  private objectPool: Map<string, SceneObject> = new Map();
  private renderCache: Map<string, ImageBitmap> = new Map();
  private lastRenderTime: number = 0;
  private frameCount: number = 0;
  private fpsUpdateInterval: number = 1000;
  private lastFpsUpdate: number = 0;
  private currentFps: number = 60;

  constructor(sceneGraph: SceneGraph) {
    this.sceneGraph = sceneGraph;
  }

  getVisibleObjects(viewport: Viewport): SceneObject[] {
    const allObjects = this.sceneGraph.getAllObjects();
    const visibleObjects: SceneObject[] = [];

    for (const object of allObjects) {
      if (!object.visible) continue;

      if (this.isObjectInViewport(object, viewport)) {
        visibleObjects.push(object);
      }
    }

    return visibleObjects;
  }

  private isObjectInViewport(object: SceneObject, viewport: Viewport): boolean {
    const objectBounds = this.getObjectBounds(object);
    if (!objectBounds) return true; // If no bounds, assume visible

    const viewportBounds = {
      x: -viewport.x / viewport.zoom,
      y: -viewport.y / viewport.zoom,
      width: window.innerWidth / viewport.zoom,
      height: window.innerHeight / viewport.zoom,
    };

    return this.rectIntersects(objectBounds, viewportBounds);
  }

  private getObjectBounds(
    object: SceneObject
  ): { x: number; y: number; width: number; height: number } | null {
    // Simple bounds calculation - should be enhanced based on object type
    return {
      x: object.position.x - 10,
      y: object.position.y - 10,
      width: 20,
      height: 20,
    };
  }

  private rectIntersects(
    rect1: { x: number; y: number; width: number; height: number },
    rect2: { x: number; y: number; width: number; height: number }
  ): boolean {
    return !(
      rect1.x > rect2.x + rect2.width ||
      rect1.x + rect1.width < rect2.x ||
      rect1.y > rect2.y + rect2.height ||
      rect1.y + rect1.height < rect2.y
    );
  }

  createRenderBatches(objects: SceneObject[]): RenderBatch[] {
    const batches: Map<string, RenderBatch> = new Map();

    for (const object of objects) {
      const layer = object.layer;
      if (!batches.has(layer)) {
        batches.set(layer, {
          layer,
          objects: [],
          bounds: null,
        });
      }

      const batch = batches.get(layer)!;
      batch.objects.push(object);
    }

    // Calculate batch bounds
    for (const batch of Array.from(batches.values())) {
      batch.bounds = this.calculateBatchBounds(batch.objects);
    }

    return Array.from(batches.values());
  }

  private calculateBatchBounds(
    objects: SceneObject[]
  ): { x: number; y: number; width: number; height: number } | null {
    if (objects.length === 0) return null;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const object of objects) {
      const bounds = this.getObjectBounds(object);
      if (!bounds) continue;

      minX = Math.min(minX, bounds.x);
      minY = Math.min(minY, bounds.y);
      maxX = Math.max(maxX, bounds.x + bounds.width);
      maxY = Math.max(maxY, bounds.y + bounds.height);
    }

    if (minX === Infinity) return null;

    return {
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
    };
  }

  addDirtyRegion(region: DirtyRegion): void {
    // Merge overlapping regions
    let merged = false;
    for (let i = 0; i < this.dirtyRegions.length; i++) {
      const existingRegion = this.dirtyRegions[i];
      if (!existingRegion) continue;

      if (this.rectIntersects(region, existingRegion)) {
        this.dirtyRegions[i] = this.mergeRegions(region, existingRegion);
        merged = true;
        break;
      }
    }

    if (!merged) {
      this.dirtyRegions.push(region);
    }
  }

  private mergeRegions(region1: DirtyRegion, region2: DirtyRegion): DirtyRegion {
    const minX = Math.min(region1.x, region2.x);
    const minY = Math.min(region1.y, region2.y);
    const maxX = Math.max(region1.x + region1.width, region2.x + region2.width);
    const maxY = Math.max(region1.y + region1.height, region2.y + region2.height);

    return {
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
    };
  }

  getDirtyRegions(): DirtyRegion[] {
    return [...this.dirtyRegions];
  }

  clearDirtyRegions(): void {
    this.dirtyRegions = [];
  }

  invalidateObject(objectId: string): void {
    const object = this.sceneGraph.getObject(objectId);
    if (!object) return;

    const bounds = this.getObjectBounds(object);
    if (!bounds) return;

    this.addDirtyRegion(bounds);
    this.renderCache.delete(objectId);
  }

  invalidateRegion(region: DirtyRegion): void {
    this.addDirtyRegion(region);

    // Clear cache for objects in region
    const objects = this.sceneGraph.getObjectsInRect(region);
    for (const object of objects) {
      this.renderCache.delete(object.id);
    }
  }

  getCachedRender(objectId: string): ImageBitmap | null {
    return this.renderCache.get(objectId) || null;
  }

  setCachedRender(objectId: string, bitmap: ImageBitmap): void {
    this.renderCache.set(objectId, bitmap);
  }

  clearCache(): void {
    this.renderCache.clear();
  }

  getObjectFromPool(objectId: string): SceneObject | null {
    return this.objectPool.get(objectId) || null;
  }

  returnObjectToPool(object: SceneObject): void {
    this.objectPool.set(object.id, object);
  }

  clearPool(): void {
    this.objectPool.clear();
  }

  optimizeRenderOrder(batches: RenderBatch[]): RenderBatch[] {
    // Sort batches by layer order (back to front)
    return batches.sort((a, b) => {
      const layerOrder = this.getLayerOrder(a.layer);
      const otherLayerOrder = this.getLayerOrder(b.layer);
      return layerOrder - otherLayerOrder;
    });
  }

  private getLayerOrder(layer: string): number {
    const layerOrder: Record<string, number> = {
      'board-outline': 0,
      'bottom-copper': 1,
      'bottom-mask': 2,
      'bottom-silkscreen': 3,
      drill: 4,
      'inner1-copper': 5,
      'inner2-copper': 6,
      'top-mask': 7,
      'top-copper': 8,
      'top-silkscreen': 9,
      'mechanical-1': 10,
      'assembly-top': 11,
    };
    return layerOrder[layer] ?? 999;
  }

  shouldRenderFullFrame(dirtyRegions: DirtyRegion[], viewport: Viewport): boolean {
    // If too many dirty regions or they cover most of the viewport, render full frame
    const totalDirtyArea = dirtyRegions.reduce(
      (sum, region) => sum + region.width * region.height,
      0
    );
    const viewportArea = (window.innerWidth / viewport.zoom) * (window.innerHeight / viewport.zoom);

    return dirtyRegions.length > 10 || totalDirtyArea > viewportArea * 0.5;
  }

  getRenderStats(viewport: Viewport): RenderStats {
    const visibleObjects = this.getVisibleObjects(viewport);
    const batches = this.createRenderBatches(visibleObjects);

    return {
      totalObjects: this.sceneGraph.getAllObjects().length,
      visibleObjects: visibleObjects.length,
      culledObjects: this.sceneGraph.getAllObjects().length - visibleObjects.length,
      batches: batches.length,
      dirtyRegions: this.dirtyRegions.length,
      renderTime: performance.now() - this.lastRenderTime,
      fps: this.currentFps,
    };
  }

  updateRenderTime(): void {
    this.lastRenderTime = performance.now();
    this.frameCount++;

    const now = performance.now();
    if (now - this.lastFpsUpdate >= this.fpsUpdateInterval) {
      this.currentFps = (this.frameCount * 1000) / (now - this.lastFpsUpdate);
      this.frameCount = 0;
      this.lastFpsUpdate = now;
    }
  }

  getCurrentFps(): number {
    return this.currentFps;
  }

  scheduleRender(callback: () => void, priority: 'high' | 'normal' | 'low' = 'normal'): void {
    // Simple render scheduling - in a real implementation, this would use a priority queue
    if (priority === 'high') {
      requestAnimationFrame(callback);
    } else {
      requestAnimationFrame(callback);
    }
  }

  throttleRender(callback: () => void, maxFps: number = 60): () => void {
    const minFrameTime = 1000 / maxFps;
    let lastFrameTime = 0;

    return () => {
      const now = performance.now();
      if (now - lastFrameTime >= minFrameTime) {
        lastFrameTime = now;
        callback();
      }
    };
  }

  debounceRender(callback: () => void, delay: number = 16): () => void {
    let timeoutId: number | null = null;

    return () => {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
      timeoutId = window.setTimeout(() => {
        callback();
        timeoutId = null;
      }, delay);
    };
  }

  virtualizeObjects(
    objects: SceneObject[],
    viewport: Viewport,
    maxObjects: number = 1000
  ): SceneObject[] {
    if (objects.length <= maxObjects) return objects;

    // Sort objects by distance from viewport center
    const viewportCenter = {
      x: -viewport.x / viewport.zoom + window.innerWidth / viewport.zoom / 2,
      y: -viewport.y / viewport.zoom + window.innerHeight / viewport.zoom / 2,
    };

    const sortedObjects = [...objects].sort((a, b) => {
      const distA = Math.sqrt(
        Math.pow(a.position.x - viewportCenter.x, 2) + Math.pow(a.position.y - viewportCenter.y, 2)
      );
      const distB = Math.sqrt(
        Math.pow(b.position.x - viewportCenter.x, 2) + Math.pow(b.position.y - viewportCenter.y, 2)
      );
      return distA - distB;
    });

    return sortedObjects.slice(0, maxObjects);
  }

  optimizeForLargeDatasets(viewport: Viewport): {
    visibleObjects: SceneObject[];
    batches: RenderBatch[];
    stats: RenderStats;
  } {
    const visibleObjects = this.getVisibleObjects(viewport);

    // Virtualize if too many objects
    const optimizedObjects = this.virtualizeObjects(visibleObjects, viewport);

    const batches = this.createRenderBatches(optimizedObjects);
    const optimizedBatches = this.optimizeRenderOrder(batches);

    const stats = this.getRenderStats(viewport);

    return {
      visibleObjects: optimizedObjects,
      batches: optimizedBatches,
      stats,
    };
  }

  clear(): void {
    this.dirtyRegions = [];
    this.objectPool.clear();
    this.renderCache.clear();
    this.frameCount = 0;
    this.lastFpsUpdate = performance.now();
    this.currentFps = 60;
  }
}
