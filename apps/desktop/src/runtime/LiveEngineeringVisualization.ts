'use client';

import { SceneGraph, type SceneObject } from '../canvas/SceneGraph';
import { type SignalData, type TelemetryData } from './RuntimeIntegration';

export interface SignalVisualizationState {
  objectId: string;
  signalState: 'high' | 'low' | 'rising' | 'falling' | 'unknown';
  activity: number;
  lastUpdate: number;
  propagationProgress: number;
}

export interface CurrentFlowData {
  objectId: string;
  current: number;
  direction: 'forward' | 'backward' | 'none';
  timestamp: number;
}

export interface LogicStateData {
  objectId: string;
  logicState: '0' | '1' | 'X' | 'Z';
  timestamp: number;
}

export class LiveEngineeringVisualization {
  private sceneGraph: SceneGraph;
  private signalStates: Map<string, SignalVisualizationState> = new Map();
  private currentFlows: Map<string, CurrentFlowData> = new Map();
  private logicStates: Map<string, LogicStateData> = new Map();
  private activeNets: Set<string> = new Set();
  private animationFrame: number | null = null;
  private lastUpdateTime: number = 0;
  private updateInterval: number = 16; // ~60 FPS

  constructor(sceneGraph: SceneGraph) {
    this.sceneGraph = sceneGraph;
  }

  updateTelemetry(telemetryData: TelemetryData): void {
    const now = Date.now();
    this.lastUpdateTime = now;

    // Update active nets
    this.activeNets = new Set(telemetryData.signals.map((s) => s.net));

    // Update signal states
    for (const signal of telemetryData.signals) {
      this.updateSignalState(signal, now);
    }

    // Start animation loop if not running
    if (this.animationFrame === null) {
      this.startAnimationLoop();
    }
  }

  private updateSignalState(signal: SignalData, timestamp: number): void {
    // Find objects associated with this signal's net
    const objects = this.sceneGraph.getAllObjects();
    for (const object of objects) {
      if (object.type === 'trace' || object.type === 'wire') {
        const net = (object as any).net;
        if (net === signal.net) {
          const existingState = this.signalStates.get(object.id);

          this.signalStates.set(object.id, {
            objectId: object.id,
            signalState: signal.state,
            activity: existingState
              ? this.calculateActivity(existingState.signalState, signal.state)
              : 1.0,
            lastUpdate: timestamp,
            propagationProgress: existingState ? (existingState.propagationProgress + 0.01) % 1 : 0,
          });
        }
      }
    }
  }

  private calculateActivity(previousState: string, currentState: string): number {
    if (previousState !== currentState) {
      return 1.0; // High activity on state change
    }
    return 0.5; // Moderate activity when stable
  }

  updateCurrentFlow(
    objectId: string,
    current: number,
    direction: 'forward' | 'backward' | 'none'
  ): void {
    this.currentFlows.set(objectId, {
      objectId,
      current,
      direction,
      timestamp: Date.now(),
    });
  }

  updateLogicState(objectId: string, logicState: '0' | '1' | 'X' | 'Z'): void {
    this.logicStates.set(objectId, {
      objectId,
      logicState,
      timestamp: Date.now(),
    });
  }

  getSignalState(objectId: string): SignalVisualizationState | null {
    return this.signalStates.get(objectId) || null;
  }

  getCurrentFlow(objectId: string): CurrentFlowData | null {
    return this.currentFlows.get(objectId) || null;
  }

  getLogicState(objectId: string): LogicStateData | null {
    return this.logicStates.get(objectId) || null;
  }

  isActiveNet(net: string): boolean {
    return this.activeNets.has(net);
  }

  renderSignalOverlays(
    ctx: CanvasRenderingContext2D,
    viewport: { x: number; y: number; zoom: number }
  ): void {
    ctx.save();
    ctx.translate(viewport.x, viewport.y);
    ctx.scale(viewport.zoom, viewport.zoom);

    for (const [objectId, state] of Array.from(this.signalStates)) {
      const object = this.sceneGraph.getObject(objectId);
      if (!object || !object.visible) continue;

      this.renderSignalOverlay(ctx, object, state, viewport.zoom);
    }

    ctx.restore();
  }

