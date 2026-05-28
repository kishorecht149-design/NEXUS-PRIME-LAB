'use client';

import { type Point } from '../store/canvasStore';
import { ObjectType, SceneGraph, type SceneObject, type Trace, type Via } from './SceneGraph';

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Circle {
  x: number;
  y: number;
  radius: number;
}

export interface Polygon {
  points: Point[];
}

export interface GeometryCache {
  objectId: string;
  boundingBox: BoundingBox | null;
  geometry: Trace | Via | Polygon | null;
  lastModified: number;
}

export class PCBGeometrySystem {
  private sceneGraph: SceneGraph;
  private geometryCache: Map<string, GeometryCache> = new Map();
  private spatialIndex: Map<string, string[]> = new Map();
  private cellSize: number = 10; // mm

  constructor(sceneGraph: SceneGraph) {
    this.sceneGraph = sceneGraph;
  }

  getBoundingBox(object: SceneObject): BoundingBox | null {
    const cached = this.geometryCache.get(object.id);
    if (cached && cached.lastModified === Date.now()) {
      return cached.boundingBox;
    }

    let boundingBox: BoundingBox | null = null;

    switch (object.type) {
      case ObjectType.TRACE:
        boundingBox = this.calculateTraceBoundingBox(object as Trace);
        break;
      case ObjectType.VIA:
        boundingBox = this.calculateViaBoundingBox(object as Via);
        break;
      case ObjectType.PAD:
        boundingBox = this.calculatePadBoundingBox(object);
        break;
      default:
        boundingBox = this.calculateGenericBoundingBox(object);
    }

    this.cacheGeometry(object.id, boundingBox, null);
    return boundingBox;
  }

  private calculateTraceBoundingBox(trace: Trace): BoundingBox {
    if (trace.points.length === 0) {
      return { x: trace.position.x, y: trace.position.y, width: 0, height: 0 };
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const point of trace.points) {
      minX = Math.min(minX, point.x);
      minY = Math.min(minY, point.y);
      maxX = Math.max(maxX, point.x);
      maxY = Math.max(maxY, point.y);
    }

    const halfWidth = trace.width / 2;
    return {
      x: minX - halfWidth,
      y: minY - halfWidth,
      width: maxX - minX + trace.width,
      height: maxY - minY + trace.width,
    };
  }

  private calculateViaBoundingBox(via: Via): BoundingBox {
    return {
      x: via.position.x - via.radius,
      y: via.position.y - via.radius,
      width: via.radius * 2,
      height: via.radius * 2,
    };
  }

  private calculatePadBoundingBox(object: SceneObject): BoundingBox {
    // Default pad size - should be overridden with actual pad dimensions
    const size = 2; // mm
    return {
      x: object.position.x - size / 2,
      y: object.position.y - size / 2,
      width: size,
      height: size,
    };
  }

  private calculateGenericBoundingBox(object: SceneObject): BoundingBox {
    return {
      x: object.position.x - 5,
      y: object.position.y - 5,
      width: 10,
      height: 10,
    };
  }

  hitTest(point: Point, tolerance: number = 0.5): SceneObject | null {
    const objects = this.sceneGraph.getAllObjects();
    let closestObject: SceneObject | null = null;
    let minDistance = tolerance;

    for (const object of objects) {
      if (!object.visible) continue;

      const boundingBox = this.getBoundingBox(object);
      if (!boundingBox) continue;

      const distance = this.pointToBoxDistance(point, boundingBox);
      if (distance < minDistance) {
        minDistance = distance;
        closestObject = object;
      }
    }

    return closestObject;
  }

