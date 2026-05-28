'use client';

import { ipcEngineeringRuntime } from '@nexus/ipc-client';
import type {
  RuntimeEditTransaction,
  RuntimeEntityDomain,
  RuntimePatch,
  RuntimePatchProtocol,
  RuntimeProjectSchematicComponentInput,
  RuntimeTraceInput,
  RuntimeViaInput,
  RuntimeWireInput,
} from '@nexus/types';
import { type Point } from '../store/canvasStore';
import {
  ObjectType,
  type Component,
  type SceneObject,
  SceneGraph,
  type Trace,
  type Via,
  type Wire,
} from '../canvas/SceneGraph';
import { IncrementalViewportSync } from './IncrementalViewportSync';

const nowId = (prefix: string) => `${prefix}-${Date.now()}-${Math.round(Math.random() * 1e4)}`;

export class ViewportInteractionBridge {
  private sceneGraph: SceneGraph;
  private sync: IncrementalViewportSync;
  private unlistenPatches: (() => void) | null = null;

  constructor(sceneGraph: SceneGraph, sync = new IncrementalViewportSync()) {
    this.sceneGraph = sceneGraph;
    this.sync = sync;
    this.sync.onPatch((patch) => this.applyPatchProtocol(patch));
  }

  async connect(): Promise<() => void> {
    this.unlistenPatches = await ipcEngineeringRuntime.subscribePatches((event) => {
      this.sync.enqueue(event);
    });
    return () => this.dispose();
  }

  dispose(): void {
    this.unlistenPatches?.();
    this.unlistenPatches = null;
    this.sync.dispose();
  }

  async placeSchematicSymbol(component: RuntimeProjectSchematicComponentInput, position: Point): Promise<void> {
    const transaction = this.transaction('Place Symbol', [
      {
        kind: 'schematicPlaceSymbol',
        component: {
          ...component,
        },
      },
      {
        kind: 'schematicTransformSymbol',
        componentId: component.id,
        x: position.x,
        y: position.y,
        rotationDeg: 0,
      },
    ]);
    await this.execute(transaction);
  }

  async createSchematicWire(points: Point[], net?: string | null): Promise<void> {
    const wire: RuntimeWireInput = {
      id: nowId('wire'),
      net,
      points,
      sheetPath: '/',
    };
    await this.execute(
      this.transaction('Create Wire', [{ kind: 'schematicCreateWire', wire }]),
    );
  }

  async transformSchematicSymbol(
    componentId: string,
    position: Point,
    rotationDeg: number,
  ): Promise<void> {
    await this.execute(
      this.transaction('Transform Symbol', [
        { kind: 'schematicTransformSymbol', componentId, x: position.x, y: position.y, rotationDeg },
      ]),
    );
  }

  async rotateSchematicSymbol(componentId: string, rotationDeg: number): Promise<void> {
    await this.execute(
      this.transaction('Rotate Symbol', [
        { kind: 'schematicRotateSymbol', componentId, rotationDeg },
      ]),
    );
  }

  async deleteSchematicEntity(entityId: string): Promise<void> {
    await this.execute(
      this.transaction('Delete Schematic Entity', [{ kind: 'schematicDeleteEntity', entityId }]),
    );
  }

  async createPcbTrace(trace: RuntimeTraceInput): Promise<void> {
    await this.execute(this.transaction('Create Trace', [{ kind: 'pcbCreateTrace', trace }]));
  }

  async updatePcbTrace(traceId: string, points?: Point[], widthMm?: number): Promise<void> {
    await this.execute(
      this.transaction('Update Trace', [
        { kind: 'pcbUpdateTrace', traceId, points, widthMm },
      ]),
    );
  }

  async placePcbVia(via: RuntimeViaInput): Promise<void> {
    await this.execute(this.transaction('Place Via', [{ kind: 'pcbPlaceVia', via }]));
  }

  async deletePcbEntity(entityId: string): Promise<void> {
    await this.execute(this.transaction('Delete PCB Entity', [{ kind: 'pcbDeleteEntity', entityId }]));
  }

  async syncSelection(domain: RuntimeEntityDomain, selectedIds: string[]): Promise<void> {
    await ipcEngineeringRuntime.setSelection(domain, selectedIds);
  }

  async undo(): Promise<void> {
    const response = await ipcEngineeringRuntime.undoTransaction();
    if (response.success && response.data) {
      this.applyPatchProtocol(response.data);
    }
  }

  async redo(): Promise<void> {
    const response = await ipcEngineeringRuntime.redoTransaction();
    if (response.success && response.data) {
      this.applyPatchProtocol(response.data);
    }
  }

