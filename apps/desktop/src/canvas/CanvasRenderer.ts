'use client';

import { type Viewport } from '../store/canvasStore';
import {
  ObjectType,
  SceneGraph,
  type Component,
  type Junction,
  type SceneObject,
  type Trace,
  type Via,
  type Wire,
} from './SceneGraph';

export interface RenderContext {
  ctx: CanvasRenderingContext2D;
  viewport: Viewport;
  devicePixelRatio: number;
}

export class CanvasRenderer {
  private sceneGraph: SceneGraph;
  private renderCache: Map<string, ImageBitmap> = new Map();
  private dirtyRegions: Set<string> = new Set();

  constructor(sceneGraph: SceneGraph) {
    this.sceneGraph = sceneGraph;
  }

  render(context: RenderContext): void {
    const { ctx, devicePixelRatio } = context;

    ctx.save();
    ctx.scale(devicePixelRatio, devicePixelRatio);

    // Render all visible objects
    const objects = this.sceneGraph.getAllObjects();
    for (const object of objects) {
      if (!object.visible) continue;
      this.renderObject(object, context);
    }

    ctx.restore();
  }

  private renderObject(object: SceneObject, context: RenderContext): void {
    switch (object.type) {
      case ObjectType.COMPONENT:
        this.renderComponent(object as Component, context);
        break;
      case ObjectType.WIRE:
        this.renderWire(object as Wire, context);
        break;
      case ObjectType.PIN:
        this.renderPin(object, context);
        break;
      case ObjectType.JUNCTION:
        this.renderJunction(object as Junction, context);
        break;
      case ObjectType.TRACE:
        this.renderTrace(object as Trace, context);
        break;
      case ObjectType.VIA:
        this.renderVia(object as Via, context);
        break;
      default:
        this.renderGeneric(object, context);
    }
  }

  private renderComponent(component: Component, context: RenderContext): void {
    const { ctx, viewport } = context;
    const { position, rotation, selected, boundingBox } = component;

    if (!boundingBox) return;

    ctx.save();
    ctx.translate(position.x, position.y);
    ctx.rotate((rotation * Math.PI) / 180);

    // Render selection outline
    if (selected) {
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2 / viewport.zoom;
      ctx.setLineDash([5 / viewport.zoom, 5 / viewport.zoom]);
      ctx.strokeRect(boundingBox.x, boundingBox.y, boundingBox.width, boundingBox.height);
      ctx.setLineDash([]);
    }

    // Render component body
    ctx.fillStyle = '#1e2d42';
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 1 / viewport.zoom;
    ctx.fillRect(boundingBox.x, boundingBox.y, boundingBox.width, boundingBox.height);
    ctx.strokeRect(boundingBox.x, boundingBox.y, boundingBox.width, boundingBox.height);

    // Render pins
    for (const pin of component.pins) {
      this.renderPinAt(pin, context);
    }

    // Render symbol name
    ctx.fillStyle = '#94a3b8';
    ctx.font = `${10 / viewport.zoom}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(component.symbol, 0, boundingBox.height / 2);

    ctx.restore();
  }

  private renderWire(wire: Wire, context: RenderContext): void {
    const { ctx, viewport } = context;
    const { points, color, width, selected } = wire;

    ctx.save();
    ctx.strokeStyle = selected ? '#22d3ee' : color;
    ctx.lineWidth = (width * viewport.zoom) / viewport.zoom;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(points[0]?.x || 0, points[0]?.y || 0);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i]?.x || 0, points[i]?.y || 0);
    }
    ctx.stroke();

    ctx.restore();
  }

  private renderPin(pin: any, context: RenderContext): void {
    const { ctx, viewport } = context;
    const pinSize = 8 / viewport.zoom;

    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(pin.position?.x || 0, pin.position?.y || 0, pinSize / 2, 0, Math.PI * 2);
    ctx.fill();
  }

  private renderPinAt(pin: any, context: RenderContext): void {
    const { ctx, viewport } = context;
    const pinSize = 6 / viewport.zoom;

    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(pin.position?.x || 0, pin.position?.y || 0, pinSize / 2, 0, Math.PI * 2);
    ctx.fill();
  }

  private renderJunction(junction: Junction, context: RenderContext): void {
    const { ctx } = context;
    const { position, radius, selected } = junction;

    ctx.save();
    ctx.fillStyle = selected ? '#22d3ee' : '#22c55e';
    ctx.beginPath();
    ctx.arc(position.x, position.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private renderTrace(trace: Trace, context: RenderContext): void {
    const { ctx, viewport } = context;
    const { points, width, layer, selected } = trace;

    ctx.save();
    ctx.strokeStyle = selected ? '#22d3ee' : this.getLayerColor(layer);
    ctx.lineWidth = (width * viewport.zoom) / viewport.zoom;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(points[0]?.x || 0, points[0]?.y || 0);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i]?.x || 0, points[i]?.y || 0);
    }
    ctx.stroke();

    ctx.restore();
  }

  private renderVia(via: Via, context: RenderContext): void {
    const { ctx, viewport } = context;
    const { position, radius, drillRadius, selected } = via;

    ctx.save();

    // Outer ring
    ctx.strokeStyle = selected ? '#22d3ee' : '#a855f7';
    ctx.lineWidth = 1 / viewport.zoom;
    ctx.beginPath();
    ctx.arc(position.x, position.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Inner drill hole
    ctx.fillStyle = '#0a1018';
    ctx.beginPath();
    ctx.arc(position.x, position.y, drillRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private renderGeneric(object: SceneObject, context: RenderContext): void {
    const { ctx, viewport } = context;
    const { position, selected } = object;

    ctx.save();
    ctx.translate(position.x, position.y);

    if (selected) {
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2 / viewport.zoom;
      ctx.setLineDash([5 / viewport.zoom, 5 / viewport.zoom]);
      ctx.strokeRect(-10, -10, 20, 20);
      ctx.setLineDash([]);
    }

    ctx.fillStyle = '#1e2d42';
    ctx.fillRect(-10, -10, 20, 20);

    ctx.restore();
  }

  private getLayerColor(layer: string): string {
    const layerColors: Record<string, string> = {
      'top-copper': '#ef4444',
      'bottom-copper': '#3b82f6',
      'top-silkscreen': '#e5e7eb',
      'bottom-silkscreen': '#64748b',
      'top-mask': '#10b981',
      'bottom-mask': '#06b6d4',
      'board-outline': '#f59e0b',
    };
    return layerColors[layer] || '#94a3b8';
  }

  invalidate(objectId: string): void {
    this.dirtyRegions.add(objectId);
  }

  clearCache(): void {
    this.renderCache.clear();
    this.dirtyRegions.clear();
  }

  isDirty(): boolean {
    return this.dirtyRegions.size > 0;
  }
}