  hitTestCircle(circle: Circle): SceneObject[] {
    const results: SceneObject[] = [];
    const cellStartX = Math.floor((circle.x - circle.radius) / this.cellSize);
    const cellStartY = Math.floor((circle.y - circle.radius) / this.cellSize);
    const cellEndX = Math.floor((circle.x + circle.radius) / this.cellSize);
    const cellEndY = Math.floor((circle.y + circle.radius) / this.cellSize);

    const checked = new Set<string>();

    for (let x = cellStartX; x <= cellEndX; x++) {
      for (let y = cellStartY; y <= cellEndY; y++) {
        const key = `${x},${y}`;
        const cell = this.spatialIndex.get(key);
        if (!cell) continue;

        for (const id of cell) {
          if (checked.has(id)) continue;
          checked.add(id);

          const object = this.sceneGraph.getObject(id);
          if (!object || !object.visible) continue;

          const boundingBox = this.getBoundingBox(object);
          if (!boundingBox) continue;

          if (this.circleIntersectsBox(circle, boundingBox)) {
            results.push(object);
          }
        }
      }
    }

    return results;
  }

  hitTestRect(rect: BoundingBox): SceneObject[] {
    const results: SceneObject[] = [];
    const cellStartX = Math.floor(rect.x / this.cellSize);
    const cellStartY = Math.floor(rect.y / this.cellSize);
    const cellEndX = Math.floor((rect.x + rect.width) / this.cellSize);
    const cellEndY = Math.floor((rect.y + rect.height) / this.cellSize);

    const checked = new Set<string>();

    for (let x = cellStartX; x <= cellEndX; x++) {
      for (let y = cellStartY; y <= cellEndY; y++) {
        const key = `${x},${y}`;
        const cell = this.spatialIndex.get(key);
        if (!cell) continue;

        for (const id of cell) {
          if (checked.has(id)) continue;
          checked.add(id);

          const object = this.sceneGraph.getObject(id);
          if (!object || !object.visible) continue;

          const boundingBox = this.getBoundingBox(object);
          if (!boundingBox) continue;

          if (this.rectIntersects(rect, boundingBox)) {
            results.push(object);
          }
        }
      }
    }

    return results;
  }

  checkCollision(object1: SceneObject, object2: SceneObject, clearance: number = 0): boolean {
    const bbox1 = this.getBoundingBox(object1);
    const bbox2 = this.getBoundingBox(object2);

    if (!bbox1 || !bbox2) return false;

    const expandedBbox1 = {
      x: bbox1.x - clearance,
      y: bbox1.y - clearance,
      width: bbox1.width + clearance * 2,
      height: bbox1.height + clearance * 2,
    };

    return this.rectIntersects(expandedBbox1, bbox2);
  }

  checkClearance(object: SceneObject, clearance: number): SceneObject[] {
    const violations: SceneObject[] = [];
    const bbox = this.getBoundingBox(object);
    if (!bbox) return violations;

    const expandedBbox = {
      x: bbox.x - clearance,
      y: bbox.y - clearance,
      width: bbox.width + clearance * 2,
      height: bbox.height + clearance * 2,
    };

    const nearbyObjects = this.hitTestRect(expandedBbox);

    for (const nearby of nearbyObjects) {
      if (nearby.id === object.id) continue;
      if (this.checkCollision(object, nearby, clearance)) {
        violations.push(nearby);
      }
    }

    return violations;
  }

  findIntersection(point1: Point, point2: Point, object: SceneObject): Point | null {
    if (object.type === ObjectType.TRACE) {
      return this.lineIntersectsTrace(point1, point2, object as Trace);
    }
    return null;
  }

  private lineIntersectsTrace(lineStart: Point, lineEnd: Point, trace: Trace): Point | null {
    for (let i = 0; i < trace.points.length - 1; i++) {
      const p3 = trace.points[i];
      const p4 = trace.points[i + 1];
      if (!p3 || !p4) continue;

      const intersection = this.lineIntersectsLine(lineStart, lineEnd, p3, p4);
      if (intersection) return intersection;
    }
    return null;
  }

