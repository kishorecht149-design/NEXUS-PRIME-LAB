'use client';

import { DRCVisualization } from '../canvas/DRCVisualization';
import { PCBGeometrySystem } from '../canvas/PCBGeometrySystem';
import { PCBInteraction } from '../canvas/PCBInteraction';
import { RenderingOptimizer } from '../canvas/RenderingOptimizer';
import { SceneGraph } from '../canvas/SceneGraph';
import { type Viewport } from '../store/canvasStore';

export interface TelemetryData {
  timestamp: number;
  signals: SignalData[];
  metrics: MetricData[];
  events: RuntimeEvent[];
}

export interface SignalData {
  id: string;
  name: string;
  value: number;
  unit: string;
  state: 'high' | 'low' | 'rising' | 'falling' | 'unknown';
  net: string;
  timestamp: number;
}

export interface MetricData {
  id: string;
  name: string;
  value: number;
  min: number;
  max: number;
  threshold: number;
  timestamp: number;
}

export interface RuntimeEvent {
  id: string;
  type: 'simulation' | 'drc' | 'erc' | 'routing' | 'telemetry' | 'error';
  severity: 'info' | 'warning' | 'error';
  message: string;
  timestamp: number;
  objectId?: string;
}

export interface SimulationState {
  running: boolean;
  time: number;
  speed: number;
  paused: boolean;
  step: number;
}

export interface RuntimeState {
  simulation: SimulationState;
  telemetry: TelemetryData | null;
  drcActive: boolean;
  ercActive: boolean;
  routingActive: boolean;
  lastUpdate: number;
}

export class RuntimeIntegration {
  private sceneGraph: SceneGraph;
  private pcbInteraction: PCBInteraction;
  private geometrySystem: PCBGeometrySystem;
  private drcVisualization: DRCVisualization;
  private renderingOptimizer: RenderingOptimizer;

  private state: RuntimeState;
  private eventQueue: RuntimeEvent[] = [];
  private updateInterval: number = 16; // ~60 FPS
  private lastUpdateTime: number = 0;
  private updateTimer: number | null = null;

  private telemetryCallbacks: Set<(data: TelemetryData) => void> = new Set();
  private simulationCallbacks: Set<(state: SimulationState) => void> = new Set();
  private eventCallbacks: Set<(event: RuntimeEvent) => void> = new Set();

  constructor(
    sceneGraph: SceneGraph,
    pcbInteraction: PCBInteraction,
    geometrySystem: PCBGeometrySystem,
    drcVisualization: DRCVisualization,
    renderingOptimizer: RenderingOptimizer
  ) {
    this.sceneGraph = sceneGraph;
    this.pcbInteraction = pcbInteraction;
    this.geometrySystem = geometrySystem;
    this.drcVisualization = drcVisualization;
    this.renderingOptimizer = renderingOptimizer;

    this.state = {
      simulation: {
        running: false,
        time: 0,
        speed: 1.0,
        paused: false,
        step: 0,
      },
      telemetry: null,
      drcActive: false,
      ercActive: false,
      routingActive: false,
      lastUpdate: Date.now(),
    };
  }

  getState(): RuntimeState {
    return { ...this.state };
  }

  startSimulation(): void {
    this.state.simulation.running = true;
    this.state.simulation.paused = false;
    this.startUpdateLoop();
    this.notifySimulationCallbacks();
  }

  stopSimulation(): void {
    this.state.simulation.running = false;
    this.stopUpdateLoop();
    this.notifySimulationCallbacks();
  }

  pauseSimulation(): void {
    this.state.simulation.paused = true;
    this.notifySimulationCallbacks();
  }

  resumeSimulation(): void {
    this.state.simulation.paused = false;
    this.notifySimulationCallbacks();
  }

  setSimulationSpeed(speed: number): void {
    this.state.simulation.speed = Math.max(0.1, Math.min(10, speed));
    this.notifySimulationCallbacks();
  }

  stepSimulation(): void {
    if (!this.state.simulation.running) {
      this.state.simulation.running = true;
    }
    this.state.simulation.step++;
    this.state.simulation.time += this.state.simulation.speed;
    this.notifySimulationCallbacks();
  }

  resetSimulation(): void {
    this.state.simulation.time = 0;
    this.state.simulation.step = 0;
    this.state.simulation.paused = false;
    this.notifySimulationCallbacks();
  }

  updateTelemetry(data: TelemetryData): void {
    this.state.telemetry = data;
    this.state.lastUpdate = Date.now();

    // Update DRC violations based on telemetry
    this.processTelemetryForDRC(data);

    // Notify callbacks
    for (const callback of Array.from(this.telemetryCallbacks)) {
      callback(data);
    }
  }

  private processTelemetryForDRC(data: TelemetryData): void {
    // Process signal data to identify active nets
    const activeNets = new Set(data.signals.map((s) => s.net));

    // Update scene graph objects with runtime state
    const objects = this.sceneGraph.getAllObjects();
    for (const object of objects) {
      if (object.type === 'trace' || object.type === 'wire') {
        const net = (object as any).net;
        if (net && activeNets.has(net)) {
          // Mark object as active
          (object as any).runtimeActive = true;
        } else {
          (object as any).runtimeActive = false;
        }
      }
    }
  }

  activateDRC(): void {
    this.state.drcActive = true;
    this.runDRC();
  }

