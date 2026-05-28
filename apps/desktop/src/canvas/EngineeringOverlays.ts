'use client';

import { type Point } from '../store/canvasStore';
import { type Trace, type Via } from './SceneGraph';

export interface Measurement {
  id: string;
  startPoint: Point;
  endPoint: Point;
  type: 'distance' | 'angle' | 'area';
  value: number;
  unit: string;
}

export interface EngineeringOverlayConfig {
  showCoordinates: boolean;
  showMeasurements: boolean;
  showRulers: boolean;
  showGrid: boolean;
  showOrigin: boolean;
  showCursorInfo: boolean;
  showBoardDimensions: boolean;
  showRouteMetrics: boolean;
  showTraceLengths: boolean;
  precision: number;
  unit: 'mm' | 'mil' | 'inch';
}

export class EngineeringOverlays {
  private measurements: Measurement[] = [];
  private config: EngineeringOverlayConfig;
  private cursorPosition: Point | null = null;
  private boardDimensions: { width: number; height: number } | null = null;

  constructor() {
    this.config = {
      showCoordinates: true,
      showMeasurements: true,
      showRulers: true,
      showGrid: true,
      showOrigin: true,
      showCursorInfo: true,
      showBoardDimensions: true,
      showRouteMetrics: true,
      showTraceLengths: false,
      precision: 3,
      unit: 'mm',
    };
  }

  getConfig(): EngineeringOverlayConfig {
    return { ...this.config };
  }

  setConfig(config: Partial<EngineeringOverlayConfig>): void {
    Object.assign(this.config, config);
  }

  addMeasurement(measurement: Measurement): void {
    this.measurements.push(measurement);
  }

  removeMeasurement(id: string): void {
    const index = this.measurements.findIndex((m) => m.id === id);
    if (index !== -1) {
      this.measurements.splice(index, 1);
    }
  }

  clearMeasurements(): void {
    this.measurements = [];
  }

  getMeasurements(): Measurement[] {
    return [...this.measurements];
  }

  setCursorPosition(position: Point): void {
    this.cursorPosition = position;
  }

  setBoardDimensions(dimensions: { width: number; height: number }): void {
    this.boardDimensions = dimensions;
  }

  renderOverlays(
    ctx: CanvasRenderingContext2D,
    viewport: { x: number; y: number; zoom: number },
    width: number,
    height: number
  ): void {
    ctx.save();
    ctx.translate(viewport.x, viewport.y);
    ctx.scale(viewport.zoom, viewport.zoom);

    // Render origin indicator
    if (this.config.showOrigin) {
      this.renderOrigin(ctx, viewport.zoom);
    }

    // Render measurements
    if (this.config.showMeasurements) {
      this.renderMeasurements(ctx, viewport.zoom);
    }

    ctx.restore();

    // Render rulers (screen space)
    if (this.config.showRulers) {
      this.renderRulers(ctx, width, height, viewport);
    }

    // Render coordinate display (screen space)
    if (this.config.showCoordinates && this.cursorPosition) {
      this.renderCoordinates(ctx, this.cursorPosition, viewport);
    }

    // Render cursor info (screen space)
    if (this.config.showCursorInfo && this.cursorPosition) {
      this.renderCursorInfo(ctx, this.cursorPosition, viewport);
    }

    // Render board dimensions (screen space)
    if (this.config.showBoardDimensions && this.boardDimensions) {
      this.renderBoardDimensions(ctx, this.boardDimensions, viewport);
    }
  }

