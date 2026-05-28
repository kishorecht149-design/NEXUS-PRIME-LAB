// PCB Engine for NEXUS LAB
// Layer management and routing for PCB design

export enum LayerType {
  COPPER_TOP = 'copper_top',
  COPPER_BOTTOM = 'copper_bottom',
  SILKSCREEN_TOP = 'silkscreen_top',
  SILKSCREEN_BOTTOM = 'silkscreen_bottom',
  SOLDERMASK_TOP = 'soldermask_top',
  SOLDERMASK_BOTTOM = 'soldermask_bottom',
  DRILLS = 'drills',
  OUTLINE = 'outline',
  DOCUMENTATION = 'documentation',
}

export interface PCBLayer {
  id: string;
  name: string;
  type: LayerType;
  visible: boolean;
  locked: boolean;
  color: string;
  elements: PCBEElement[];
}

export interface PCBEElement {
  id: string;
  type: 'trace' | 'pad' | 'via' | 'zone' | 'text' | 'line' | 'arc' | 'polygon';
  position: { x: number; y: number };
  width?: number;
  layer: string;
  net?: string;
}

export interface PCBTrace extends PCBEElement {
  type: 'trace';
  path: { x: number; y: number }[];
  width: number;
}

export interface PCBPad extends PCBEElement {
  type: 'pad';
  shape: 'circle' | 'rect' | 'oval' | 'rounded_rect';
  size: { x: number; y: number };
  drill?: number;
}

export interface PCBVia extends PCBEElement {
  type: 'via';
  drill: number;
  layers: string[];
}

export interface PCBZone extends PCBEElement {
  type: 'zone';
  polygon: { x: number; y: number }[];
  net: string;
  clearance: number;
}

export interface RoutingConfig {
  algorithm: 'dijkstra' | 'a_star' | 'lee' | 'orthogonal';
  traceWidth: number;
  viaDiameter: number;
  clearance: number;
  maxAttempts: number;
}

export interface PCBDesign {
  id: string;
  name: string;
  layers: Map<string, PCBLayer>;
  components: Map<string, any>;
  nets: Map<string, string[]>;
  boardSize: { width: number; height: number };
  routingConfig: RoutingConfig;
}

export class PCBEngine {
  private design: PCBDesign;
  private callbacks: Map<string, Function[]> = new Map();

  constructor(id: string, name: string, boardSize: { width: number; height: number }) {
    this.design = {
      id,
      name,
      layers: new Map(),
      components: new Map(),
      nets: new Map(),
      boardSize,
      routingConfig: {
        algorithm: 'a_star',
        traceWidth: 0.2,
        viaDiameter: 0.6,
        clearance: 0.15,
        maxAttempts: 100,
      },
    };

    this.initializeDefaultLayers();
  }

  private initializeDefaultLayers(): void {
    const defaultLayers: PCBLayer[] = [
      {
        id: 'copper_top',
        name: 'Top Copper',
        type: LayerType.COPPER_TOP,
        visible: true,
        locked: false,
        color: '#ff0000',
        elements: [],
      },
      {
        id: 'copper_bottom',
        name: 'Bottom Copper',
        type: LayerType.COPPER_BOTTOM,
        visible: true,
        locked: false,
        color: '#0000ff',
        elements: [],
      },
      {
        id: 'silkscreen_top',
        name: 'Top Silkscreen',
        type: LayerType.SILKSCREEN_TOP,
        visible: true,
        locked: false,
        color: '#ffffff',
        elements: [],
      },
      {
        id: 'silkscreen_bottom',
        name: 'Bottom Silkscreen',
        type: LayerType.SILKSCREEN_BOTTOM,
        visible: true,
        locked: false,
        color: '#ffffff',
        elements: [],
      },
      {
        id: 'soldermask_top',
        name: 'Top Soldermask',
        type: LayerType.SOLDERMASK_TOP,
        visible: true,
        locked: false,
        color: '#00ff00',
        elements: [],
      },
      {
        id: 'soldermask_bottom',
        name: 'Bottom Soldermask',
        type: LayerType.SOLDERMASK_BOTTOM,
        visible: true,
        locked: false,
        color: '#00ff00',
        elements: [],
      },
      {
        id: 'drills',
        name: 'Drills',
        type: LayerType.DRILLS,
        visible: true,
        locked: false,
        color: '#000000',
        elements: [],
      },
      {
        id: 'outline',
        name: 'Board Outline',
        type: LayerType.OUTLINE,
        visible: true,
        locked: false,
        color: '#000000',
        elements: [],
      },
    ];

    defaultLayers.forEach((layer) => {
      this.design.layers.set(layer.id, layer);
    });
  }

  addLayer(layer: PCBLayer): void {
    this.design.layers.set(layer.id, layer);
    this.emit('layerAdded', layer);
  }

  removeLayer(layerId: string): void {
    this.design.layers.delete(layerId);
    this.emit('layerRemoved', layerId);
  }

  getLayer(layerId: string): PCBLayer | undefined {
    return this.design.layers.get(layerId);
  }

  getAllLayers(): PCBLayer[] {
    return Array.from(this.design.layers.values());
  }

  setLayerVisibility(layerId: string, visible: boolean): void {
    const layer = this.design.layers.get(layerId);
    if (layer) {
      layer.visible = visible;
      this.emit('layerVisibilityChanged', { layerId, visible });
    }
  }

  setLayerLocked(layerId: string, locked: boolean): void {
    const layer = this.design.layers.get(layerId);
    if (layer) {
      layer.locked = locked;
      this.emit('layerLockChanged', { layerId, locked });
    }
  }

  addElement(layerId: string, element: PCBEElement): void {
    const layer = this.design.layers.get(layerId);
    if (layer && !layer.locked) {
      element.layer = layerId;
      layer.elements.push(element);
      this.emit('elementAdded', { layerId, element });
    }
  }