  deactivateDRC(): void {
    this.state.drcActive = false;
  }

  activateERC(): void {
    this.state.ercActive = true;
    this.runERC();
  }

  deactivateERC(): void {
    this.state.ercActive = false;
  }

  activateRouting(): void {
    this.state.routingActive = true;
  }

  deactivateRouting(): void {
    this.state.routingActive = false;
  }

  private runDRC(): void {
    if (!this.state.drcActive) return;

    const violations = this.pcbInteraction.getViolations();
    this.drcVisualization.setViolations(violations);
  }

  private runERC(): void {
    if (!this.state.ercActive) return;
    // ERC implementation would go here
  }

  addRuntimeEvent(event: RuntimeEvent): void {
    this.eventQueue.push(event);

    // Notify callbacks
    for (const callback of Array.from(this.eventCallbacks)) {
      callback(event);
    }
  }

  getEventQueue(): RuntimeEvent[] {
    return [...this.eventQueue];
  }

  clearEventQueue(): void {
    this.eventQueue = [];
  }

  onTelemetry(callback: (data: TelemetryData) => void): () => void {
    this.telemetryCallbacks.add(callback);
    return () => this.telemetryCallbacks.delete(callback);
  }

  onSimulation(callback: (state: SimulationState) => void): () => void {
    this.simulationCallbacks.add(callback);
    return () => this.simulationCallbacks.delete(callback);
  }

  onEvent(callback: (event: RuntimeEvent) => void): () => void {
    this.eventCallbacks.add(callback);
    return () => this.eventCallbacks.delete(callback);
  }

  private notifySimulationCallbacks(): void {
    for (const callback of Array.from(this.simulationCallbacks)) {
      callback(this.state.simulation);
    }
  }

  private startUpdateLoop(): void {
    if (this.updateTimer !== null) return;

    const update = () => {
      if (!this.state.simulation.running || this.state.simulation.paused) {
        this.stopUpdateLoop();
        return;
      }

      this.update();
      this.updateTimer = requestAnimationFrame(update);
    };

    this.updateTimer = requestAnimationFrame(update);
  }

  private stopUpdateLoop(): void {
    if (this.updateTimer !== null) {
      cancelAnimationFrame(this.updateTimer);
      this.updateTimer = null;
    }
  }

  private update(): void {
    const now = Date.now();
    const delta = now - this.lastUpdateTime;

    if (delta < this.updateInterval) return;

    this.state.simulation.time += this.state.simulation.speed * (delta / 1000);
    this.state.simulation.step++;
    this.state.lastUpdate = now;

    // Update geometry system spatial index
    this.geometrySystem.rebuildSpatialIndex();

    // Update DRC if active
    if (this.state.drcActive) {
      this.runDRC();
    }

    // Update rendering optimizer
    this.renderingOptimizer.updateRenderTime();

    // Notify simulation callbacks
    this.notifySimulationCallbacks();
  }

  syncSelection(_source: 'schematic' | 'pcb', objectIds: string[]): void {
    // Synchronize selection between schematic and PCB
    for (const objectId of objectIds) {
      this.sceneGraph.selectObject(objectId, true);
    }

    // Trigger viewport update
    this.triggerViewportUpdate();
  }

  syncTelemetryToNets(telemetryData: TelemetryData): void {
    // Synchronize telemetry to active nets in the scene graph
    const activeNets = new Set(telemetryData.signals.map((s) => s.net));

    const objects = this.sceneGraph.getAllObjects();
    for (const object of objects) {
      if (object.type === 'trace' || object.type === 'wire') {
        const net = (object as any).net;
        if (net && activeNets.has(net)) {
          (object as any).runtimeActive = true;
        } else {
          (object as any).runtimeActive = false;
        }
      }
    }
  }

  syncSimulationToMarkers(_simulationState: SimulationState): void {
    // Synchronize simulation state to engineering markers
    // This would update visualization overlays based on simulation state
  }

  syncRoutingToDRC(_routingState: any): void {
    // Synchronize routing state to DRC overlays
    if (this.state.routingActive) {
      this.runDRC();
    }
  }

  private triggerViewportUpdate(): void {
    // Trigger viewport update through rendering optimizer
    const viewport = this.getCurrentViewport();
    if (viewport) {
      this.renderingOptimizer.invalidateRegion({
        x: 0,
        y: 0,
        width: window.innerWidth,
        height: window.innerHeight,
      });
    }
  }

  private getCurrentViewport(): Viewport | null {
    // This would get the current viewport from the canvas store
    // For now, return null as placeholder
    return null;
  }

  getRuntimeDiagnostics(): {
    simulationActive: boolean;
    drcActive: boolean;
    ercActive: boolean;
    routingActive: boolean;
    eventQueueSize: number;
    lastUpdate: number;
    fps: number;
  } {
    return {
      simulationActive: this.state.simulation.running,
      drcActive: this.state.drcActive,
      ercActive: this.state.ercActive,
      routingActive: this.state.routingActive,
      eventQueueSize: this.eventQueue.length,
      lastUpdate: this.state.lastUpdate,
      fps: this.renderingOptimizer.getCurrentFps(),
    };
  }

  dispose(): void {
    this.stopUpdateLoop();
    this.telemetryCallbacks.clear();
    this.simulationCallbacks.clear();
    this.eventCallbacks.clear();
    this.eventQueue = [];
  }
}