  private renderSignalOverlay(
    ctx: CanvasRenderingContext2D,
    object: SceneObject,
    state: SignalVisualizationState,
    zoom: number
  ): void {
    const activity = state.activity;
    const signalState = state.signalState;

    // Subtle color based on signal state
    let color: string;
    switch (signalState) {
      case 'high':
        color = `rgba(34, 197, 94, ${activity * 0.3})`; // Green for high
        break;
      case 'low':
        color = `rgba(239, 68, 68, ${activity * 0.3})`; // Red for low
        break;
      case 'rising':
        color = `rgba(59, 130, 246, ${activity * 0.4})`; // Blue for rising
        break;
      case 'falling':
        color = `rgba(249, 115, 22, ${activity * 0.4})`; // Orange for falling
        break;
      default:
        color = `rgba(148, 163, 184, ${activity * 0.2})`; // Gray for unknown
    }

    ctx.fillStyle = color;
    ctx.strokeStyle = color.replace('0.3', '0.6').replace('0.4', '0.7').replace('0.2', '0.4');
    ctx.lineWidth = 2 / zoom;

    // Render based on object type
    if (object.type === 'trace' || object.type === 'wire') {
      this.renderTraceSignalOverlay(ctx, object, zoom);
    }
  }

  private renderTraceSignalOverlay(
    ctx: CanvasRenderingContext2D,
    object: SceneObject,
    zoom: number
  ): void {
    const trace = object as any;
    if (!trace.points || trace.points.length < 2) return;

    ctx.beginPath();
    ctx.moveTo(trace.points[0].x, trace.points[0].y);
    for (let i = 1; i < trace.points.length; i++) {
      ctx.lineTo(trace.points[i].x, trace.points[i].y);
    }
    ctx.stroke();

    // Add subtle glow for active signals
    if (trace.width) {
      ctx.lineWidth = trace.width + 4 / zoom;
      ctx.globalAlpha = 0.2;
      ctx.stroke();
      ctx.globalAlpha = 1.0;
    }
  }

  renderCurrentFlowOverlays(
    ctx: CanvasRenderingContext2D,
    viewport: { x: number; y: number; zoom: number }
  ): void {
    ctx.save();
    ctx.translate(viewport.x, viewport.y);
    ctx.scale(viewport.zoom, viewport.zoom);

    for (const [objectId, flowData] of Array.from(this.currentFlows)) {
      const object = this.sceneGraph.getObject(objectId);
      if (!object || !object.visible) continue;

      this.renderCurrentFlowOverlay(ctx, object, flowData, viewport.zoom);
    }

    ctx.restore();
  }

  private renderCurrentFlowOverlay(
    ctx: CanvasRenderingContext2D,
    object: SceneObject,
    flowData: CurrentFlowData,
    zoom: number
  ): void {
    if (flowData.direction === 'none') return;

    const intensity = Math.min(flowData.current / 10, 1); // Normalize to 0-1
    const color =
      flowData.direction === 'forward'
        ? `rgba(34, 197, 94, ${intensity * 0.5})`
        : `rgba(239, 68, 68, ${intensity * 0.5})`;

    ctx.strokeStyle = color;
    ctx.lineWidth = 3 / zoom;
    ctx.setLineDash([10 / zoom, 5 / zoom]);

    if (object.type === 'trace' || object.type === 'wire') {
      const trace = object as any;
      if (!trace.points || trace.points.length < 2) return;

      ctx.beginPath();
      ctx.moveTo(trace.points[0].x, trace.points[0].y);
      for (let i = 1; i < trace.points.length; i++) {
        ctx.lineTo(trace.points[i].x, trace.points[i].y);
      }
      ctx.stroke();
    }

    ctx.setLineDash([]);
  }

  renderLogicStateOverlays(
    ctx: CanvasRenderingContext2D,
    viewport: { x: number; y: number; zoom: number }
  ): void {
    ctx.save();
    ctx.translate(viewport.x, viewport.y);
    ctx.scale(viewport.zoom, viewport.zoom);

    for (const [objectId, logicData] of Array.from(this.logicStates)) {
      const object = this.sceneGraph.getObject(objectId);
      if (!object || !object.visible) continue;

      this.renderLogicStateOverlay(ctx, object, logicData, viewport.zoom);
    }

    ctx.restore();
  }

