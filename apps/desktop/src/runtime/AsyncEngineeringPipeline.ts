'use client';

import { RenderingOptimizer } from '../canvas/RenderingOptimizer';
import { SceneGraph } from '../canvas/SceneGraph';
import { type TelemetryData } from './RuntimeIntegration';

export interface AsyncEvent {
  id: string;
  type: 'telemetry' | 'simulation' | 'drc' | 'geometry' | 'render';
  priority: 'high' | 'normal' | 'low';
  timestamp: number;
  data: any;
}

export interface RenderSyncState {
  pendingUpdates: number;
  lastRenderTime: number;
  renderQueue: AsyncEvent[];
  isRendering: boolean;
}

export interface ViewportUpdateSchedule {
  region: { x: number; y: number; width: number; height: number };
  priority: number;
  timestamp: number;
}

export class AsyncEngineeringPipeline {
  private sceneGraph: SceneGraph;

  private eventQueue: AsyncEvent[] = [];
  private renderSyncState: RenderSyncState;
  private viewportUpdateSchedule: ViewportUpdateSchedule[] = [];
  private runtimeStateCache: Map<string, any> = new Map();
  private viewportInvalidationManager: ViewportInvalidationManager;

  private processingInterval: number = 16; // ~60 FPS
  private lastProcessTime: number = 0;
  private processingTimer: number | null = null;

  private telemetryThrottleTime: number = 100; // 10 Hz for telemetry
  private lastTelemetryProcessTime: number = 0;

  constructor(sceneGraph: SceneGraph, renderingOptimizer: RenderingOptimizer) {
    this.sceneGraph = sceneGraph;
    this.renderSyncState = {
      pendingUpdates: 0,
      lastRenderTime: 0,
      renderQueue: [],
      isRendering: false,
    };
    this.viewportInvalidationManager = new ViewportInvalidationManager(renderingOptimizer);
  }

  enqueueEvent(event: AsyncEvent): void {
    this.eventQueue.push(event);
    this.eventQueue.sort((a, b) => {
      const priorityOrder = { high: 0, normal: 1, low: 2 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });
    this.renderSyncState.pendingUpdates++;
  }

  processTelemetry(data: TelemetryData): void {
    const now = Date.now();
    if (now - this.lastTelemetryProcessTime < this.telemetryThrottleTime) {
      return; // Throttle telemetry updates
    }

    this.lastTelemetryProcessTime = now;

    this.enqueueEvent({
      id: `telemetry-${now}`,
      type: 'telemetry',
      priority: 'normal',
      timestamp: now,
      data,
    });
  }

  processSimulationUpdate(state: any): void {
    this.enqueueEvent({
      id: `simulation-${Date.now()}`,
      type: 'simulation',
      priority: 'high',
      timestamp: Date.now(),
      data: state,
    });
  }

  processDRCUpdate(violations: any[]): void {
    this.enqueueEvent({
      id: `drc-${Date.now()}`,
      type: 'drc',
      priority: 'normal',
      timestamp: Date.now(),
      data: violations,
    });
  }

  processGeometryUpdate(objectId: string, geometry: any): void {
    this.enqueueEvent({
      id: `geometry-${objectId}-${Date.now()}`,
      type: 'geometry',
      priority: 'high',
      timestamp: Date.now(),
      data: { objectId, geometry },
    });
  }

  scheduleViewportUpdate(
    region: { x: number; y: number; width: number; height: number },
    priority: number = 1
  ): void {
    this.viewportUpdateSchedule.push({
      region,
      priority,
      timestamp: Date.now(),
    });
  }

  startProcessing(): void {
    if (this.processingTimer !== null) return;

    const process = () => {
      this.process();
      this.processingTimer = requestAnimationFrame(process);
    };

    this.processingTimer = requestAnimationFrame(process);
  }

  stopProcessing(): void {
    if (this.processingTimer !== null) {
      cancelAnimationFrame(this.processingTimer);
      this.processingTimer = null;
    }
  }

  private process(): void {
    const now = Date.now();
    const delta = now - this.lastProcessTime;

    if (delta < this.processingInterval) return;

    // Process event queue
    this.processEventQueue();

    // Process viewport updates
    this.processViewportUpdates();

    // Update render sync state
    this.updateRenderSyncState();

    this.lastProcessTime = now;
  }

  private processEventQueue(): void {
    if (this.eventQueue.length === 0) return;

    const event = this.eventQueue.shift();
    if (!event) return;

    this.renderSyncState.pendingUpdates--;

    switch (event.type) {
      case 'telemetry':
        this.handleTelemetryEvent(event);
        break;
      case 'simulation':
        this.handleSimulationEvent(event);
        break;
      case 'drc':
        this.handleDRCEvent(event);
        break;
      case 'geometry':
        this.handleGeometryEvent(event);
        break;
      case 'render':
        this.handleRenderEvent(event);
        break;
    }
  }

  private handleTelemetryEvent(event: AsyncEvent): void {
    const data = event.data as TelemetryData;
    // Cache telemetry data
    this.runtimeStateCache.set('telemetry', data);

    // Invalidate regions affected by telemetry changes
    this.viewportInvalidationManager.invalidateTelemetryRegions(data);
  }

  private handleSimulationEvent(event: AsyncEvent): void {
    const state = event.data;
    // Cache simulation state
    this.runtimeStateCache.set('simulation', state);

    // Invalidate regions affected by simulation changes
    this.viewportInvalidationManager.invalidateSimulationRegions(state);
  }

  private handleDRCEvent(event: AsyncEvent): void {
    const violations = event.data;
    // Cache DRC violations
    this.runtimeStateCache.set('drc', violations);

    // Invalidate regions affected by DRC changes
    this.viewportInvalidationManager.invalidateDRCRegions(violations);
  }

  private handleGeometryEvent(event: AsyncEvent): void {
    const { objectId, geometry } = event.data;
    // Update object geometry
    const object = this.sceneGraph.getObject(objectId);
    if (object) {
      this.sceneGraph.updateObject(objectId, geometry);
    }

    // Invalidate region for geometry update
    this.viewportInvalidationManager.invalidateGeometryRegion(objectId);
  }

  private handleRenderEvent(event: AsyncEvent): void {
    this.renderSyncState.renderQueue.push(event);
  }

  private processViewportUpdates(): void {
    if (this.viewportUpdateSchedule.length === 0) return;

    // Sort by priority and timestamp
    this.viewportUpdateSchedule.sort((a, b) => {
      if (a.priority !== b.priority) {
        return b.priority - a.priority;
      }
      return a.timestamp - b.timestamp;
    });

    // Process highest priority update
    const update = this.viewportUpdateSchedule.shift();
    if (update) {
      this.viewportInvalidationManager.invalidateRegion(update.region);
    }
  }

  private updateRenderSyncState(): void {
    this.renderSyncState.lastRenderTime = Date.now();
    this.renderSyncState.isRendering = this.renderSyncState.renderQueue.length > 0;
  }

  getRuntimeState(key: string): any {
    return this.runtimeStateCache.get(key);
  }

  setRuntimeState(key: string, value: any): void {
    this.runtimeStateCache.set(key, value);
  }

  getRenderSyncState(): RenderSyncState {
    return { ...this.renderSyncState };
  }

  getEventQueueSize(): number {
    return this.eventQueue.length;
  }

  getViewportUpdateScheduleSize(): number {
    return this.viewportUpdateSchedule.length;
  }

  clearEventQueue(): void {
    this.eventQueue = [];
    this.renderSyncState.pendingUpdates = 0;
  }

  clearViewportSchedule(): void {
    this.viewportUpdateSchedule = [];
  }

  clearRuntimeStateCache(): void {
    this.runtimeStateCache.clear();
  }

  dispose(): void {
    this.stopProcessing();
    this.clearEventQueue();
    this.clearViewportSchedule();
    this.clearRuntimeStateCache();
    this.viewportInvalidationManager.dispose();
  }
}

class ViewportInvalidationManager {
  private renderingOptimizer: RenderingOptimizer;
  private invalidationRegions: Map<string, { region: any; timestamp: number }> = new Map();
  private cleanupInterval: number = 5000;
  private lastCleanupTime: number = 0;

