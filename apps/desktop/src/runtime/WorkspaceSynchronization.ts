'use client';

import { DRCVisualization } from '../canvas/DRCVisualization';
import { SceneGraph, type SceneObject } from '../canvas/SceneGraph';
import { type TelemetryData } from './RuntimeIntegration';

export interface SynchronizationState {
  schematicSelection: Set<string>;
  pcbSelection: Set<string>;
  activeNets: Set<string>;
  waveformLinkedSignals: Set<string>;
  simulationMarkers: Set<string>;
  runtimeDiagnostics: Set<string>;
  routingState: any;
}

export class WorkspaceSynchronization {
  private sceneGraph: SceneGraph;
  private drcVisualization: DRCVisualization;

  private syncState: SynchronizationState;
  private syncCallbacks: Map<string, Set<() => void>> = new Map();

  constructor(sceneGraph: SceneGraph, drcVisualization: DRCVisualization) {
    this.sceneGraph = sceneGraph;
    this.drcVisualization = drcVisualization;

    this.syncState = {
      schematicSelection: new Set(),
      pcbSelection: new Set(),
      activeNets: new Set(),
      waveformLinkedSignals: new Set(),
      simulationMarkers: new Set(),
      runtimeDiagnostics: new Set(),
      routingState: null,
    };
  }

  // Schematic ↔ PCB Selection Synchronization
  syncSchematicSelection(objectIds: string[]): void {
    this.syncState.schematicSelection = new Set(objectIds);

    // Sync to PCB
    for (const objectId of objectIds) {
      this.sceneGraph.selectObject(objectId, true);
    }

    this.notifySync('schematic-selection');
  }

  syncPCBSelection(objectIds: string[]): void {
    this.syncState.pcbSelection = new Set(objectIds);

    // Sync to schematic
    for (const objectId of objectIds) {
      this.sceneGraph.selectObject(objectId, true);
    }

    this.notifySync('pcb-selection');
  }

  syncSelectionBidirectional(objectIds: string[], source: 'schematic' | 'pcb'): void {
    if (source === 'schematic') {
      this.syncSchematicSelection(objectIds);
    } else {
      this.syncPCBSelection(objectIds);
    }
  }

  // Telemetry ↔ Active Nets Synchronization
  syncTelemetryToActiveNets(telemetryData: TelemetryData): void {
    const activeNets = new Set(telemetryData.signals.map((s) => s.net));
    this.syncState.activeNets = activeNets;

    // Update scene graph objects with active net status
    const objects = this.sceneGraph.getAllObjects();
    for (const object of objects) {
      if (object.type === 'trace' || object.type === 'wire') {
        const net = (object as any).net;
        (object as any).runtimeActive = activeNets.has(net);
      }
    }

    this.notifySync('telemetry-active-nets');
  }

  syncActiveNetsToTelemetry(activeNets: Set<string>): void {
    this.syncState.activeNets = activeNets;
    this.notifySync('active-nets-telemetry');
  }

  // Waveform ↔ Signal Overlay Synchronization
  syncWaveformToSignalOverlays(signalIds: string[]): void {
    this.syncState.waveformLinkedSignals = new Set(signalIds);

    // Update signal overlay visualization
    const objects = this.sceneGraph.getAllObjects();
    for (const object of objects) {
      if (object.type === 'trace' || object.type === 'wire') {
        const net = (object as any).net;
        (object as any).waveformLinked = signalIds.includes(net);
      }
    }

    this.notifySync('waveform-signal-overlays');
  }

  syncSignalOverlaysToWaveform(signalIds: string[]): void {
    this.syncState.waveformLinkedSignals = new Set(signalIds);
    this.notifySync('signal-overlays-waveform');
  }

  // Simulation ↔ Engineering Markers Synchronization
  syncSimulationToMarkers(markerIds: string[]): void {
    this.syncState.simulationMarkers = new Set(markerIds);

    // Update engineering markers in scene graph
    for (const markerId of markerIds) {
      const object = this.sceneGraph.getObject(markerId);
      if (object) {
        (object as any).simulationActive = true;
      }
    }

    this.notifySync('simulation-markers');
  }

  syncMarkersToSimulation(markerIds: string[]): void {
    this.syncState.simulationMarkers = new Set(markerIds);
    this.notifySync('markers-simulation');
  }

  // Runtime Diagnostics ↔ Inspectors Synchronization
  syncRuntimeDiagnosticsToInspectors(diagnosticIds: string[]): void {
    this.syncState.runtimeDiagnostics = new Set(diagnosticIds);

    // Update inspector panels with diagnostic data
    for (const diagnosticId of diagnosticIds) {
      const object = this.sceneGraph.getObject(diagnosticId);
      if (object) {
        (object as any).hasDiagnostic = true;
      }
    }

    this.notifySync('runtime-diagnostics-inspectors');
  }

  syncInspectorsToRuntimeDiagnostics(diagnosticIds: string[]): void {
    this.syncState.runtimeDiagnostics = new Set(diagnosticIds);
    this.notifySync('inspectors-runtime-diagnostics');
  }

  // Routing State ↔ DRC Overlays Synchronization
  syncRoutingStateToDRC(routingState: any): void {
    this.syncState.routingState = routingState;

    // Update DRC overlays based on routing state
    if (routingState && routingState.active) {
      // DRC violations are managed externally
    }

    this.notifySync('routing-drc');
  }

  syncDRCToRoutingState(violations: any[]): void {
    this.drcVisualization.setViolations(violations);
    this.notifySync('drc-routing');
  }

