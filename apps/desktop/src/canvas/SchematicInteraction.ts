'use client';

import { type Point } from '../store/canvasStore';
import {
  ObjectType,
  SceneGraph,
  type Component,
  type Pin,
  type SceneObject,
  type Wire,
} from './SceneGraph';
import { ViewportInteractionBridge } from '../runtime/ViewportInteractionBridge';

export enum InteractionMode {
  SELECT = 'select',
  PLACE_COMPONENT = 'place_component',
  DRAW_WIRE = 'draw_wire',
  MOVE = 'move',
  ROTATE = 'rotate',
  DELETE = 'delete',
}

export interface InteractionState {
  mode: InteractionMode;
  activeObject: SceneObject | null;
  hoverObject: SceneObject | null;
  dragStart: Point | null;
  currentPoint: Point | null;
  wirePoints: Point[];
  selectedPins: Pin[];
}

export class SchematicInteraction {
  private sceneGraph: SceneGraph;
  private runtimeBridge: ViewportInteractionBridge | null;
  private state: InteractionState;
  private history: SceneObject[][] = [];
  private historyIndex: number = -1;
  private maxHistorySize: number = 100;

  constructor(sceneGraph: SceneGraph, runtimeBridge: ViewportInteractionBridge | null = null) {
    this.sceneGraph = sceneGraph;
    this.runtimeBridge = runtimeBridge;
    this.state = {
      mode: InteractionMode.SELECT,
      activeObject: null,
      hoverObject: null,
      dragStart: null,
      currentPoint: null,
      wirePoints: [],
      selectedPins: [],
    };
  }

  getState(): InteractionState {
    return { ...this.state };
  }

  setMode(mode: InteractionMode): void {
    this.state.mode = mode;
    this.state.activeObject = null;
    this.state.wirePoints = [];
    this.state.selectedPins = [];
  }

  setHoverObject(object: SceneObject | null): void {
    this.state.hoverObject = object;
  }

  handleClick(point: Point, snapEnabled: boolean, snapSize: number): void {
    const snappedPoint = snapEnabled ? this.snapToGrid(point, snapSize) : point;

    switch (this.state.mode) {
      case InteractionMode.SELECT:
        this.handleSelectClick(point);
        break;
      case InteractionMode.PLACE_COMPONENT:
        this.handlePlaceComponentClick(snappedPoint);
        break;
      case InteractionMode.DRAW_WIRE:
        this.handleDrawWireClick(snappedPoint);
        break;
    }
  }

  handleDragStart(point: Point, snapEnabled: boolean, snapSize: number): void {
    const snappedPoint = snapEnabled ? this.snapToGrid(point, snapSize) : point;
    this.state.dragStart = snappedPoint;
    this.state.currentPoint = snappedPoint;

    if (this.state.mode === InteractionMode.SELECT && this.state.hoverObject) {
      this.state.activeObject = this.state.hoverObject;
    }
  }

  handleDragMove(point: Point, snapEnabled: boolean, snapSize: number): void {
    const snappedPoint = snapEnabled ? this.snapToGrid(point, snapSize) : point;
    this.state.currentPoint = snappedPoint;

    if (this.state.mode === InteractionMode.SELECT && this.state.activeObject) {
      if (!this.runtimeBridge) {
        const delta = {
          x: snappedPoint.x - this.state.dragStart!.x,
          y: snappedPoint.y - this.state.dragStart!.y,
        };
        this.sceneGraph.moveObject(this.state.activeObject.id, delta);
      }
      this.state.dragStart = snappedPoint;
    } else if (this.state.mode === InteractionMode.DRAW_WIRE) {
      this.state.wirePoints.push(snappedPoint);
    }
  }

  handleDragEnd(): void {
    if (this.state.mode === InteractionMode.SELECT && this.state.activeObject) {
      if (this.runtimeBridge && this.state.currentPoint) {
        void this.runtimeBridge.transformSchematicSymbol(
          this.state.activeObject.id,
          this.state.currentPoint,
          this.state.activeObject.rotation,
        );
      } else {
        this.saveHistory();
      }
    }
    this.state.dragStart = null;
    this.state.currentPoint = null;
    this.state.activeObject = null;
  }