  constructor(renderingOptimizer: RenderingOptimizer) {
    this.renderingOptimizer = renderingOptimizer;
  }

  invalidateRegion(region: { x: number; y: number; width: number; height: number }): void {
    const key = `${region.x}-${region.y}-${region.width}-${region.height}`;
    this.invalidationRegions.set(key, {
      region,
      timestamp: Date.now(),
    });
    this.renderingOptimizer.invalidateRegion(region);
  }

  invalidateTelemetryRegions(data: TelemetryData): void {
    // Invalidate regions affected by telemetry changes
    for (const signal of data.signals) {
      // Find objects associated with this signal's net
      const viewport = { x: 0, y: 0, zoom: 1, minZoom: 0.1, maxZoom: 10 };
      const objects = this.renderingOptimizer.getVisibleObjects(viewport);
      for (const object of objects) {
        if (object.type === 'trace' || object.type === 'wire') {
          const net = (object as any).net;
          if (net === signal.net) {
            this.invalidateGeometryRegion(object.id);
          }
        }
      }
    }
  }

  invalidateSimulationRegions(_state: any): void {
    // Invalidate regions affected by simulation changes
    // This would depend on the simulation state structure
  }

  invalidateDRCRegions(violations: any[]): void {
    // Invalidate regions affected by DRC violations
    for (const violation of violations) {
      if (violation.position) {
        this.invalidateRegion({
          x: violation.position.x - 10,
          y: violation.position.y - 10,
          width: 20,
          height: 20,
        });
      }
    }
  }

  invalidateGeometryRegion(objectId: string): void {
    this.renderingOptimizer.invalidateObject(objectId);
  }

  cleanupStaleRegions(): void {
    const now = Date.now();
    if (now - this.lastCleanupTime < this.cleanupInterval) return;

    this.lastCleanupTime = now;

    for (const [key, data] of Array.from(this.invalidationRegions)) {
      if (now - data.timestamp > 10000) {
        this.invalidationRegions.delete(key);
      }
    }
  }

  dispose(): void {
    this.invalidationRegions.clear();
  }
}
