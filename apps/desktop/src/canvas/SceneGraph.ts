'use client';

import { type Point } from '../store/canvasStore';

export enum ObjectType {
  COMPONENT = 'component',
  WIRE = 'wire',
  PIN = 'pin',
  JUNCTION = 'junction',
  NET_LABEL = 'net_label',
  TEXT = 'text',
  VIA = 'via',
  TRACE = 'trace',
  PAD = 'pad',
  ZONE = 'zone',
  DIMENSION = 'dimension',
}

export interface SceneObject {
  id: string;
  type: ObjectType;
  position: Point;
  rotation: number;
  selected: boolean;
  visible: boolean;
  locked: boolean;
  layer: string;
  properties: Record<string, unknown>;
}

export interface Component extends SceneObject {
  type: ObjectType.COMPONENT;
  symbol: string;
  pins: Pin[];
  boundingBox: { x: number; y: number; width: number; height: number };
}

export interface Pin {
  id: string;
  position: Point;
  name: string;
  type: 'input' | 'output' | 'bidirectional' | 'power' | 'ground';
  net?: string;
}

export interface Wire extends SceneObject {
  type: ObjectType.WIRE;
  points: Point[];
  net: string;
  width: number;
  color: string;
}

export interface Junction extends SceneObject {
  type: ObjectType.JUNCTION;
  radius: number;
  net: string;
}

export interface Trace extends SceneObject {
  type: ObjectType.TRACE;
  points: Point[];
  width: number;
  layer: string;
  net: string;
}

export interface Via extends SceneObject {
  type: ObjectType.VIA;
  radius: number;
  drillRadius: number;
  layers: string[];
}

export interface SceneNode {
  object: SceneObject;
  children: SceneNode[];
  parent: SceneNode | null;
  worldTransform: {
    x: number;
    y: number;
    rotation: number;
    scaleX: number;
    scaleY: number;
  };
  bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  } | null;
}

export class SceneGraph {
  private nodes: Map<string, SceneNode> = new Map();
  private spatialIndex: Map<string, string[]> = new Map();

  constructor() {
    this.createRootNode();
  }

  private createRootNode(): void {
    const node: SceneNode = {
      object: {
        id: 'root',
        type: ObjectType.COMPONENT,
        position: { x: 0, y: 0 },
        rotation: 0,
        selected: false,
        visible: true,
        locked: false,
        layer: 'default',
        properties: {},
      },
      children: [],
      parent: null,
      worldTransform: {
        x: 0,
        y: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
      },
      bounds: null,
    };
    this.nodes.set('root', node);
  }

  addObject(object: SceneObject, parentId: string = 'root'): SceneNode {
    const parent = this.nodes.get(parentId);
    if (!parent) {
      throw new Error(`Parent node ${parentId} not found`);
    }

    const node: SceneNode = {
      object,
      children: [],
      parent,
      worldTransform: {
        x: object.position.x,
        y: object.position.y,
        rotation: object.rotation,
        scaleX: 1,
        scaleY: 1,
      },
      bounds: this.calculateBounds(object),
    };

    this.nodes.set(object.id, node);
    parent.children.push(node);
    this.updateSpatialIndex(node);

    return node;
  }

  removeObject(id: string): void {
    const node = this.nodes.get(id);
    if (!node) return;

    if (node.parent) {
      node.parent.children = node.parent.children.filter((child) => child.object.id !== id);
    }

    this.nodes.delete(id);
    this.removeFromSpatialIndex(node);
  }

  getObject(id: string): SceneObject | null {
    const node = this.nodes.get(id);
    return node ? node.object : null;
  }

  getNode(id: string): SceneNode | null {
    return this.nodes.get(id) || null;
  }

  getAllObjects(): SceneObject[] {
    return Array.from(this.nodes.values()).map((node) => node.object);
  }

  getObjectsByType(type: ObjectType): SceneObject[] {
    return this.getAllObjects().filter((obj) => obj.type === type);
  }

  getObjectsInLayer(layer: string): SceneObject[] {
    return this.getAllObjects().filter((obj) => obj.layer === layer);
  }

  getObjectsAtPoint(point: Point, tolerance: number = 5): SceneObject[] {
    const results: SceneObject[] = [];
    for (const node of Array.from(this.nodes.values())) {
      if (!node.object.visible) continue;
      if (this.pointInBounds(point, node.bounds, tolerance)) {
        results.push(node.object);
      }
    }
    return results;
  }

  getObjectsInRect(rect: { x: number; y: number; width: number; height: number }): SceneObject[] {
    const results: SceneObject[] = [];
    for (const node of Array.from(this.nodes.values())) {
      if (!node.object.visible) continue;
      if (this.rectIntersects(rect, node.bounds)) {
        results.push(node.object);
      }
    }
    return results;
  }