  applyPatchProtocol(protocol: RuntimePatchProtocol): void {
    for (const patch of protocol.patches) {
      this.applyPatch(patch);
    }
  }

  private applyPatch(patch: RuntimePatch): void {
    switch (patch.kind) {
      case 'schematicComponentUpserted':
        this.upsertSceneObject(this.componentFromRuntime(patch.component));
        break;
      case 'schematicWireUpserted':
        this.upsertSceneObject(this.wireFromRuntime(patch.wire));
        break;
      case 'schematicPinNetUpdated': {
        const component = this.sceneGraph.getObject(patch.componentId) as Component | null;
        if (component) {
          const pins = component.pins.map((pin) =>
            pin.id === patch.pinId ? { ...pin, net: patch.net ?? undefined } : pin,
          );
          this.sceneGraph.updateObject(component.id, { pins } as Partial<SceneObject>);
        }
        break;
      }
      case 'pcbTraceUpserted':
        this.upsertSceneObject(this.traceFromRuntime(patch.trace));
        break;
      case 'pcbViaUpserted':
        this.upsertSceneObject(this.viaFromRuntime(patch.via));
        break;
      case 'entityDeleted':
        this.sceneGraph.removeObject(patch.entityId);
        break;
      case 'selectionUpdated':
        this.applySelection(patch.domain, patch.selectedIds);
        break;
      case 'viewportInvalidated':
        break;
    }
  }

  private applySelection(_domain: RuntimeEntityDomain, selectedIds: string[]): void {
    this.sceneGraph.clearSelection();
    for (const id of selectedIds) {
      this.sceneGraph.selectObject(id, true);
    }
  }

  private upsertSceneObject(object: SceneObject): void {
    if (this.sceneGraph.getObject(object.id)) {
      this.sceneGraph.updateObject(object.id, object as Partial<SceneObject>);
      return;
    }
    this.sceneGraph.addObject(object);
  }

  private componentFromRuntime(
    component: RuntimeProjectSchematicComponentInput & { attributes?: Record<string, string> },
  ): Component {
    const position = {
      x: Number(component.attributes?.positionX ?? 0),
      y: Number(component.attributes?.positionY ?? 0),
    };
    const rotation = Number(component.attributes?.rotationDeg ?? 0);

    return {
      id: component.id,
      type: ObjectType.COMPONENT,
      position,
      rotation,
      selected: false,
      visible: true,
      locked: false,
      layer: 'schematic',
      properties: {},
      symbol: component.symbolName,
      pins: component.pins.map((pin, index) => ({
        id: pin.id,
        position: { x: (index % 2 === 0 ? -10 : 10), y: index * 8 - 8 },
        name: pin.name,
        type: pin.pinType as Component['pins'][number]['type'],
        net: pin.net ?? undefined,
      })),
      boundingBox: { x: -15, y: -10, width: 30, height: 20 },
    };
  }

  private wireFromRuntime(wire: RuntimeWireInput): Wire {
    return {
      id: wire.id,
      type: ObjectType.WIRE,
      position: wire.points[0] ?? { x: 0, y: 0 },
      rotation: 0,
      selected: false,
      visible: true,
      locked: false,
      layer: 'schematic',
      properties: {},
      points: wire.points,
      net: wire.net ?? '',
      width: 1,
      color: '#22c55e',
    };
  }

  private traceFromRuntime(trace: RuntimeTraceInput): Trace {
    return {
      id: trace.id,
      type: ObjectType.TRACE,
      position: trace.points[0] ?? { x: 0, y: 0 },
      rotation: 0,
      selected: false,
      visible: true,
      locked: false,
      layer: trace.layer,
      properties: {},
      points: trace.points,
      width: trace.widthMm,
      net: trace.net,
    };
  }

  private viaFromRuntime(via: RuntimeViaInput): Via {
    return {
      id: via.id,
      type: ObjectType.VIA,
      position: { x: via.x, y: via.y },
      rotation: 0,
      selected: false,
      visible: true,
      locked: false,
      layer: via.layers[0] ?? 'top-copper',
      properties: {},
      radius: via.diameterMm / 2,
      drillRadius: via.drillMm / 2,
      layers: via.layers,
    };
  }

  private transaction(label: string, mutations: RuntimeEditTransaction['mutations']): RuntimeEditTransaction {
    return {
      transactionId: nowId('txn'),
      label,
      mutations,
    };
  }

  private async execute(transaction: RuntimeEditTransaction): Promise<void> {
    const response = await ipcEngineeringRuntime.applyTransaction(transaction);
    if (response.success && response.data) {
      this.applyPatchProtocol(response.data);
    }
  }
}