  removeElement(layerId: string, elementId: string): void {
    const layer = this.design.layers.get(layerId);
    if (layer && !layer.locked) {
      const index = layer.elements.findIndex((e) => e.id === elementId);
      if (index > -1) {
        layer.elements.splice(index, 1);
        this.emit('elementRemoved', { layerId, elementId });
      }
    }
  }

  addTrace(layerId: string, trace: PCBTrace): void {
    this.addElement(layerId, trace);
  }

  addPad(layerId: string, pad: PCBPad): void {
    const element: PCBEElement = {
      id: pad.id,
      type: pad.type,
      position: pad.position,
      layer: layerId,
      net: pad.net,
    };
    this.addElement(layerId, element);
  }

  addVia(via: PCBVia): void {
    this.addElement('drills', via);
  }

  addZone(layerId: string, zone: PCBZone): void {
    const element: PCBEElement = {
      id: zone.id || `zone_${Date.now()}`,
      type: zone.type,
      position: zone.position || { x: 0, y: 0 },
      layer: layerId,
      net: zone.net,
    };
    this.addElement(layerId, element);
  }

  async routeNet(netName: string, startPin: string, endPin: string): Promise<PCBTrace[]> {
    const config = this.design.routingConfig;
    const traces: PCBTrace[] = [];

    try {
      // Route the net using the configured algorithm
      // This is a placeholder - in production, implement actual routing algorithms
      const path = await this.calculateRoute(startPin, endPin, config);

      if (path.length > 0) {
        const trace: PCBTrace = {
          id: `trace_${netName}_${Date.now()}`,
          type: 'trace',
          position: path[0] || { x: 0, y: 0 },
          path,
          width: config.traceWidth,
          layer: 'copper_top',
          net: netName,
        };

        this.addTrace('copper_top', trace);
        traces.push(trace);
      }

      this.emit('netRouted', { netName, traces });
      return traces;
    } catch (error) {
      this.emit('routingError', { netName, error });
      return [];
    }
  }

  async autoRouteAllNets(): Promise<{ netName: string; traces: PCBTrace[] }[]> {
    const results: { netName: string; traces: PCBTrace[] }[] = [];

    for (const [netName, pins] of this.design.nets) {
      if (pins.length >= 2) {
        for (let i = 0; i < pins.length - 1; i++) {
          const startPin = pins[i];
          const endPin = pins[i + 1];
          if (startPin && endPin) {
            const traces = await this.routeNet(netName, startPin, endPin);
            results.push({ netName, traces });
          }
        }
      }
    }

    return results;
  }

  private async calculateRoute(
    _start: string,
    _end: string,
    _config: RoutingConfig
  ): Promise<{ x: number; y: number }[]> {
    // Calculate route using the configured algorithm
    // This is a placeholder - in production, implement actual routing algorithms
    return [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ];
  }

  addComponent(id: string, component: any): void {
    this.design.components.set(id, component);
    this.emit('componentAdded', { id, component });
  }

  removeComponent(id: string): void {
    this.design.components.delete(id);
    this.emit('componentRemoved', id);
  }

  addNet(name: string, pins: string[]): void {
    this.design.nets.set(name, pins);
    this.emit('netAdded', { name, pins });
  }

  removeNet(name: string): void {
    this.design.nets.delete(name);
    this.emit('netRemoved', name);
  }

  setRoutingConfig(config: Partial<RoutingConfig>): void {
    this.design.routingConfig = { ...this.design.routingConfig, ...config };
    this.emit('routingConfigChanged', this.design.routingConfig);
  }

  getRoutingConfig(): RoutingConfig {
    return { ...this.design.routingConfig };
  }

  setBoardSize(size: { width: number; height: number }): void {
    this.design.boardSize = size;
    this.emit('boardSizeChanged', size);
  }

  getBoardSize(): { width: number; height: number } {
    return { ...this.design.boardSize };
  }

  getDesign(): PCBDesign {
    return {
      ...this.design,
      layers: new Map(this.design.layers),
      components: new Map(this.design.components),
      nets: new Map(this.design.nets),
    };
  }

  exportGerber(layerId: string): string {
    const layer = this.design.layers.get(layerId);
    if (!layer) return '';

    // Export layer to Gerber format
    // This is a placeholder - in production, implement actual Gerber export
    return `Gerber export for ${layer.name}`;
  }

  exportAllGerbers(): Map<string, string> {
    const gerbers = new Map<string, string>();
    this.design.layers.forEach((_layer, id) => {
      gerbers.set(id, this.exportGerber(id));
    });
    return gerbers;
  }

  on(event: string, callback: Function): void {
    if (!this.callbacks.has(event)) {
      this.callbacks.set(event, []);
    }
    this.callbacks.get(event)!.push(callback);
  }

  off(event: string, callback: Function): void {
    const callbacks = this.callbacks.get(event);
    if (callbacks) {
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  private emit(event: string, data?: any): void {
    const callbacks = this.callbacks.get(event);
    if (callbacks) {
      callbacks.forEach((callback) => {
        callback(data);
      });
    }
  }
}

export class PCBManager {
  private designs: Map<string, PCBEngine> = new Map();

  createDesign(id: string, name: string, boardSize: { width: number; height: number }): PCBEngine {
    const design = new PCBEngine(id, name, boardSize);
    this.designs.set(id, design);
    return design;
  }

  getDesign(id: string): PCBEngine | undefined {
    return this.designs.get(id);
  }

  deleteDesign(id: string): void {
    this.designs.delete(id);
  }

  getAllDesigns(): PCBEngine[] {
    return Array.from(this.designs.values());
  }
}

// Singleton instance
export const pcbManager = new PCBManager();
