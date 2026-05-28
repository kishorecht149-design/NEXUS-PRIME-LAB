'use client';

import { type Point } from '../store/canvasStore';
import { ObjectType, SceneGraph, type SceneObject, type Trace, type Via } from './SceneGraph';
import { ViewportInteractionBridge } from '../runtime/ViewportInteractionBridge';

export enum RoutingMode {
  ORTHOGONAL = 'orthogonal',
  FORTY_FIVE = 'forty_five',
  FREE = 'free',
}

export enum PCBInteractionMode {
  SELECT = 'select',
  ROUTE_TRACE = 'route_trace',
  PLACE_VIA = 'place_via',
  MOVE_TRACE = 'move_trace',
  EDIT_SEGMENT = 'edit_segment',
  DELETE = 'delete',
  MEASURE = 'measure',
}

export interface PCBInteractionState {
  mode: PCBInteractionMode;
  routingMode: RoutingMode;
  activeLayer: string;
  activeTrace: Trace | null;
  activeVia: Via | null;
  hoverObject: SceneObject | null;
  routingStart: Point | null;
  routingPoints: Point[];
  selectedSegments: number[];
  snapEnabled: boolean;
  snapSize: number;
  traceWidth: number;
  viaRadius: number;
  viaDrillRadius: number;
}

export interface RoutingConstraints {
  minTraceWidth: number;
  maxTraceWidth: number;
  minViaRadius: number;
  maxViaRadius: number;
  minClearance: number;
  preferredRoutingAngle: number;
  allow45Degree: boolean;
  allow90Degree: boolean;
}

export interface DRCViolation {
  id: string;
  type: 'clearance' | 'overlap' | 'width' | 'unrouted' | 'keepout' | 'via' | 'disconnected';
  objectId: string;
  position: Point;
  severity: 'error' | 'warning' | 'info';
  message: string;
}

export class PCBInteraction {
  private sceneGraph: SceneGraph;
  private runtimeBridge: ViewportInteractionBridge | null;
  private state: PCBInteractionState;
  private constraints: RoutingConstraints;
  private violations: DRCViolation[] = [];
  private history: SceneObject[][] = [];
  private historyIndex: number = -1;
  private maxHistorySize: number = 100;

  constructor(sceneGraph: SceneGraph, runtimeBridge: ViewportInteractionBridge | null = null) {
    this.sceneGraph = sceneGraph;
    this.runtimeBridge = runtimeBridge;
    this.state = {
      mode: PCBInteractionMode.SELECT,
      routingMode: RoutingMode.ORTHOGONAL,
      activeLayer: 'top-copper',
      activeTrace: null,
      activeVia: null,
      hoverObject: null,
      routingStart: null,
      routingPoints: [],
      selectedSegments: [],
      snapEnabled: true,
      snapSize: 0.1, // mm
      traceWidth: 0.25, // mm
      viaRadius: 0.3, // mm
      viaDrillRadius: 0.15, // mm
    };
    this.constraints = {
      minTraceWidth: 0.1,
      maxTraceWidth: 2.0,
      minViaRadius: 0.15,
      maxViaRadius: 1.0,
      minClearance: 0.15,
      preferredRoutingAngle: 45,
      allow45Degree: true,
      allow90Degree: true,
    };
  }

  getState(): PCBInteractionState {
    return { ...this.state };
  }

  setMode(mode: PCBInteractionMode): void {
    this.state.mode = mode;
    this.state.routingPoints = [];
    this.state.routingStart = null;
    this.state.activeTrace = null;
    this.state.selectedSegments = [];
  }

  setRoutingMode(mode: RoutingMode): void {
    this.state.routingMode = mode;
  }

  setActiveLayer(layer: string): void {
    this.state.activeLayer = layer;
  }

  setTraceWidth(width: number): void {
    this.state.traceWidth = Math.max(
      this.constraints.minTraceWidth,
      Math.min(this.constraints.maxTraceWidth, width)
    );
  }

