// Dual Visualization Engine for NEXUS LAB
// Supports both Symbol Mode (schematic) and Hyper-Real Mode (physical)

export enum VisualizationMode {
  SYMBOL = 'symbol',
  HYPER_REAL = 'hyper_real',
}

export interface VisualizationAsset {
  mode: VisualizationMode;
  svg?: string;
  modelUrl?: string;
  thumbnail?: string;
  metadata: {
    width: number;
    height: number;
    scale: number;
    rotation: number;
  };
}

export interface ComponentVisualization {
  componentId: string;
  symbolAsset: VisualizationAsset;
  hyperRealAsset: VisualizationAsset;
  pinAnchors: {
    pinId: string;
    symbolPosition: { x: number; y: number };
    hyperRealPosition: { x: number; y: number; z: number };
  }[];
}

export class VisualizationEngine {
  private visualizations: Map<string, ComponentVisualization> = new Map();

  registerVisualization(visualization: ComponentVisualization): void {
    this.visualizations.set(visualization.componentId, visualization);
  }

  getVisualization(componentId: string): ComponentVisualization | undefined {
    return this.visualizations.get(componentId);
  }

  renderSymbol(componentId: string, ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
    const viz = this.visualizations.get(componentId);
    if (!viz) return;

    const asset = viz.symbolAsset;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Render SVG-based symbol
    if (asset.svg) {
      this.renderSVG(ctx, asset.svg, asset.metadata);
    }

    // Render pin anchors
    viz.pinAnchors.forEach((anchor) => {
      const pos = anchor.symbolPosition;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#00f0ff';
      ctx.fill();
    });

    ctx.restore();
  }

  renderHyperReal(componentId: string, ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
    const viz = this.visualizations.get(componentId);
    if (!viz) return;

    const asset = viz.hyperRealAsset;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Render hyper-real visual (placeholder for 3D/WebGL)
    if (asset.modelUrl) {
      this.render3DModel(ctx, asset.modelUrl, asset.metadata);
    } else if (asset.svg) {
      this.renderSVG(ctx, asset.svg, asset.metadata);
    }

    // Render pin anchors
    viz.pinAnchors.forEach((anchor) => {
      const pos = anchor.hyperRealPosition;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#00f0ff';
      ctx.fill();
    });

    ctx.restore();
  }

  private renderSVG(ctx: CanvasRenderingContext2D, _svg: string, metadata: any): void {
    // Parse and render SVG content
    // This is a simplified implementation - in production, use a proper SVG parser
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, metadata.width, metadata.height);
  }

  private render3DModel(ctx: CanvasRenderingContext2D, _modelUrl: string, metadata: any): void {
    // Placeholder for 3D model rendering
    // In production, this would use Three.js or WebGL
    ctx.fillStyle = '#0b132b';
    ctx.fillRect(0, 0, metadata.width, metadata.height);
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, metadata.width, metadata.height);
  }

  switchMode(_mode: VisualizationMode): void {
    // Handle mode switching logic
    // This would trigger re-rendering of all components in the new mode
  }
}

// Singleton instance
export const visualizationEngine = new VisualizationEngine();
