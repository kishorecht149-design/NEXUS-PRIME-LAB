'use client';

import { type Point } from '../store/canvasStore';
import { type DRCViolation } from './PCBInteraction';

export interface DRCOverlayConfig {
  enabled: boolean;
  showErrors: boolean;
  showWarnings: boolean;
  showInfo: boolean;
  highlightViolations: boolean;
  showMarkers: boolean;
  opacity: number;
}

export interface DRCMarker {
  violationId: string;
  position: Point;
  type: DRCViolation['type'];
  severity: DRCViolation['severity'];
  size: number;
}

export class DRCVisualization {
  private violations: DRCViolation[] = [];
  private markers: DRCMarker[] = [];
  private config: DRCOverlayConfig;
  private selectedViolation: string | null = null;

  constructor() {
    this.config = {
      enabled: true,
      showErrors: true,
      showWarnings: true,
      showInfo: false,
      highlightViolations: true,
      showMarkers: true,
      opacity: 0.8,
    };
  }

  setViolations(violations: DRCViolation[]): void {
    this.violations = violations;
    this.rebuildMarkers();
  }

  getConfig(): DRCOverlayConfig {
    return { ...this.config };
  }

  setConfig(config: Partial<DRCOverlayConfig>): void {
    Object.assign(this.config, config);
  }

  toggleEnabled(): void {
    this.config.enabled = !this.config.enabled;
  }

  selectViolation(violationId: string): void {
    this.selectedViolation = violationId;
  }

  clearSelection(): void {
    this.selectedViolation = null;
  }

  getSelectedViolation(): DRCViolation | null {
    if (!this.selectedViolation) return null;
    return this.violations.find((v) => v.id === this.selectedViolation) || null;
  }

  navigateToNextViolation(): DRCViolation | null {
    if (this.violations.length === 0) return null;

    const currentIndex = this.selectedViolation
      ? this.violations.findIndex((v) => v.id === this.selectedViolation)
      : -1;

    const nextIndex = (currentIndex + 1) % this.violations.length;
    const nextViolation = this.violations[nextIndex];
    if (!nextViolation) return null;

    this.selectedViolation = nextViolation.id;
    return nextViolation;
  }

  navigateToPreviousViolation(): DRCViolation | null {
    if (this.violations.length === 0) return null;

    const currentIndex = this.selectedViolation
      ? this.violations.findIndex((v) => v.id === this.selectedViolation)
      : 0;

    const prevIndex = (currentIndex - 1 + this.violations.length) % this.violations.length;
    const prevViolation = this.violations[prevIndex];
    if (!prevViolation) return null;

    this.selectedViolation = prevViolation.id;
    return prevViolation;
  }

  getViolationCount(severity?: DRCViolation['severity']): number {
    if (!severity) {
      return this.violations.length;
    }
    return this.violations.filter((v) => v.severity === severity).length;
  }

  getViolationsByType(type: DRCViolation['type']): DRCViolation[] {
    return this.violations.filter((v) => v.type === type);
  }

  getViolationsBySeverity(severity: DRCViolation['severity']): DRCViolation[] {
    return this.violations.filter((v) => v.severity === severity);
  }

  getVisibleViolations(): DRCViolation[] {
    if (!this.config.enabled) return [];

    return this.violations.filter((v) => {
      if (v.severity === 'error' && !this.config.showErrors) return false;
      if (v.severity === 'warning' && !this.config.showWarnings) return false;
      if (v.severity === 'info' && !this.config.showInfo) return false;
      return true;
    });
  }

  getMarkers(): DRCMarker[] {
    if (!this.config.enabled || !this.config.showMarkers) return [];

    return this.markers.filter((m) => {
      const violation = this.violations.find((v) => v.id === m.violationId);
      if (!violation) return false;

      if (violation.severity === 'error' && !this.config.showErrors) return false;
      if (violation.severity === 'warning' && !this.config.showWarnings) return false;
      if (violation.severity === 'info' && !this.config.showInfo) return false;
      return true;
    });
  }

  private rebuildMarkers(): void {
    this.markers = this.violations.map((v) => ({
      violationId: v.id,
      position: v.position,
      type: v.type,
      severity: v.severity,
      size: this.getMarkerSize(v.type, v.severity),
    }));
  }

  private getMarkerSize(type: DRCViolation['type'], severity: DRCViolation['severity']): number {
    const baseSize = 8;
    const severityMultiplier = severity === 'error' ? 1.2 : severity === 'warning' ? 1.0 : 0.8;
    const typeMultiplier = type === 'clearance' ? 1.0 : type === 'overlap' ? 1.1 : 1.0;
    return baseSize * severityMultiplier * typeMultiplier;
  }

  getViolationColor(severity: DRCViolation['severity']): string {
    switch (severity) {
      case 'error':
        return '#ef4444';
      case 'warning':
        return '#f59e0b';
      case 'info':
        return '#3b82f6';
      default:
        return '#94a3b8';
    }
  }

  getViolationIcon(type: DRCViolation['type']): string {
    switch (type) {
      case 'clearance':
        return '⚠';
      case 'overlap':
        return '⊗';
      case 'width':
        return '↔';
      case 'unrouted':
        return '→';
      case 'keepout':
        return '⊘';
      case 'via':
        return '⊙';
      case 'disconnected':
        return '⊝';
      default:
        return '•';
    }
  }

