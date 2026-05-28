'use client';

export enum LayerType {
  COPPER = 'copper',
  SILKSCREEN = 'silkscreen',
  SOLDER_MASK = 'solder_mask',
  DRILL = 'drill',
  MECHANICAL = 'mechanical',
  ASSEMBLY = 'assembly',
  BOARD_OUTLINE = 'board_outline',
}

export interface Layer {
  id: string;
  name: string;
  type: LayerType;
  visible: boolean;
  opacity: number;
  color: string;
  order: number;
  isRoutingLayer: boolean;
  isSignalLayer: boolean;
  isPlaneLayer: boolean;
}

export interface LayerConfig {
  layers: Layer[];
  activeLayer: string;
  layerFilter: string[];
}

export class LayerManagement {
  private config: LayerConfig;
  private defaultLayers: Layer[] = [
    {
      id: 'top-copper',
      name: 'Top Copper',
      type: LayerType.COPPER,
      visible: true,
      opacity: 1.0,
      color: '#ef4444',
      order: 0,
      isRoutingLayer: true,
      isSignalLayer: true,
      isPlaneLayer: false,
    },
    {
      id: 'top-silkscreen',
      name: 'Top Silkscreen',
      type: LayerType.SILKSCREEN,
      visible: true,
      opacity: 0.8,
      color: '#e5e7eb',
      order: 1,
      isRoutingLayer: false,
      isSignalLayer: false,
      isPlaneLayer: false,
    },
    {
      id: 'top-mask',
      name: 'Top Solder Mask',
      type: LayerType.SOLDER_MASK,
      visible: true,
      opacity: 0.5,
      color: '#10b981',
      order: 2,
      isRoutingLayer: false,
      isSignalLayer: false,
      isPlaneLayer: false,
    },
    {
      id: 'inner1-copper',
      name: 'Inner 1',
      type: LayerType.COPPER,
      visible: true,
      opacity: 1.0,
      color: '#f97316',
      order: 3,
      isRoutingLayer: true,
      isSignalLayer: true,
      isPlaneLayer: false,
    },
    {
      id: 'inner2-copper',
      name: 'Inner 2',
      type: LayerType.COPPER,
      visible: true,
      opacity: 1.0,
      color: '#eab308',
      order: 4,
      isRoutingLayer: true,
      isSignalLayer: true,
      isPlaneLayer: false,
    },
    {
      id: 'bottom-mask',
      name: 'Bottom Solder Mask',
      type: LayerType.SOLDER_MASK,
      visible: true,
      opacity: 0.5,
      color: '#06b6d4',
      order: 5,
      isRoutingLayer: false,
      isSignalLayer: false,
      isPlaneLayer: false,
    },
    {
      id: 'bottom-silkscreen',
      name: 'Bottom Silkscreen',
      type: LayerType.SILKSCREEN,
      visible: true,
      opacity: 0.8,
      color: '#64748b',
      order: 6,
      isRoutingLayer: false,
      isSignalLayer: false,
      isPlaneLayer: false,
    },
    {
      id: 'bottom-copper',
      name: 'Bottom Copper',
      type: LayerType.COPPER,
      visible: true,
      opacity: 1.0,
      color: '#3b82f6',
      order: 7,
      isRoutingLayer: true,
      isSignalLayer: true,
      isPlaneLayer: false,
    },
    {
      id: 'board-outline',
      name: 'Board Outline',
      type: LayerType.BOARD_OUTLINE,
      visible: true,
      opacity: 1.0,
      color: '#f59e0b',
      order: 8,
      isRoutingLayer: false,
      isSignalLayer: false,
      isPlaneLayer: false,
    },
    {
      id: 'drill',
      name: 'Drill Layer',
      type: LayerType.DRILL,
      visible: true,
      opacity: 0.7,
      color: '#a855f7',
      order: 9,
      isRoutingLayer: false,
      isSignalLayer: false,
      isPlaneLayer: false,
    },
    {
      id: 'mechanical-1',
      name: 'Mechanical 1',
      type: LayerType.MECHANICAL,
      visible: false,
      opacity: 0.5,
      color: '#6b7280',
      order: 10,
      isRoutingLayer: false,
      isSignalLayer: false,
      isPlaneLayer: false,
    },
    {
      id: 'assembly-top',
      name: 'Assembly Top',
      type: LayerType.ASSEMBLY,
      visible: false,
      opacity: 0.6,
      color: '#84cc16',
      order: 11,
      isRoutingLayer: false,
      isSignalLayer: false,
      isPlaneLayer: false,
    },
  ];

  constructor() {
    this.config = {
      layers: [...this.defaultLayers],
      activeLayer: 'top-copper',
      layerFilter: [],
    };
  }

  getConfig(): LayerConfig {
    return {
      layers: [...this.config.layers],
      activeLayer: this.config.activeLayer,
      layerFilter: [...this.config.layerFilter],
    };
  }

  getLayers(): Layer[] {
    return [...this.config.layers].sort((a, b) => a.order - b.order);
  }

  getLayer(id: string): Layer | null {
    return this.config.layers.find((l) => l.id === id) || null;
  }

  getActiveLayer(): Layer | null {
    return this.getLayer(this.config.activeLayer);
  }

  setActiveLayer(id: string): void {
    const layer = this.getLayer(id);
    if (layer && layer.isRoutingLayer) {
      this.config.activeLayer = id;
    }
  }

  toggleLayerVisibility(id: string): void {
    const layer = this.getLayer(id);
    if (layer) {
      layer.visible = !layer.visible;
    }
  }