  private renderLogicStateOverlay(
    ctx: CanvasRenderingContext2D,
    object: SceneObject,
    logicData: LogicStateData,
    zoom: number
  ): void {
    let color: string;
    switch (logicData.logicState) {
      case '1':
        color = 'rgba(34, 197, 94, 0.4)'; // Green for logic 1
        break;
      case '0':
        color = 'rgba(239, 68, 68, 0.4)'; // Red for logic 0
        break;
      case 'X':
        color = 'rgba(249, 115, 22, 0.4)'; // Orange for unknown
        break;
      case 'Z':
        color = 'rgba(148, 163, 184, 0.4)'; // Gray for high-impedance
        break;
    }

    ctx.fillStyle = color;
    ctx.strokeStyle = color.replace('0.4', '0.7');
    ctx.lineWidth = 2 / zoom;

    // Render logic state indicator at object position
    ctx.beginPath();
    ctx.arc(object.position.x, object.position.y, 8 / zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Render logic state text
    ctx.fillStyle = '#ffffff';
    ctx.font = `${10 / zoom}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(logicData.logicState, object.position.x, object.position.y);
  }

  renderTraceUtilizationHeatmap(
    ctx: CanvasRenderingContext2D,
    viewport: { x: number; y: number; zoom: number }
  ): void {
    ctx.save();
    ctx.translate(viewport.x, viewport.y);
    ctx.scale(viewport.zoom, viewport.zoom);

    const objects = this.sceneGraph.getAllObjects();
    for (const object of objects) {
      if (object.type !== 'trace' || !object.visible) continue;

      const utilization = this.calculateTraceUtilization(object);
      const color = this.getUtilizationColor(utilization);

      ctx.strokeStyle = color;
      ctx.lineWidth = 1 / viewport.zoom;
      ctx.globalAlpha = 0.5;

      const trace = object as any;
      if (!trace.points || trace.points.length < 2) continue;

      ctx.beginPath();
      ctx.moveTo(trace.points[0].x, trace.points[0].y);
      for (let i = 1; i < trace.points.length; i++) {
        ctx.lineTo(trace.points[i].x, trace.points[i].y);
      }
      ctx.stroke();

      ctx.globalAlpha = 1.0;
    }

    ctx.restore();
  }

  private calculateTraceUtilization(object: SceneObject): number {
    // Calculate utilization based on signal activity
    const state = this.signalStates.get(object.id);
    if (!state) return 0;

    return state.activity;
  }

  private getUtilizationColor(utilization: number): string {
    // Color gradient from blue (low) to red (high)
    const r = Math.floor(utilization * 255);
    const b = Math.floor((1 - utilization) * 255);
    return `rgba(${r}, 0, ${b}, 0.5)`;
  }

  renderActiveBusIndicators(
    ctx: CanvasRenderingContext2D,
    viewport: { x: number; y: number; zoom: number }
  ): void {
    ctx.save();
    ctx.translate(viewport.x, viewport.y);
    ctx.scale(viewport.zoom, viewport.zoom);

    // Group objects by net and render bus indicators
    const netGroups = new Map<string, SceneObject[]>();
    const objects = this.sceneGraph.getAllObjects();

    for (const object of objects) {
      if (object.type !== 'wire' || !object.visible) continue;
      const net = (object as any).net;
      if (net) {
        if (!netGroups.has(net)) {
          netGroups.set(net, []);
        }
        netGroups.get(net)!.push(object);
      }
    }

    for (const [net, netObjects] of Array.from(netGroups)) {
      if (this.activeNets.has(net) && netObjects.length > 4) {
        this.renderBusIndicator(ctx, net, netObjects, viewport.zoom);
      }
    }

    ctx.restore();
  }

  private renderBusIndicator(
    ctx: CanvasRenderingContext2D,
    net: string,
    objects: SceneObject[],
    zoom: number
  ): void {
    // Calculate bounding box of bus
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const object of objects) {
      minX = Math.min(minX, object.position.x);
      minY = Math.min(minY, object.position.y);
      maxX = Math.max(maxX, object.position.x);
      maxY = Math.max(maxY, object.position.y);
    }

    const centerX = (minX + maxX) / 2;

    // Render bus indicator
    ctx.fillStyle = 'rgba(59, 130, 246, 0.2)';
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.6)';
    ctx.lineWidth = 2 / zoom;

    ctx.beginPath();
    ctx.roundRect(
      minX - 5 / zoom,
      minY - 5 / zoom,
      maxX - minX + 10 / zoom,
      maxY - minY + 10 / zoom,
      4 / zoom
    );
    ctx.fill();
    ctx.stroke();

    // Render bus label
    ctx.fillStyle = '#3b82f6';
    ctx.font = `${10 / zoom}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`BUS: ${net}`, centerX, minY - 15 / zoom);
  }

  private startAnimationLoop(): void {
    const animate = () => {
      this.update();
      this.animationFrame = requestAnimationFrame(animate);
    };
    this.animationFrame = requestAnimationFrame(animate);
  }

  private update(): void {
    const now = Date.now();
    const delta = now - this.lastUpdateTime;

    if (delta < this.updateInterval) return;

    // Decay activity levels
    for (const [, state] of Array.from(this.signalStates)) {
      state.activity = Math.max(0, state.activity - 0.01);
      state.propagationProgress = (state.propagationProgress + 0.02) % 1;
    }

    // Remove stale states
    for (const [objectId, state] of Array.from(this.signalStates)) {
      if (now - state.lastUpdate > 5000) {
        this.signalStates.delete(objectId);
      }
    }

    this.lastUpdateTime = now;
  }

  stopAnimation(): void {
    if (this.animationFrame !== null) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }
  }

  clear(): void {
    this.stopAnimation();
    this.signalStates.clear();
    this.currentFlows.clear();
    this.logicStates.clear();
    this.activeNets.clear();
  }
}