  updateObject(id: string, updates: Partial<SceneObject>): void {
    const node = this.nodes.get(id);
    if (!node) return;

    Object.assign(node.object, updates);
    node.worldTransform = {
      x: node.object.position.x,
      y: node.object.position.y,
      rotation: node.object.rotation,
      scaleX: 1,
      scaleY: 1,
    };
    node.bounds = this.calculateBounds(node.object);
    this.updateSpatialIndex(node);
  }

  moveObject(id: string, delta: Point): void {
    const node = this.nodes.get(id);
    if (!node) return;

    node.object.position.x += delta.x;
    node.object.position.y += delta.y;
    node.worldTransform.x += delta.x;
    node.worldTransform.y += delta.y;
    node.bounds = this.calculateBounds(node.object);
    this.updateSpatialIndex(node);
  }

  selectObject(id: string, selected: boolean = true): void {
    const node = this.nodes.get(id);
    if (!node) return;

    node.object.selected = selected;
  }

  clearSelection(): void {
    for (const node of Array.from(this.nodes.values())) {
      node.object.selected = false;
    }
  }

  getSelectedObjects(): SceneObject[] {
    return this.getAllObjects().filter((obj) => obj.selected);
  }

  private calculateBounds(
    object: SceneObject
  ): { x: number; y: number; width: number; height: number } | null {
    // Default bounds calculation - should be overridden by specific object types
    return {
      x: object.position.x - 10,
      y: object.position.y - 10,
      width: 20,
      height: 20,
    };
  }

  private pointInBounds(
    point: Point,
    bounds: { x: number; y: number; width: number; height: number } | null,
    tolerance: number
  ): boolean {
    if (!bounds) return false;
    return (
      point.x >= bounds.x - tolerance &&
      point.x <= bounds.x + bounds.width + tolerance &&
      point.y >= bounds.y - tolerance &&
      point.y <= bounds.y + bounds.height + tolerance
    );
  }

  private rectIntersects(
    rect1: { x: number; y: number; width: number; height: number },
    rect2: { x: number; y: number; width: number; height: number } | null
  ): boolean {
    if (!rect2) return false;
    return !(
      rect1.x > rect2.x + rect2.width ||
      rect1.x + rect1.width < rect2.x ||
      rect1.y > rect2.y + rect2.height ||
      rect1.y + rect1.height < rect2.y
    );
  }

  private updateSpatialIndex(node: SceneNode): void {
    this.removeFromSpatialIndex(node);
    if (!node.bounds) return;

    const cellSize = 100;
    const startX = Math.floor(node.bounds.x / cellSize);
    const startY = Math.floor(node.bounds.y / cellSize);
    const endX = Math.floor((node.bounds.x + node.bounds.width) / cellSize);
    const endY = Math.floor((node.bounds.y + node.bounds.height) / cellSize);

    for (let x = startX; x <= endX; x++) {
      for (let y = startY; y <= endY; y++) {
        const key = `${x},${y}`;
        if (!this.spatialIndex.has(key)) {
          this.spatialIndex.set(key, []);
        }
        this.spatialIndex.get(key)!.push(node.object.id);
      }
    }
  }

  private removeFromSpatialIndex(node: SceneNode): void {
    if (!node.bounds) return;

    const cellSize = 100;
    const startX = Math.floor(node.bounds.x / cellSize);
    const startY = Math.floor(node.bounds.y / cellSize);
    const endX = Math.floor((node.bounds.x + node.bounds.width) / cellSize);
    const endY = Math.floor((node.bounds.y + node.bounds.height) / cellSize);

    for (let x = startX; x <= endX; x++) {
      for (let y = startY; y <= endY; y++) {
        const key = `${x},${y}`;
        const cell = this.spatialIndex.get(key);
        if (cell) {
          const index = cell.indexOf(node.object.id);
          if (index !== -1) {
            cell.splice(index, 1);
          }
        }
      }
    }
  }

  getObjectsInSpatialRange(rect: {
    x: number;
    y: number;
    width: number;
    height: number;
  }): SceneObject[] {
    const results: SceneObject[] = [];
    const cellSize = 100;
    const startX = Math.floor(rect.x / cellSize);
    const startY = Math.floor(rect.y / cellSize);
    const endX = Math.floor((rect.x + rect.width) / cellSize);
    const endY = Math.floor((rect.y + rect.height) / cellSize);

    const checked = new Set<string>();

    for (let x = startX; x <= endX; x++) {
      for (let y = startY; y <= endY; y++) {
        const key = `${x},${y}`;
        const cell = this.spatialIndex.get(key);
        if (cell) {
          for (const id of cell) {
            if (!checked.has(id)) {
              checked.add(id);
              const node = this.nodes.get(id);
              if (node && node.object.visible && this.rectIntersects(rect, node.bounds)) {
                results.push(node.object);
              }
            }
          }
        }
      }
    }

    return results;
  }
}