  setLayerVisibility(id: string, visible: boolean): void {
    const layer = this.getLayer(id);
    if (layer) {
      layer.visible = visible;
    }
  }

  setLayerOpacity(id: string, opacity: number): void {
    const layer = this.getLayer(id);
    if (layer) {
      layer.opacity = Math.max(0, Math.min(1, opacity));
    }
  }

  setLayerColor(id: string, color: string): void {
    const layer = this.getLayer(id);
    if (layer) {
      layer.color = color;
    }
  }

  moveLayer(id: string, newOrder: number): void {
    const layer = this.getLayer(id);
    if (!layer) return;

    const oldOrder = layer.order;
    layer.order = newOrder;

    // Adjust other layers
    for (const l of this.config.layers) {
      if (l.id === id) continue;
      if (oldOrder < newOrder) {
        if (l.order > oldOrder && l.order <= newOrder) {
          l.order--;
        }
      } else {
        if (l.order >= newOrder && l.order < oldOrder) {
          l.order++;
        }
      }
    }
  }

  addLayer(layer: Layer): void {
    this.config.layers.push(layer);
  }

  removeLayer(id: string): void {
    const index = this.config.layers.findIndex((l) => l.id === id);
    if (index !== -1) {
      this.config.layers.splice(index, 1);
    }
  }

  getRoutingLayers(): Layer[] {
    return this.config.layers.filter((l) => l.isRoutingLayer);
  }

  getSignalLayers(): Layer[] {
    return this.config.layers.filter((l) => l.isSignalLayer);
  }

  getPlaneLayers(): Layer[] {
    return this.config.layers.filter((l) => l.isPlaneLayer);
  }

  getCopperLayers(): Layer[] {
    return this.config.layers.filter((l) => l.type === LayerType.COPPER);
  }

  getVisibleLayers(): Layer[] {
    return this.config.layers.filter((l) => l.visible);
  }

  setLayerFilter(layerIds: string[]): void {
    this.config.layerFilter = layerIds;
  }

  getLayerFilter(): string[] {
    return [...this.config.layerFilter];
  }

  isLayerFiltered(id: string): boolean {
    if (this.config.layerFilter.length === 0) return false;
    return !this.config.layerFilter.includes(id);
  }

  toggleLayerFilter(id: string): void {
    const index = this.config.layerFilter.indexOf(id);
    if (index !== -1) {
      this.config.layerFilter.splice(index, 1);
    } else {
      this.config.layerFilter.push(id);
    }
  }

  clearLayerFilter(): void {
    this.config.layerFilter = [];
  }

  showAllLayers(): void {
    for (const layer of this.config.layers) {
      layer.visible = true;
    }
  }

  hideAllLayers(): void {
    for (const layer of this.config.layers) {
      layer.visible = false;
    }
  }

  showOnlyCopperLayers(): void {
    for (const layer of this.config.layers) {
      layer.visible = layer.type === LayerType.COPPER;
    }
  }

  showOnlyRoutingLayers(): void {
    for (const layer of this.config.layers) {
      layer.visible = layer.isRoutingLayer;
    }
  }

  getNextRoutingLayer(currentLayerId: string): Layer | null {
    const routingLayers = this.getRoutingLayers();
    const currentIndex = routingLayers.findIndex((l) => l.id === currentLayerId);
    const nextIndex = (currentIndex + 1) % routingLayers.length;
    return routingLayers[nextIndex] || null;
  }

  getPreviousRoutingLayer(currentLayerId: string): Layer | null {
    const routingLayers = this.getRoutingLayers();
    const currentIndex = routingLayers.findIndex((l) => l.id === currentLayerId);
    const prevIndex = (currentIndex - 1 + routingLayers.length) % routingLayers.length;
    return routingLayers[prevIndex] || null;
  }

  getLayerByName(name: string): Layer | null {
    return this.config.layers.find((l) => l.name === name) || null;
  }

  getLayersByType(type: LayerType): Layer[] {
    return this.config.layers.filter((l) => l.type === type);
  }

  resetToDefaults(): void {
    this.config.layers = JSON.parse(JSON.stringify(this.defaultLayers));
    this.config.activeLayer = 'top-copper';
    this.config.layerFilter = [];
  }

  exportConfig(): string {
    return JSON.stringify(this.config, null, 2);
  }

  importConfig(configJson: string): void {
    try {
      const config = JSON.parse(configJson);
      this.config = config;
    } catch (error) {
      console.error('Failed to import layer config:', error);
    }
  }

  getLayerCount(): number {
    return this.config.layers.length;
  }

  getVisibleLayerCount(): number {
    return this.config.layers.filter((l) => l.visible).length;
  }

  getLayerSummary(): string {
    const lines = [
      'Layer Summary',
      '==============',
      `Total Layers: ${this.getLayerCount()}`,
      `Visible Layers: ${this.getVisibleLayerCount()}`,
      `Active Layer: ${this.getActiveLayer()?.name || 'None'}`,
      '',
      'Routing Layers:',
    ];

    for (const layer of this.getRoutingLayers()) {
      const status = layer.visible ? '✓' : '✗';
      const active = layer.id === this.config.activeLayer ? ' [ACTIVE]' : '';
      lines.push(`  ${status} ${layer.name}${active}`);
    }

    lines.push('');
    lines.push('Other Layers:');

    for (const layer of this.config.layers.filter((l) => !l.isRoutingLayer)) {
      const status = layer.visible ? '✓' : '✗';
      lines.push(`  ${status} ${layer.name}`);
    }

    return lines.join('\n');
  }
}