  renderOverlay(
    ctx: CanvasRenderingContext2D,
    viewport: { x: number; y: number; zoom: number }
  ): void {
    if (!this.config.enabled) return;

    const visibleViolations = this.getVisibleViolations();
    if (visibleViolations.length === 0) return;

    ctx.save();
    ctx.translate(viewport.x, viewport.y);
    ctx.scale(viewport.zoom, viewport.zoom);
    ctx.globalAlpha = this.config.opacity;

    for (const violation of visibleViolations) {
      this.renderViolation(ctx, violation, viewport.zoom);
    }

    ctx.restore();
  }

  private renderViolation(
    ctx: CanvasRenderingContext2D,
    violation: DRCViolation,
    zoom: number
  ): void {
    const color = this.getViolationColor(violation.severity);
    const isSelected = this.selectedViolation === violation.id;

    // Draw highlight circle
    if (this.config.highlightViolations) {
      ctx.beginPath();
      ctx.arc(violation.position.x, violation.position.y, 10 / zoom, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2 / zoom;
      if (isSelected) {
        ctx.setLineDash([4 / zoom, 4 / zoom]);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Draw marker
    if (this.config.showMarkers) {
      const marker = this.markers.find((m) => m.violationId === violation.id);
      if (marker) {
        this.renderMarker(ctx, marker, color, zoom);
      }
    }
  }

  private renderMarker(
    ctx: CanvasRenderingContext2D,
    marker: DRCMarker,
    color: string,
    zoom: number
  ): void {
    const size = marker.size / zoom;

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(marker.position.x, marker.position.y, size / 2, 0, Math.PI * 2);
    ctx.fill();

    // Draw icon
    ctx.fillStyle = '#ffffff';
    ctx.font = `${size / 2}px Arial`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const icon = this.getViolationIcon(marker.type);
    if (icon) {
      ctx.fillText(icon, marker.position.x, marker.position.y);
    }
  }

  renderTooltip(
    ctx: CanvasRenderingContext2D,
    violation: DRCViolation,
    screenPosition: Point
  ): void {
    const padding = 8;
    const lineHeight = 14;
    const lines = [
      `${violation.type.toUpperCase()}: ${violation.severity.toUpperCase()}`,
      violation.message,
    ];

    ctx.save();
    ctx.font = '11px monospace';

    let maxWidth = 0;
    for (const line of lines) {
      const width = ctx.measureText(line).width;
      maxWidth = Math.max(maxWidth, width);
    }

    const width = maxWidth + padding * 2;
    const height = lines.length * lineHeight + padding * 2;

    // Background
    ctx.fillStyle = 'rgba(10, 16, 24, 0.95)';
    ctx.strokeStyle = this.getViolationColor(violation.severity);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(screenPosition.x, screenPosition.y - height, width, height, 4);
    ctx.fill();
    ctx.stroke();

    // Text
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(
        lines[i] || '',
        screenPosition.x + padding,
        screenPosition.y - height + padding + i * lineHeight
      );
    }

    ctx.restore();
  }

  renderSummary(ctx: CanvasRenderingContext2D, position: Point): void {
    if (!this.config.enabled) return;

    const errorCount = this.getViolationCount('error');
    const warningCount = this.getViolationCount('warning');
    const infoCount = this.getViolationCount('info');

    if (errorCount === 0 && warningCount === 0 && infoCount === 0) return;

    ctx.save();
    ctx.font = '11px monospace';

    const lines = [
      `DRC Summary`,
      `Errors: ${errorCount}`,
      `Warnings: ${warningCount}`,
      `Info: ${infoCount}`,
    ];

    let maxWidth = 0;
    for (const line of lines) {
      const width = ctx.measureText(line).width;
      maxWidth = Math.max(maxWidth, width);
    }

    const padding = 8;
    const lineHeight = 14;
    const width = maxWidth + padding * 2;
    const height = lines.length * lineHeight + padding * 2;

    // Background
    ctx.fillStyle = 'rgba(10, 16, 24, 0.95)';
    ctx.strokeStyle = '#1e2d42';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(position.x, position.y, width, height, 4);
    ctx.fill();
    ctx.stroke();

    // Text
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    for (let i = 0; i < lines.length; i++) {
      const color =
        i === 0
          ? '#22d3ee'
          : i === 1 && errorCount > 0
            ? '#ef4444'
            : i === 2 && warningCount > 0
              ? '#f59e0b'
              : '#94a3b8';
      ctx.fillStyle = color;
      ctx.fillText(lines[i] || '', position.x + padding, position.y + padding + i * lineHeight);
    }

    ctx.restore();
  }

  exportReport(): string {
    const lines = [
      'DRC Report',
      '==========',
      `Total Violations: ${this.violations.length}`,
      `Errors: ${this.getViolationCount('error')}`,
      `Warnings: ${this.getViolationCount('warning')}`,
      `Info: ${this.getViolationCount('info')}`,
      '',
      'Violations:',
    ];

    for (const violation of this.violations) {
      lines.push(`  [${violation.severity.toUpperCase()}] ${violation.type}: ${violation.message}`);
      lines.push(`    Object: ${violation.objectId}`);
      lines.push(
        `    Position: (${violation.position.x.toFixed(3)}, ${violation.position.y.toFixed(3)})`
      );
      lines.push('');
    }

    return lines.join('\n');
  }

  clear(): void {
    this.violations = [];
    this.markers = [];
    this.selectedViolation = null;
  }
}