  // Cross-Panel Synchronization
  syncAllPanels(): void {
    // Trigger synchronization across all panels
    this.notifySync('all-panels');
  }

  syncPanel(panelId: string, _data: any): void {
    // Sync specific panel data
    this.notifySync(`panel-${panelId}`);
  }

  // Shared Engineering State
  getSharedState(): SynchronizationState {
    return {
      schematicSelection: new Set(this.syncState.schematicSelection),
      pcbSelection: new Set(this.syncState.pcbSelection),
      activeNets: new Set(this.syncState.activeNets),
      waveformLinkedSignals: new Set(this.syncState.waveformLinkedSignals),
      simulationMarkers: new Set(this.syncState.simulationMarkers),
      runtimeDiagnostics: new Set(this.syncState.runtimeDiagnostics),
      routingState: this.syncState.routingState,
    };
  }

  setSharedState(state: Partial<SynchronizationState>): void {
    if (state.schematicSelection) {
      this.syncState.schematicSelection = new Set(state.schematicSelection);
    }
    if (state.pcbSelection) {
      this.syncState.pcbSelection = new Set(state.pcbSelection);
    }
    if (state.activeNets) {
      this.syncState.activeNets = new Set(state.activeNets);
    }
    if (state.waveformLinkedSignals) {
      this.syncState.waveformLinkedSignals = new Set(state.waveformLinkedSignals);
    }
    if (state.simulationMarkers) {
      this.syncState.simulationMarkers = new Set(state.simulationMarkers);
    }
    if (state.runtimeDiagnostics) {
      this.syncState.runtimeDiagnostics = new Set(state.runtimeDiagnostics);
    }
    if (state.routingState) {
      this.syncState.routingState = state.routingState;
    }

    this.notifySync('shared-state');
  }

  // Active Object Tracking
  trackActiveObject(objectId: string): void {
    const object = this.sceneGraph.getObject(objectId);
    if (object) {
      (object as any).active = true;
    }
    this.notifySync('active-object');
  }

  untrackActiveObject(objectId: string): void {
    const object = this.sceneGraph.getObject(objectId);
    if (object) {
      (object as any).active = false;
    }
    this.notifySync('inactive-object');
  }

  getActiveObjects(): SceneObject[] {
    const objects = this.sceneGraph.getAllObjects();
    return objects.filter((obj) => (obj as any).active);
  }

  // Engineering Context Propagation
  propagateContext(context: string, data: any): void {
    // Propagate engineering context across the workspace
    const objects = this.sceneGraph.getAllObjects();
    for (const object of objects) {
      (object as any).context = context;
      (object as any).contextData = data;
    }
    this.notifySync('context-propagation');
  }

  // Viewport-Linked Diagnostics
  syncViewportToDiagnostics(_viewport: any): void {
    // Sync viewport state to diagnostic displays
    this.notifySync('viewport-diagnostics');
  }

  syncDiagnosticsToViewport(_diagnostics: any): void {
    // Sync diagnostic data to viewport overlays
    this.notifySync('diagnostics-viewport');
  }

  // Callback Registration
  onSync(eventType: string, callback: () => void): () => void {
    if (!this.syncCallbacks.has(eventType)) {
      this.syncCallbacks.set(eventType, new Set());
    }
    this.syncCallbacks.get(eventType)!.add(callback);

    return () => {
      const callbacks = this.syncCallbacks.get(eventType);
      if (callbacks) {
        callbacks.delete(callback);
      }
    };
  }

  private notifySync(eventType: string): void {
    const callbacks = this.syncCallbacks.get(eventType);
    if (callbacks) {
      for (const callback of Array.from(callbacks)) {
        callback();
      }
    }
  }

  // State Queries
  isObjectSelected(objectId: string): boolean {
    return (
      this.syncState.schematicSelection.has(objectId) || this.syncState.pcbSelection.has(objectId)
    );
  }

  isNetActive(net: string): boolean {
    return this.syncState.activeNets.has(net);
  }

  isSignalLinked(signalId: string): boolean {
    return this.syncState.waveformLinkedSignals.has(signalId);
  }

  hasSimulationMarker(objectId: string): boolean {
    return this.syncState.simulationMarkers.has(objectId);
  }

  hasRuntimeDiagnostic(objectId: string): boolean {
    return this.syncState.runtimeDiagnostics.has(objectId);
  }

  // Batch Operations
  batchSynchronize(operations: Array<{ type: string; data: any }>): void {
    for (const operation of operations) {
      switch (operation.type) {
        case 'schematic-selection':
          this.syncSchematicSelection(operation.data);
          break;
        case 'pcb-selection':
          this.syncPCBSelection(operation.data);
          break;
        case 'telemetry-active-nets':
          this.syncTelemetryToActiveNets(operation.data);
          break;
        case 'waveform-signal-overlays':
          this.syncWaveformToSignalOverlays(operation.data);
          break;
        case 'simulation-markers':
          this.syncSimulationToMarkers(operation.data);
          break;
        case 'runtime-diagnostics-inspectors':
          this.syncRuntimeDiagnosticsToInspectors(operation.data);
          break;
        case 'routing-drc':
          this.syncRoutingStateToDRC(operation.data);
          break;
      }
    }
    this.notifySync('batch-sync');
  }

  clear(): void {
    this.syncState = {
      schematicSelection: new Set(),
      pcbSelection: new Set(),
      activeNets: new Set(),
      waveformLinkedSignals: new Set(),
      simulationMarkers: new Set(),
      runtimeDiagnostics: new Set(),
      routingState: null,
    };
    this.syncCallbacks.clear();
  }

  dispose(): void {
    this.clear();
  }
}