  setViaRadius(radius: number): void {
    this.state.viaRadius = Math.max(
      this.constraints.minViaRadius,
      Math.min(this.constraints.maxViaRadius, radius)
    );
  }

  handleClick(point: Point): void {
    const snappedPoint = this.state.snapEnabled ? this.snapToGrid(point) : point;

    switch (this.state.mode) {
      case PCBInteractionMode.SELECT:
        this.handleSelectClick(point);
        break;
      case PCBInteractionMode.ROUTE_TRACE:
        this.handleRouteTraceClick(snappedPoint);
        break;
      case PCBInteractionMode.PLACE_VIA:
        this.handlePlaceViaClick(snappedPoint);
        break;
    }
  }

  handleDragStart(point: Point): void {
    const snappedPoint = this.state.snapEnabled ? this.snapToGrid(point) : point;
    this.state.routingStart = snappedPoint;

    if (this.state.mode === PCBInteractionMode.ROUTE_TRACE) {
      this.state.routingPoints = [snappedPoint];
    }
  }

  handleDragMove(point: Point): void {
    const snappedPoint = this.state.snapEnabled ? this.snapToGrid(point) : point;

    if (this.state.mode === PCBInteractionMode.ROUTE_TRACE && this.state.routingStart) {
      this.state.routingPoints = this.calculateRoutePoints(this.state.routingStart, snappedPoint);
    }
  }

  handleDragEnd(): void {
    if (
      this.state.mode === PCBInteractionMode.ROUTE_TRACE &&
      this.state.routingPoints.length >= 2
    ) {
      this.createTraceFromRouting();
    }

    this.state.routingStart = null;
    this.state.routingPoints = [];
  }

  private handleSelectClick(point: Point): void {
    const objects = this.sceneGraph.getObjectsAtPoint(point, 5);
    if (objects.length > 0) {
      const object = objects[0];
      if (!object) return;
      if (!object.selected) {
        this.sceneGraph.clearSelection();
        this.sceneGraph.selectObject(object.id, true);
      } else {
        this.sceneGraph.selectObject(object.id, false);
      }
      if (this.runtimeBridge) {
        void this.runtimeBridge.syncSelection(
          'pcb',
          this.sceneGraph.getSelectedObjects().map((item) => item.id),
        );
      }
    } else {
      this.sceneGraph.clearSelection();
      if (this.runtimeBridge) {
        void this.runtimeBridge.syncSelection('pcb', []);
      }
    }
  }

  private handleRouteTraceClick(point: Point): void {
    if (!this.state.routingStart) {
      this.state.routingStart = point;
      this.state.routingPoints = [point];
    } else {
      this.state.routingPoints = this.calculateRoutePoints(this.state.routingStart, point);
      if (this.state.routingPoints.length >= 2) {
        this.createTraceFromRouting();
        this.state.routingStart = point;
        this.state.routingPoints = [point];
      }
    }
  }

  private handlePlaceViaClick(point: Point): void {
    if (this.runtimeBridge) {
      void this.runtimeBridge.placePcbVia({
        id: `via-${Date.now()}`,
        net: 'UNASSIGNED',
        x: point.x,
        y: point.y,
        drillMm: this.state.viaDrillRadius * 2,
        diameterMm: this.state.viaRadius * 2,
        layers: ['top-copper', 'bottom-copper'],
      });
      return;
    }

    const via: Via = {
      id: `via-${Date.now()}`,
      type: ObjectType.VIA,
      position: point,
      rotation: 0,
      selected: false,
      visible: true,
      locked: false,
      layer: this.state.activeLayer,
      properties: {},
      radius: this.state.viaRadius,
      drillRadius: this.state.viaDrillRadius,
      layers: ['top-copper', 'bottom-copper'],
    };

    this.sceneGraph.addObject(via);
    this.saveHistory();
    this.runDRC();
  }