  private lineIntersectsLine(p1: Point, p2: Point, p3: Point, p4: Point): Point | null {
    const denominator = (p4.y - p3.y) * (p2.x - p1.x) - (p4.x - p3.x) * (p2.y - p1.y);
    if (denominator === 0) return null; // Parallel lines

    const ua = ((p4.x - p3.x) * (p1.y - p3.y) - (p4.y - p3.y) * (p1.x - p3.x)) / denominator;
    const ub = ((p2.x - p1.x) * (p1.y - p3.y) - (p2.y - p1.y) * (p1.x - p3.x)) / denominator;

    if (ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1) {
      return {
        x: p1.x + ua * (p2.x - p1.x),
        y: p1.y + ua * (p2.y - p1.y),
      };
    }

    return null;
  }

  private pointToBoxDistance(point: Point, box: BoundingBox): number {
    const dx = Math.max(box.x - point.x, 0, point.x - (box.x + box.width));
    const dy = Math.max(box.y - point.y, 0, point.y - (box.y + box.height));
    return Math.sqrt(dx * dx + dy * dy);
  }

  private rectIntersects(rect1: BoundingBox, rect2: BoundingBox): boolean {
    return !(
      rect1.x > rect2.x + rect2.width ||
      rect1.x + rect1.width < rect2.x ||
      rect1.y > rect2.y + rect2.height ||
      rect1.y + rect1.height < rect2.y
    );
  }

  private circleIntersectsBox(circle: Circle, box: BoundingBox): boolean {
    const closestX = Math.max(box.x, Math.min(circle.x, box.x + box.width));
    const closestY = Math.max(box.y, Math.min(circle.y, box.y + box.height));

    const distanceX = circle.x - closestX;
    const distanceY = circle.y - closestY;

    return distanceX * distanceX + distanceY * distanceY < circle.radius * circle.radius;
  }

  updateSpatialIndex(object: SceneObject): void {
    this.removeFromSpatialIndex(object.id);

    const boundingBox = this.getBoundingBox(object);
    if (!boundingBox) return;

    const cellStartX = Math.floor(boundingBox.x / this.cellSize);
    const cellStartY = Math.floor(boundingBox.y / this.cellSize);
    const cellEndX = Math.floor((boundingBox.x + boundingBox.width) / this.cellSize);
    const cellEndY = Math.floor((boundingBox.y + boundingBox.height) / this.cellSize);

    for (let x = cellStartX; x <= cellEndX; x++) {
      for (let y = cellStartY; y <= cellEndY; y++) {
        const key = `${x},${y}`;
        if (!this.spatialIndex.has(key)) {
          this.spatialIndex.set(key, []);
        }
        this.spatialIndex.get(key)!.push(object.id);
      }
    }
  }

  private removeFromSpatialIndex(objectId: string): void {
    for (const [, cell] of Array.from(this.spatialIndex.entries())) {
      const index = cell.indexOf(objectId);
      if (index !== -1) {
        cell.splice(index, 1);
      }
    }
  }

  rebuildSpatialIndex(): void {
    this.spatialIndex.clear();
    const objects = this.sceneGraph.getAllObjects();
    for (const object of objects) {
      this.updateSpatialIndex(object);
    }
  }

  private cacheGeometry(
    objectId: string,
    boundingBox: BoundingBox | null,
    geometry: Trace | Via | Polygon | null
  ): void {
    this.geometryCache.set(objectId, {
      objectId,
      boundingBox,
      geometry,
      lastModified: Date.now(),
    });
  }

  clearCache(): void {
    this.geometryCache.clear();
  }

  invalidateCache(objectId: string): void {
    this.geometryCache.delete(objectId);
  }

  getGeometryCache(): Map<string, GeometryCache> {
    return new Map(this.geometryCache);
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

  calculateTraceArea(trace: Trace): number {
    // Approximate area as width * length
    return trace.width * this.calculateTraceLength(trace);
  }

  calculateViaArea(via: Via): number {
    return Math.PI * via.radius * via.radius;
  }

  calculateBoardArea(objects: SceneObject[]): number {
    let totalArea = 0;
    for (const object of objects) {
      if (object.type === ObjectType.TRACE) {
        totalArea += this.calculateTraceArea(object as Trace);
      } else if (object.type === ObjectType.VIA) {
        totalArea += this.calculateViaArea(object as Via);
      }
    }
    return totalArea;
  }
}
