import componentRegistry from '@nexus/electronics-registry';
import { ComponentModel, Vector2 } from '@nexus/electronics-types';
import { WiringEngine } from '@nexus/electronics-wiring';

// ============================================================================
// BREADBOARD LAYOUT
// ============================================================================

export interface BreadboardRow {
  id: string;
  type: 'power' | 'ground' | 'terminal' | 'signal';
  columns: BreadboardColumn[];
}

export interface BreadboardColumn {
  id: string;
  connected: boolean;
  componentId?: string;
  pinId?: string;
  voltage: number;
}

export interface BreadboardLayout {
  rows: BreadboardRow[];
  powerRails: { top: string[]; bottom: string[] };
  groundRails: { top: string[]; bottom: string[] };
  terminalStrips: { left: string[]; right: string[] };
}

// ============================================================================
// BREADBOARD SIMULATION ENGINE
// ============================================================================

export class BreadboardSimulation {
  private wiringEngine: WiringEngine;
  private layout: BreadboardLayout;
  private componentPositions: Map<string, Vector2>;
  private powered: boolean = false;

  constructor() {
    this.wiringEngine = new WiringEngine();
    this.layout = this.createDefaultLayout();
    this.componentPositions = new Map();
  }

  // ============================================================================
  // LAYOUT MANAGEMENT
  // ============================================================================

  private createDefaultLayout(): BreadboardLayout {
    const rows: BreadboardRow[] = [];

    // Power rail (top)
    const powerRailTop: BreadboardColumn[] = [];
    for (let i = 0; i < 30; i++) {
      powerRailTop.push({
        id: `power-top-${i}`,
        connected: false,
        voltage: 5.0,
      });
    }
    rows.push({
      id: 'power-top',
      type: 'power',
      columns: powerRailTop,
    });

    // Signal rows (a-b, c-d, e-f)
    for (let row = 0; row < 30; row++) {
      const columns: BreadboardColumn[] = [];
      for (let col = 0; col < 5; col++) {
        columns.push({
          id: `signal-${row}-${col}`,
          connected: false,
          voltage: 0,
        });
      }
      rows.push({
        id: `signal-${row}`,
        type: 'signal',
        columns,
      });
    }

    // Ground rail (bottom)
    const groundRailBottom: BreadboardColumn[] = [];
    for (let i = 0; i < 30; i++) {
      groundRailBottom.push({
        id: `ground-bottom-${i}`,
        connected: false,
        voltage: 0,
      });
    }
    rows.push({
      id: 'ground-bottom',
      type: 'ground',
      columns: groundRailBottom,
    });

    return {
      rows,
      powerRails: {
        top: powerRailTop.map((c) => c.id),
        bottom: [],
      },
      groundRails: {
        top: [],
        bottom: groundRailBottom.map((c) => c.id),
      },
      terminalStrips: {
        left: [],
        right: [],
      },
    };
  }

  getLayout(): BreadboardLayout {
    return this.layout;
  }

  // ============================================================================
  // COMPONENT PLACEMENT
  // ============================================================================

  placeComponent(componentId: string, position: Vector2): void {
    const component = componentRegistry.get(componentId);
    if (!component) {
      throw new Error(`Component ${componentId} not found in registry`);
    }

    this.wiringEngine.addComponent(component, position);
    this.componentPositions.set(componentId, position);
    this.updateLayoutWithComponent(component, position);
  }

  removeComponent(componentId: string): void {
    this.wiringEngine.removeComponent(componentId);
    this.componentPositions.delete(componentId);
    this.updateLayoutWithoutComponent(componentId);
  }

  private updateLayoutWithComponent(component: ComponentModel, position: Vector2): void {
    // Map component pins to breadboard columns
    for (const pin of component.pins) {
      const columnId = this.findNearestColumn(position.x + pin.position.x, position.y + pin.position.y);
      if (columnId) {
        this.setColumnOccupied(columnId, component.id, pin.id);
      }
    }
  }

  private updateLayoutWithoutComponent(componentId: string): void {
    // Clear component from all columns
    for (const row of this.layout.rows) {
      for (const column of row.columns) {
        if (column.componentId === componentId) {
          column.componentId = undefined;
          column.pinId = undefined;
          column.connected = false;
          column.voltage = 0;
        }
      }
    }
  }

  private setColumnOccupied(columnId: string, componentId: string, pinId: string): void {
    for (const row of this.layout.rows) {
      for (const column of row.columns) {
        if (column.id === columnId) {
          column.componentId = componentId;
          column.pinId = pinId;
          column.connected = true;
          return;
        }
      }
    }
  }