  private createTraceFromRouting(): void {
    if (this.state.routingPoints.length < 2) return;

    if (this.runtimeBridge) {
      void this.runtimeBridge.createPcbTrace({
        id: `trace-${Date.now()}`,
        net: 'UNASSIGNED',
        layer: this.state.activeLayer,
        widthMm: this.state.traceWidth,
        points: [...this.state.routingPoints],
      });
      return;
    }

    const trace: Trace = {
      id: `trace-${Date.now()}`,
      type: ObjectType.TRACE,
      position: this.state.routingPoints[0] || { x: 0, y: 0 },
      rotation: 0,
      selected: false,
      visible: true,
      locked: false,
      layer: this.state.activeLayer,
      properties: {},
      points: [...this.state.routingPoints],
      width: this.state.traceWidth,
      net: '',
    };

    this.sceneGraph.addObject(trace);
    this.saveHistory();
    this.runDRC();
  }

  private calculateRoutePoints(start: Point, end: Point): Point[] {
    const points: Point[] = [start];

    switch (this.state.routingMode) {
      case RoutingMode.ORTHOGONAL:
        points.push({ x: end.x, y: start.y });
        points.push(end);
        break;
      case RoutingMode.FORTY_FIVE:
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx);
        const snappedAngle = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);

        const midX = start.x + (distance / 2) * Math.cos(snappedAngle);
        const midY = start.y + (distance / 2) * Math.sin(snappedAngle);