  private handleSelectClick(point: Point): void {
    const objects = this.sceneGraph.getObjectsAtPoint(point, 10);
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
          'schematic',
          this.sceneGraph.getSelectedObjects().map((item) => item.id),
        );
      }
    } else {
      this.sceneGraph.clearSelection();
      if (this.runtimeBridge) {
        void this.runtimeBridge.syncSelection('schematic', []);
      }
    }
  }

  private handlePlaceComponentClick(point: Point): void {
    if (this.runtimeBridge) {
      void this.runtimeBridge.placeSchematicSymbol(
        {
          id: `component-${Date.now()}`,
          symbolId: 'resistor-symbol',
          symbolName: 'RESISTOR',
          sheetPath: '/',
          pins: [
            { id: 'pin1', name: '1', pinType: 'bidirectional' },
            { id: 'pin2', name: '2', pinType: 'bidirectional' },
          ],
        },
        point,
      );
      return;
    }

    const component: Component = {
      id: `component-${Date.now()}`,
      type: ObjectType.COMPONENT,
      position: point,
      rotation: 0,
      selected: false,
      visible: true,
      locked: false,
      layer: 'schematic',
      properties: {},
      symbol: 'RESISTOR',
      pins: [
        { id: 'pin1', position: { x: -10, y: 0 }, name: '1', type: 'bidirectional' },
        { id: 'pin2', position: { x: 10, y: 0 }, name: '2', type: 'bidirectional' },
      ],
      boundingBox: { x: -15, y: -10, width: 30, height: 20 },
    };

    this.sceneGraph.addObject(component);
    this.saveHistory();
  }

  private handleDrawWireClick(point: Point): void {
    if (this.state.wirePoints.length === 0) {
      this.state.wirePoints.push(point);
    } else {
      const lastPoint = this.state.wirePoints[this.state.wirePoints.length - 1];
      if (
        lastPoint &&
        (Math.abs(point.x - lastPoint.x) > 1 || Math.abs(point.y - lastPoint.y) > 1)
      ) {
        this.state.wirePoints.push(point);
      }
    }

    if (this.state.wirePoints.length >= 2) {
      this.createWireFromPoints();
      this.state.wirePoints = [];
    }
  }

  private createWireFromPoints(): void {
    if (this.state.wirePoints.length < 2) return;

    if (this.runtimeBridge) {
      void this.runtimeBridge.createSchematicWire([...this.state.wirePoints]);
      return;
    }

    const wire: Wire = {
      id: `wire-${Date.now()}`,
      type: ObjectType.WIRE,
      position: this.state.wirePoints[0] || { x: 0, y: 0 },
      rotation: 0,
      selected: false,
      visible: true,
      locked: false,
      layer: 'schematic',
      properties: {},
      points: [...this.state.wirePoints],
      net: '',
      width: 1,
      color: '#22c55e',
    };

    this.sceneGraph.addObject(wire);
    this.saveHistory();
  }

  rotateSelectedObject(): void {
    const selected = this.sceneGraph.getSelectedObjects();
    if (selected.length === 1) {
      const object = selected[0];
      if (!object) return;
      if (this.runtimeBridge) {
        void this.runtimeBridge.rotateSchematicSymbol(object.id, (object.rotation + 90) % 360);
        return;
      }
      this.sceneGraph.updateObject(object.id, {
        rotation: (object.rotation + 90) % 360,
      });
      this.saveHistory();
    }
  }

  deleteSelectedObjects(): void {
    const selected = this.sceneGraph.getSelectedObjects();
    if (this.runtimeBridge) {
      for (const object of selected) {
        void this.runtimeBridge.deleteSchematicEntity(object.id);
      }
      return;
    }
    for (const object of selected) {
      this.sceneGraph.removeObject(object.id);
    }
    this.saveHistory();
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

    // Remove any future history if we're not at the end
    if (this.historyIndex < this.history.length - 1) {
      this.history = this.history.slice(0, this.historyIndex + 1);
    }

    this.history.push(currentState);
    this.historyIndex++;

    // Limit history size
    if (this.history.length > this.maxHistorySize) {
      this.history.shift();
      this.historyIndex--;
    }
  }

  private restoreState(objects: SceneObject[]): void {
    this.sceneGraph.clearSelection();

    // Remove all current objects
    const currentObjects = this.sceneGraph.getAllObjects();
    for (const obj of currentObjects) {
      this.sceneGraph.removeObject(obj.id);
    }

    // Restore objects from history
    for (const obj of objects) {
      this.sceneGraph.addObject({ ...obj });
    }
  }

  private snapToGrid(point: Point, snapSize: number): Point {
    return {
      x: Math.round(point.x / snapSize) * snapSize,
      y: Math.round(point.y / snapSize) * snapSize,
    };
  }

  findNearestPin(point: Point, maxDistance: number = 20): Pin | null {
    const components = this.sceneGraph.getObjectsByType(ObjectType.COMPONENT);
    let nearestPin: Pin | null = null;
    let minDistance = maxDistance;

    for (const component of components) {
      const comp = component as Component;
      for (const pin of comp.pins) {
        const pinWorldPosition = {
          x: comp.position.x + pin.position.x,
          y: comp.position.y + pin.position.y,
        };
        const distance = Math.sqrt(
          Math.pow(point.x - pinWorldPosition.x, 2) + Math.pow(point.y - pinWorldPosition.y, 2)
        );

        if (distance < minDistance) {
          minDistance = distance;
          nearestPin = { ...pin, position: pinWorldPosition };
        }
      }
    }

    return nearestPin;
  }

  validatePinConnection(pin1: Pin, pin2: Pin): boolean {
    // Basic validation: don't connect power to ground, etc.
    if (pin1.type === 'power' && pin2.type === 'ground') return false;
    if (pin1.type === 'ground' && pin2.type === 'power') return false;

    // Allow all other connections for now
    return true;
  }

  getWirePreview(): Point[] | null {
    if (this.state.mode === InteractionMode.DRAW_WIRE && this.state.wirePoints.length > 0) {
      if (this.state.currentPoint) {
        return [...this.state.wirePoints, this.state.currentPoint];
      }
      return this.state.wirePoints;
    }
    return null;
  }
}