  private renderOrigin(ctx: CanvasRenderingContext2D, zoom: number): void {
    const size = 20 / zoom;
    const lineWidth = 1 / zoom;

    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = lineWidth;

    // X axis
    ctx.beginPath();
    ctx.moveTo(-size, 0);
    ctx.lineTo(size, 0);
    ctx.stroke();

    // Y axis
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(0, size);
    ctx.stroke();

    // Origin circle
    ctx.beginPath();
    ctx.arc(0, 0, 3 / zoom, 0, Math.PI * 2);
    ctx.stroke();

    // Labels
    ctx.fillStyle = '#22d3ee';
    ctx.font = `${10 / zoom}px monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('X', size + 2 / zoom, -5 / zoom);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('Y', 0, -size - 2 / zoom);
  }

  private renderMeasurements(ctx: CanvasRenderingContext2D, zoom: number): void {
    for (const measurement of this.measurements) {
      this.renderMeasurement(ctx, measurement, zoom);
    }
  }

  private renderMeasurement(
    ctx: CanvasRenderingContext2D,
    measurement: Measurement,
    zoom: number
  ): void {
    const { startPoint, endPoint, value, unit } = measurement;
    const lineWidth = 1 / zoom;
    const fontSize = 10 / zoom;

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = lineWidth;
    ctx.setLineDash([5 / zoom, 5 / zoom]);

    // Draw line
    ctx.beginPath();
    ctx.moveTo(startPoint.x, startPoint.y);
    ctx.lineTo(endPoint.x, endPoint.y);
    ctx.stroke();

    ctx.setLineDash([]);

    // Draw endpoints
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(startPoint.x, startPoint.y, 3 / zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(endPoint.x, endPoint.y, 3 / zoom, 0, Math.PI * 2);
    ctx.fill();

    // Draw value label
    const midX = (startPoint.x + endPoint.x) / 2;
    const midY = (startPoint.y + endPoint.y) / 2;
    const text = `${value.toFixed(this.config.precision)}${unit}`;

    ctx.fillStyle = 'rgba(10, 16, 24, 0.8)';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = lineWidth;

    const textWidth = ctx.measureText(text).width;
    const padding = 4 / zoom;

    ctx.beginPath();
    ctx.roundRect(
      midX - textWidth / 2 - padding,
      midY - fontSize / 2 - padding,
      textWidth + padding * 2,
      fontSize + padding * 2,
      2 / zoom
    );
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f59e0b';
    ctx.font = `${fontSize}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, midX, midY);
  }

  private renderRulers(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    viewport: { x: number; y: number; zoom: number }
  ): void {
    const rulerSize = 20;
    const majorTick = 10;
    const minorTick = 5;

    ctx.save();
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    // Top ruler
    ctx.fillStyle = 'rgba(30, 45, 66, 0.9)';
    ctx.fillRect(0, 0, width, rulerSize);
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 1;

    const startX = -viewport.x / viewport.zoom;
    const endX = (width - viewport.x) / viewport.zoom;
    const startY = -viewport.y / viewport.zoom;
    const endY = (height - viewport.y) / viewport.zoom;

    // Top ruler ticks
    for (let x = Math.floor(startX / majorTick) * majorTick; x <= endX; x += minorTick) {
      const screenX = x * viewport.zoom + viewport.x;
      const isMajor = x % majorTick === 0;
      const tickHeight = isMajor ? 12 : 6;

      ctx.beginPath();
      ctx.moveTo(screenX, rulerSize);
      ctx.lineTo(screenX, rulerSize - tickHeight);
      ctx.stroke();

      if (isMajor) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(x.toString(), screenX, 2);
      }
    }

    // Left ruler
    ctx.fillStyle = 'rgba(30, 45, 66, 0.9)';
    ctx.fillRect(0, 0, rulerSize, height);
    ctx.strokeStyle = '#3b82f6';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let y = Math.floor(startY / majorTick) * majorTick; y <= endY; y += minorTick) {
      const screenY = y * viewport.zoom + viewport.y;
      const isMajor = y % majorTick === 0;
      const tickWidth = isMajor ? 12 : 6;

      ctx.beginPath();
      ctx.moveTo(rulerSize, screenY);
      ctx.lineTo(rulerSize - tickWidth, screenY);
      ctx.stroke();

      if (isMajor) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(y.toString(), rulerSize - 2, screenY);
      }
    }

    ctx.restore();
  }

  private renderCoordinates(
    ctx: CanvasRenderingContext2D,
    position: Point,
    viewport: { x: number; y: number; zoom: number }
  ): void {
    const screenX = position.x * viewport.zoom + viewport.x;
    const screenY = position.y * viewport.zoom + viewport.y;

    const text = `X: ${position.x.toFixed(this.config.precision)}  Y: ${position.y.toFixed(this.config.precision)}`;
    const padding = 8;
    const fontSize = 11;

    ctx.save();
    ctx.font = `${fontSize}px monospace`;
    const textWidth = ctx.measureText(text).width;

    ctx.fillStyle = 'rgba(10, 16, 24, 0.9)';
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.roundRect(screenX + 10, screenY + 10, textWidth + padding * 2, fontSize + padding * 2, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#22d3ee';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(text, screenX + 10 + padding, screenY + 10 + padding);
    ctx.restore();
  }

  private renderCursorInfo(
    ctx: CanvasRenderingContext2D,
    position: Point,
    viewport: { x: number; y: number; zoom: number }
  ): void {
    const screenX = position.x * viewport.zoom + viewport.x;
    const screenY = position.y * viewport.zoom + viewport.y;

    const lines = [
      `Cursor: (${position.x.toFixed(this.config.precision)}, ${position.y.toFixed(this.config.precision)})`,
      `Zoom: ${(viewport.zoom * 100).toFixed(1)}%`,
      `Unit: ${this.config.unit}`,
    ];

    const padding = 8;
    const lineHeight = 14;
    const fontSize = 11;

    ctx.save();
    ctx.font = `${fontSize}px monospace`;

    let maxWidth = 0;
    for (const line of lines) {
      const width = ctx.measureText(line).width;
      maxWidth = Math.max(maxWidth, width);
    }

    const boxWidth = maxWidth + padding * 2;
    const boxHeight = lines.length * lineHeight + padding * 2;

    ctx.fillStyle = 'rgba(10, 16, 24, 0.95)';
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.roundRect(screenX - boxWidth - 10, screenY + 10, boxWidth, boxHeight, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(
        lines[i] || '',
        screenX - boxWidth - 10 + padding,
        screenY + 10 + padding + i * lineHeight
      );
    }

    ctx.restore();
  }

  private renderBoardDimensions(
    ctx: CanvasRenderingContext2D,
    dimensions: { width: number; height: number },
    viewport: { x: number; y: number; zoom: number }
  ): void {
    const { width, height } = dimensions;
    const text = `Board: ${width.toFixed(this.config.precision)} × ${height.toFixed(this.config.precision)} ${this.config.unit}`;
    const padding = 8;
    const fontSize = 11;

    ctx.save();
    ctx.font = `${fontSize}px monospace`;
    const textWidth = ctx.measureText(text).width;

    const boxWidth = textWidth + padding * 2;
    const boxHeight = fontSize + padding * 2;
    const boxX = 10;
    const boxY = viewport.y + 40;

    ctx.fillStyle = 'rgba(10, 16, 24, 0.95)';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxWidth, boxHeight, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f59e0b';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(text || '', boxX + padding, boxY + padding);
    ctx.restore();
  }

  renderTraceLength(
    ctx: CanvasRenderingContext2D,
    trace: Trace,
    viewport: { x: number; y: number; zoom: number }
  ): void {
    if (!this.config.showTraceLengths) return;

    const length = this.calculateTraceLength(trace);
    const midPoint = this.calculateTraceMidpoint(trace);

    const text = `${length.toFixed(this.config.precision)}${this.config.unit}`;
    const padding = 4;
    const fontSize = 10 / viewport.zoom;

    ctx.save();
    ctx.translate(midPoint.x, midPoint.y);
    ctx.scale(viewport.zoom, viewport.zoom);

    ctx.fillStyle = 'rgba(10, 16, 24, 0.8)';
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 1 / viewport.zoom;

    ctx.font = `${fontSize}px monospace`;
    const textWidth = ctx.measureText(text).width;

    ctx.beginPath();
    ctx.roundRect(
      -textWidth / 2 - padding,
      -fontSize / 2 - padding,
      textWidth + padding * 2,
      fontSize + padding * 2,
      2 / viewport.zoom
    );
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#22c55e';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text || '', 0, 0);

    ctx.restore();
  }

  renderRouteMetrics(
    ctx: CanvasRenderingContext2D,
    traces: Trace[],
    vias: Via[],
    viewport: { x: number; y: number; zoom: number }
  ): void {
    if (!this.config.showRouteMetrics) return;

    const totalLength = traces.reduce((sum, trace) => sum + this.calculateTraceLength(trace), 0);
    const viaCount = vias.length;

    const lines = [
      `Route Metrics`,
      `Total Length: ${totalLength.toFixed(this.config.precision)}${this.config.unit}`,
      `Vias: ${viaCount}`,
      `Traces: ${traces.length}`,
    ];

    const padding = 8;
    const lineHeight = 14;
    const fontSize = 11;

    ctx.save();
    ctx.font = `${fontSize}px monospace`;

    let maxWidth = 0;
    for (const line of lines) {
      const width = ctx.measureText(line).width;
      maxWidth = Math.max(maxWidth, width);
    }

    const boxWidth = maxWidth + padding * 2;
    const boxHeight = lines.length * lineHeight + padding * 2;
    const boxX = viewport.x + 10;
    const boxY = viewport.y + 70;

    ctx.fillStyle = 'rgba(10, 16, 24, 0.95)';
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxWidth, boxHeight, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    for (let i = 0; i < lines.length; i++) {
      const color = i === 0 ? '#22d3ee' : '#94a3b8';
      ctx.fillStyle = color;
      ctx.fillText(lines[i] || '', boxX + padding, boxY + padding + i * lineHeight);
    }

    ctx.restore();
  }

  private calculateTraceLength(trace: Trace): number {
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

  private calculateTraceMidpoint(trace: Trace): Point {
    if (trace.points.length === 0) {
      return trace.position;
    }

    let totalLength = 0;
    const lengths: number[] = [];

    for (let i = 0; i < trace.points.length - 1; i++) {
      const p1 = trace.points[i];
      const p2 = trace.points[i + 1];
      if (!p1 || !p2) continue;

      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const segmentLength = Math.sqrt(dx * dx + dy * dy);
      lengths.push(segmentLength);
      totalLength += segmentLength;
    }

    const halfLength = totalLength / 2;
    let accumulatedLength = 0;

    for (let i = 0; i < lengths.length; i++) {
      const segmentLength = lengths[i];
      if (segmentLength === undefined) continue;

      if (accumulatedLength + segmentLength >= halfLength) {
        const p1 = trace.points[i];
        const p2 = trace.points[i + 1];
        if (!p1 || !p2) return trace.position;

        const ratio = (halfLength - accumulatedLength) / segmentLength || 0;
        return {
          x: p1.x + (p2.x - p1.x) * ratio,
          y: p1.y + (p2.y - p1.y) * ratio,
        };
      }
      accumulatedLength += segmentLength;
    }

    return trace.position;
  }

  measureDistance(point1: Point, point2: Point): number {
    const dx = point2.x - point1.x;
    const dy = point2.y - point1.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  measureAngle(point1: Point, point2: Point, point3: Point): number {
    const dx1 = point1.x - point2.x;
    const dy1 = point1.y - point2.y;
    const dx2 = point3.x - point2.x;
    const dy2 = point3.y - point2.y;

    const angle1 = Math.atan2(dy1, dx1);
    const angle2 = Math.atan2(dy2, dx2);

    let angle = Math.abs(angle2 - angle1) * (180 / Math.PI);
    if (angle > 180) {
      angle = 360 - angle;
    }

    return angle;
  }

  clear(): void {
    this.measurements = [];
    this.cursorPosition = null;
    this.boardDimensions = null;
  }
}