  private findNearestColumn(x: number, y: number): string | null {
    let nearestId: string | null = null;
    let minDistance = Infinity;

    for (const row of this.layout.rows) {
      for (const column of row.columns) {
        const colIndex = row.columns.indexOf(column);
        const rowIndex = this.layout.rows.indexOf(row);
        const columnX = colIndex * 20;
        const columnY = rowIndex * 20;

        const distance = Math.sqrt(Math.pow(x - columnX, 2) + Math.pow(y - columnY, 2));

        if (distance < minDistance && distance < 15) {
          minDistance = distance;
          nearestId = column.id;
        }
      }
    }

    return nearestId;
  }

  // ============================================================================
  // WIRING
  // ============================================================================

  connectWires(componentId1: string, pinId1: string, componentId2: string, pinId2: string): void {
    this.wiringEngine.connectPins(componentId1, pinId1, componentId2, pinId2);
  }

  disconnectWires(componentId1: string, pinId1: string, componentId2: string, pinId2: string): void {
    this.wiringEngine.disconnectPins(componentId1, pinId1, componentId2, pinId2);
  }

  // ============================================================================
  // SIMULATION
  // ============================================================================

  powerOn(): void {
    this.powered = true;
    this.propagatePower();
  }

  powerOff(): void {
    this.powered = false;
    this.clearVoltages();
  }

  private propagatePower(): void {
    if (!this.powered) return;

    const circuit = this.wiringEngine.getCircuit();

    // Set power rail voltage
    for (const powerId of this.layout.powerRails.top) {
      this.setColumnVoltage(powerId, 5.0);
    }

    // Set ground rail voltage
    for (const groundId of this.layout.groundRails.bottom) {
      this.setColumnVoltage(groundId, 0);
    }

    // Propagate signal through connected components
    for (const net of circuit.nets) {
      if (net.isPower) {
        for (const nodeId of net.nodes) {
          const node = circuit.nodes.find((n: any) => n.id === nodeId);
          if (node) {
            this.setColumnVoltageFromNode(node.id, 5.0);
          }
        }
      } else if (net.isGround) {
        for (const nodeId of net.nodes) {
          const node = circuit.nodes.find((n: any) => n.id === nodeId);
          if (node) {
            this.setColumnVoltageFromNode(node.id, 0);
          }
        }
      }
    }
  }

  private clearVoltages(): void {
    for (const row of this.layout.rows) {
      for (const column of row.columns) {
        if (row.type !== 'power' && row.type !== 'ground') {
          column.voltage = 0;
        }
      }
    }
  }

  private setColumnVoltage(columnId: string, voltage: number): void {
    for (const row of this.layout.rows) {
      for (const column of row.columns) {
        if (column.id === columnId) {
          column.voltage = voltage;
          return;
        }
      }
    }
  }

  private setColumnVoltageFromNode(nodeId: string, voltage: number): void {
    // Find column associated with this node
    for (const row of this.layout.rows) {
      for (const column of row.columns) {
        if (column.componentId && column.pinId) {
          const circuitNodes = this.wiringEngine.getCircuit().nodes;
          const node = circuitNodes.find(
            (n: any) => n.componentId === column.componentId && n.pinId === column.pinId
          );
          if (node && node.id === nodeId) {
            column.voltage = voltage;
          }
        }
      }
    }
  }

  // ============================================================================
  // ANALYSIS
  // ============================================================================

  analyzeCircuit(): {
    components: number;
    connections: number;
    nets: number;
    errors: string[];
  } {
    const connectivity = this.wiringEngine.analyzeConnectivity();
    const errors: string[] = [];

    for (const floatingNet of connectivity.floatingNets) {
      errors.push(`Floating net detected: ${floatingNet}`);
    }

    for (const shortCircuit of connectivity.shortCircuits) {
      errors.push(`Short circuit detected: ${shortCircuit}`);
    }

    return {
      components: this.wiringEngine.getAllComponents().length,
      connections: this.wiringEngine.getCircuit().edges.length,
      nets: connectivity.connectedComponents,
      errors,
    };
  }

  // ============================================================================
  // EXPORT/IMPORT
  // ============================================================================

  exportCircuit(): string {
    return this.wiringEngine.exportToJSON();
  }

  importCircuit(json: string): void {
    this.wiringEngine.importFromJSON(json);
    this.rebuildLayoutFromCircuit();
  }

  private rebuildLayoutFromCircuit(): void {
    const components = this.wiringEngine.getAllComponents();

    // Clear current layout
    this.layout = this.createDefaultLayout();

    // Rebuild layout from circuit
    for (const component of components) {
      const position = this.componentPositions.get(component.id);
      if (position) {
        this.updateLayoutWithComponent(component, position);
      }
    }
  }

  // ============================================================================
  // UTILITY
  // ============================================================================

  getWiringEngine(): WiringEngine {
    return this.wiringEngine;
  }

  isPowered(): boolean {
    return this.powered;
  }

  clear(): void {
    this.wiringEngine.clear();
    this.layout = this.createDefaultLayout();
    this.componentPositions.clear();
    this.powered = false;
  }
}