        points.push({ x: midX, y: midY });
        points.push(end);
        break;
      case RoutingMode.FREE:
        points.push(end);
        break;
    }

    return points;
  }

  deleteSelectedTraces(): void {
    const selected = this.sceneGraph.getSelectedObjects();
    if (this.runtimeBridge) {
      for (const object of selected) {
        if (object.type === ObjectType.TRACE || object.type === ObjectType.VIA) {
          void this.runtimeBridge.deletePcbEntity(object.id);
        }
      }
      return;
    }
    for (const object of selected) {
      if (object.type === ObjectType.TRACE || object.type === ObjectType.VIA) {
        this.sceneGraph.removeObject(object.id);
      }
    }
    this.saveHistory();
    this.runDRC();
  }

  splitTrace(traceId: string, splitIndex: number): void {
    const trace = this.sceneGraph.getObject(traceId) as Trace;
    if (!trace || trace.points.length < 2) return;

    if (splitIndex <= 0 || splitIndex >= trace.points.length - 1) return;

    const points1 = trace.points.slice(0, splitIndex + 1);
    const points2 = trace.points.slice(splitIndex);

    if (this.runtimeBridge) {
      void this.runtimeBridge.deletePcbEntity(traceId);
      void this.runtimeBridge.createPcbTrace({
        id: `trace-${Date.now()}-1`,
        net: trace.net,
        layer: trace.layer,
        widthMm: trace.width,
        points: points1,
      });
      void this.runtimeBridge.createPcbTrace({
        id: `trace-${Date.now()}-2`,
        net: trace.net,
        layer: trace.layer,
        widthMm: trace.width,
        points: points2,
      });
      return;
    }

    this.sceneGraph.removeObject(traceId);

    const trace1: Trace = {
      ...trace,
      id: `trace-${Date.now()}-1`,
      points: points1,
    };

    const trace2: Trace = {
      ...trace,
      id: `trace-${Date.now()}-2`,
      points: points2,
    };

    this.sceneGraph.addObject(trace1);
    this.sceneGraph.addObject(trace2);
    this.saveHistory();
  }

  moveTrace(traceId: string, delta: Point): void {
    const trace = this.sceneGraph.getObject(traceId) as Trace;
    if (!trace) return;

    const newPoints = trace.points.map((p) => ({
      x: p.x + delta.x,
      y: p.y + delta.y,
    }));

    if (this.runtimeBridge) {
      void this.runtimeBridge.updatePcbTrace(traceId, newPoints);
      return;
    }

    this.sceneGraph.updateObject(traceId, { points: newPoints } as Partial<SceneObject>);
  }

  editTraceSegment(traceId: string, segmentIndex: number, newPoint: Point): void {
    const trace = this.sceneGraph.getObject(traceId) as Trace;
    if (!trace || segmentIndex < 0 || segmentIndex >= trace.points.length) return;

    const newPoints = [...trace.points];
    newPoints[segmentIndex] = newPoint;

    if (this.runtimeBridge) {
      void this.runtimeBridge.updatePcbTrace(traceId, newPoints);
      return;
    }

    this.sceneGraph.updateObject(traceId, { points: newPoints } as Partial<SceneObject>);
  }

  undo(): void {
    if (this.runtimeBridge) {
      void this.runtimeBridge.undo();
      return;
    }
    if (this.historyIndex > 0) {
      this.historyIndex--;
      const state = this.history[this.historyIndex];
      if (state) {
        this.restoreState(state);
      }
    }
  }

  redo(): void {
    if (this.runtimeBridge) {
      void this.runtimeBridge.redo();
      return;
    }
    if (this.historyIndex < this.history.length - 1) {
      this.historyIndex++;
      const state = this.history[this.historyIndex];
      if (state) {
        this.restoreState(state);
      }
    }
  }

  private saveHistory(): void {
    const currentState = this.sceneGraph.getAllObjects();

    if (this.historyIndex < this.history.length - 1) {
      this.history = this.history.slice(0, this.historyIndex + 1);
    }

    this.history.push(currentState);
    this.historyIndex++;

    if (this.history.length > this.maxHistorySize) {
      this.history.shift();
      this.historyIndex--;
    }
  }

  private restoreState(objects: SceneObject[]): void {
    this.sceneGraph.clearSelection();

    const currentObjects = this.sceneGraph.getAllObjects();
    for (const obj of currentObjects) {
      this.sceneGraph.removeObject(obj.id);
    }

    for (const obj of objects) {
      this.sceneGraph.addObject({ ...obj });
    }
  }

  private snapToGrid(point: Point): Point {
    return {
      x: Math.round(point.x / this.state.snapSize) * this.state.snapSize,
      y: Math.round(point.y / this.state.snapSize) * this.state.snapSize,
    };
  }

  private runDRC(): void {
    this.violations = [];

    // Check clearance violations
    const traces = this.sceneGraph.getObjectsByType(ObjectType.TRACE);
    const vias = this.sceneGraph.getObjectsByType(ObjectType.VIA);

    for (const trace of traces) {
      this.checkTraceClearance(trace as Trace, traces);
    }

    for (const via of vias) {
      this.checkViaClearance(via as Via, vias);
    }
  }

  private checkTraceClearance(trace: Trace, traces: SceneObject[]): void {
    for (const other of traces) {
      if (other.id === trace.id) continue;

      const otherTrace = other as Trace;
      if (trace.layer !== otherTrace.layer) continue;

      const minDistance = this.constraints.minClearance + trace.width / 2 + otherTrace.width / 2;

      for (let i = 0; i < trace.points.length - 1; i++) {
        for (let j = 0; j < otherTrace.points.length - 1; j++) {
          const p1 = trace.points[i];
          const p2 = trace.points[i + 1];
          const p3 = otherTrace.points[j];
          const p4 = otherTrace.points[j + 1];

          if (!p1 || !p2 || !p3 || !p4) continue;

          const distance = this.segmentDistance(p1, p2, p3, p4);

          if (distance < minDistance) {
            this.violations.push({
              id: `violation-${Date.now()}`,
              type: 'clearance',
              objectId: trace.id,
              position: p1,
              severity: 'error',
              message: `Clearance violation: ${distance.toFixed(3)}mm < ${minDistance.toFixed(3)}mm`,
            });
          }
        }
      }
    }
  }

  private checkViaClearance(via: Via, vias: SceneObject[]): void {
    for (const other of vias) {
      if (other.id === via.id) continue;

      const otherVia = other as Via;
      const distance = Math.sqrt(
        Math.pow(via.position.x - otherVia.position.x, 2) +
          Math.pow(via.position.y - otherVia.position.y, 2)
      );

      const minDistance = this.constraints.minClearance + via.radius + otherVia.radius;

      if (distance < minDistance) {
        this.violations.push({
          id: `violation-${Date.now()}`,
          type: 'clearance',
          objectId: via.id,
          position: via.position,
          severity: 'error',
          message: `Via clearance violation: ${distance.toFixed(3)}mm < ${minDistance.toFixed(3)}mm`,
        });
      }
    }
  }

  private segmentDistance(p1: Point, p2: Point, p3: Point, p4: Point): number {
    // Simplified segment-to-segment distance calculation
    // In a real implementation, this would use proper line segment intersection math
    const mid1 = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    const mid2 = { x: (p3.x + p4.x) / 2, y: (p3.y + p4.y) / 2 };

    return Math.sqrt(Math.pow(mid1.x - mid2.x, 2) + Math.pow(mid1.y - mid2.y, 2));
  }

  getViolations(): DRCViolation[] {
    return [...this.violations];
  }

  getRoutingPreview(): Point[] | null {
    if (this.state.mode === PCBInteractionMode.ROUTE_TRACE && this.state.routingPoints.length > 0) {
      return this.state.routingPoints;
    }
    return null;
  }

  findNearestPad(point: Point, maxDistance: number = 5): SceneObject | null {
    const pads = this.sceneGraph.getObjectsByType(ObjectType.PAD);
    let nearestPad: SceneObject | null = null;
    let minDistance = maxDistance;

    for (const pad of pads) {
      const padPosition = pad.position;
      const distance = Math.sqrt(
        Math.pow(point.x - padPosition.x, 2) + Math.pow(point.y - padPosition.y, 2)
      );

      if (distance < minDistance) {
        minDistance = distance;
        nearestPad = pad;
      }
    }

    return nearestPad;
  }

  findNearestVia(point: Point, maxDistance: number = 5): SceneObject | null {
    const vias = this.sceneGraph.getObjectsByType(ObjectType.VIA);
    let nearestVia: SceneObject | null = null;
    let minDistance = maxDistance;

    for (const via of vias) {
      const viaPosition = via.position;
      const distance = Math.sqrt(
        Math.pow(point.x - viaPosition.x, 2) + Math.pow(point.y - viaPosition.y, 2)
      );

      if (distance < minDistance) {
        minDistance = distance;
        nearestVia = via;
      }
    }

    return nearestVia;
  }

  snapToNearestObject(point: Point): Point {
    const nearestPad = this.findNearestPad(point);
    const nearestVia = this.findNearestVia(point);

    if (nearestPad && nearestVia) {
      const padDist = Math.sqrt(
        Math.pow(point.x - nearestPad.position.x, 2) + Math.pow(point.y - nearestPad.position.y, 2)
      );
      const viaDist = Math.sqrt(
        Math.pow(point.x - nearestVia.position.x, 2) + Math.pow(point.y - nearestVia.position.y, 2)
      );

      return padDist < viaDist ? nearestPad.position : nearestVia.position;
    }

    return nearestPad ? nearestPad.position : nearestVia ? nearestVia.position : point;
  }

  calculateTraceLength(trace: Trace): number {
    let length = 0;
    for (let i = 0; i < trace.points.length - 1; i++) {
      const p1 = trace.points[i];
      const p2 = trace.points[i + 1];
      if (!p1 || !p2) continue;

      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      length += Math.sqrt(dx * dx + dy * dy);
    }
    return length;
  }

  getSelectedTraces(): Trace[] {
    const selected = this.sceneGraph.getSelectedObjects();
    return selected.filter((obj) => obj.type === ObjectType.TRACE) as Trace[];
  }

  getSelectedVias(): Via[] {
    const selected = this.sceneGraph.getSelectedObjects();
    return selected.filter((obj) => obj.type === ObjectType.VIA) as Via[];
  }
}
