import {
    CircuitEdge,
    CircuitGraph,
    CircuitNode,
    ComponentModel,
    Net,
    PinType,
    Vector2,
} from '@nexus/electronics-types';

// ============================================================================
// WIRING ENGINE
// ============================================================================

export class WiringEngine {
  private circuit: CircuitGraph;
  private componentMap: Map<string, ComponentModel>;
  private nextNodeId: number = 0;
  private nextEdgeId: number = 0;
  private nextNetId: number = 0;

  constructor() {
    this.circuit = {
      nodes: [],
      edges: [],
      nets: [],
      groundNode: '',
      powerRails: [],
    };
    this.componentMap = new Map();
  }

  // ============================================================================
  // COMPONENT MANAGEMENT
  // ============================================================================

  addComponent(component: ComponentModel, position: Vector2): string {
    this.componentMap.set(component.id, component);

    // Create nodes for each pin
    for (const pin of component.pins) {
      const nodeId = this.generateNodeId();
      const node: CircuitNode = {
        id: nodeId,
        componentId: component.id,
        pinId: pin.id,
        position: {
          x: position.x + pin.position.x,
          y: position.y + pin.position.y,
        },
        voltage: 0,
        current: 0,
      };
      this.circuit.nodes.push(node);
    }

    return component.id;
  }

  removeComponent(componentId: string): void {
    this.componentMap.delete(componentId);
    this.circuit.nodes = this.circuit.nodes.filter(
      (n: CircuitNode) => n.componentId !== componentId
    );
    this.circuit.edges = this.circuit.edges.filter(
      (e: CircuitEdge) => {
        const fromNode = this.circuit.nodes.find((n: CircuitNode) => n.id === e.fromNode);
        const toNode = this.circuit.nodes.find((n: CircuitNode) => n.id === e.toNode);
        return fromNode?.componentId !== componentId && toNode?.componentId !== componentId;
      }
    );
    this.rebuildNets();
  }

  getComponent(componentId: string): ComponentModel | undefined {
    return this.componentMap.get(componentId);
  }

  getAllComponents(): ComponentModel[] {
    return Array.from(this.componentMap.values());
  }

  // ============================================================================
  // WIRING OPERATIONS
  // ============================================================================

  connectPins(componentId1: string, pinId1: string, componentId2: string, pinId2: string): string {
    const node1 = this.circuit.nodes.find(
      (n: CircuitNode) => n.componentId === componentId1 && n.pinId === pinId1
    );
    const node2 = this.circuit.nodes.find(
      (n: CircuitNode) => n.componentId === componentId2 && n.pinId === pinId2
    );

    if (!node1 || !node2) {
      throw new Error('Pins not found');
    }

    const edgeId = this.generateEdgeId();
    const edge: CircuitEdge = {
      id: edgeId,
      fromNode: node1.id,
      toNode: node2.id,
      resistance: 0,
      inductance: 0,
      capacitance: 0,
      wirePath: [node1.position, node2.position],
    };

    this.circuit.edges.push(edge);
    this.rebuildNets();

    return edgeId;
  }

  disconnectPins(componentId1: string, pinId1: string, componentId2: string, pinId2: string): void {
    const node1 = this.circuit.nodes.find(
      (n: CircuitNode) => n.componentId === componentId1 && n.pinId === pinId1
    );
    const node2 = this.circuit.nodes.find(
      (n: CircuitNode) => n.componentId === componentId2 && n.pinId === pinId2
    );

    if (!node1 || !node2) {
      return;
    }

    this.circuit.edges = this.circuit.edges.filter(
      (e: CircuitEdge) => !(e.fromNode === node1.id && e.toNode === node2.id) &&
             !(e.fromNode === node2.id && e.toNode === node1.id)
    );
    this.rebuildNets();
  }

  addWirePath(edgeId: string, path: Vector2[]): void {
    const edge = this.circuit.edges.find((e: CircuitEdge) => e.id === edgeId);
    if (edge) {
      edge.wirePath = path;
    }
  }

  // ============================================================================
  // NET MANAGEMENT
  // ============================================================================

  private rebuildNets(): void {
    // Build adjacency list
    const adjacency = new Map<string, string[]>();
    for (const edge of this.circuit.edges) {
      if (!adjacency.has(edge.fromNode)) {
        adjacency.set(edge.fromNode, []);
      }
      if (!adjacency.has(edge.toNode)) {
        adjacency.set(edge.toNode, []);
      }
      adjacency.get(edge.fromNode)!.push(edge.toNode);
      adjacency.get(edge.toNode)!.push(edge.fromNode);
    }

    // Find connected components (nets) using BFS
    const visited = new Set<string>();
    const nets: Net[] = [];

    for (const node of this.circuit.nodes) {
      if (visited.has(node.id)) {
        continue;
      }

      const netNodes: string[] = [];
      const queue: string[] = [node.id];
      visited.add(node.id);

      while (queue.length > 0) {
        const current = queue.shift()!;
        netNodes.push(current);

        const neighbors = adjacency.get(current) || [];
        for (const neighbor of neighbors) {
          if (!visited.has(neighbor)) {
            visited.add(neighbor);
            queue.push(neighbor);
          }
        }
      }

      // Determine if this is a power or ground net
      const isGround = this.isGroundNet(netNodes);
      const isPower = this.isPowerNet(netNodes);

      const net: Net = {
        id: this.generateNetId(),
        nodes: netNodes,
        voltage: 0,
        isGround,
        isPower,
        name: isGround ? 'GND' : isPower ? 'VCC' : `NET${nets.length + 1}`,
      };

      nets.push(net);

      if (isGround && !this.circuit.groundNode) {
        this.circuit.groundNode = net.id;
      }
    }

    this.circuit.nets = nets;
  }

  private isGroundNet(nodeIds: string[]): boolean {
    for (const nodeId of nodeIds) {
      const node = this.circuit.nodes.find((n: CircuitNode) => n.id === nodeId);
      if (node) {
        const component = this.componentMap.get(node.componentId);
        if (component) {
          const pin = component.pins.find((p) => p.id === node.pinId);
          if (pin && pin.type === PinType.GROUND) {
            return true;
          }
        }
      }
    }
    return false;
  }

  private isPowerNet(nodeIds: string[]): boolean {
    for (const nodeId of nodeIds) {
      const node = this.circuit.nodes.find((n: CircuitNode) => n.id === nodeId);
      if (node) {
        const component = this.componentMap.get(node.componentId);
        if (component) {
          const pin = component.pins.find((p) => p.id === node.pinId);
          if (pin && pin.type === PinType.POWER) {
            return true;
          }
        }
      }
    }
    return false;
  }

  getNets(): Net[] {
    return this.circuit.nets;
  }

  getNet(netId: string): Net | undefined {
    return this.circuit.nets.find((n) => n.id === netId);
  }

  // ============================================================================
  // CIRCUIT ANALYSIS
  // ============================================================================

  analyzeConnectivity(): {
    connectedComponents: number;
    floatingNets: string[];
    shortCircuits: string[];
  } {
    const floatingNets: string[] = [];
    const shortCircuits: string[] = [];

    // Check for floating nets (nets with only one node)
    for (const net of this.circuit.nets) {
      if (net.nodes.length === 1) {
        floatingNets.push(net.id);
      }
    }

    // Check for short circuits (power connected directly to ground)
    for (const net of this.circuit.nets) {
      if (net.isPower && net.isGround) {
        shortCircuits.push(net.id);
      }
    }

    return {
      connectedComponents: this.circuit.nets.length,
      floatingNets,
      shortCircuits,
    };
  }

  tracePath(startNodeId: string, endNodeId: string): string[] | null {
    const adjacency = new Map<string, string[]>();
    for (const edge of this.circuit.edges) {
      if (!adjacency.has(edge.fromNode)) {
        adjacency.set(edge.fromNode, []);
      }
      if (!adjacency.has(edge.toNode)) {
        adjacency.set(edge.toNode, []);
      }
      adjacency.get(edge.fromNode)!.push(edge.toNode);
      adjacency.get(edge.toNode)!.push(edge.fromNode);
    }

    // BFS to find path
    const visited = new Set<string>();
    const parent = new Map<string, string>();
    const queue: string[] = [startNodeId];
    visited.add(startNodeId);

    while (queue.length > 0) {
      const current = queue.shift()!;

      if (current === endNodeId) {
        // Reconstruct path
        const path: string[] = [];
        let node = endNodeId;
        while (node !== startNodeId) {
          path.unshift(node);
          node = parent.get(node)!;
        }
        path.unshift(startNodeId);
        return path;
      }

      const neighbors = adjacency.get(current) || [];
      for (const neighbor of neighbors) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          parent.set(neighbor, current);
          queue.push(neighbor);
        }
      }
    }

    return null;
  }

  // ============================================================================
  // SIGNAL PROPAGATION
  // ============================================================================

  propagateSignal(sourceNodeId: string, voltage: number): Map<string, number> {
    const voltages = new Map<string, number>();
    const visited = new Set<string>();
    const queue: string[] = [sourceNodeId];
    visited.add(sourceNodeId);
    voltages.set(sourceNodeId, voltage);

    while (queue.length > 0) {
      const current = queue.shift()!;

      // Find connected nodes
      for (const edge of this.circuit.edges) {
        let neighbor: string | null = null;
        if (edge.fromNode === current) {
          neighbor = edge.toNode;
        } else if (edge.toNode === current) {
          neighbor = edge.fromNode;
        }

        if (neighbor && !visited.has(neighbor)) {
          // Check if the connection can propagate signal
          const node = this.circuit.nodes.find((n: CircuitNode) => n.id === neighbor);
          if (node) {
            const component = this.componentMap.get(node.componentId);
            if (component) {
              const pin = component.pins.find((p) => p.id === node.pinId);
              if (pin && (pin.type === PinType.BIDIRECTIONAL || pin.type === PinType.INPUT)) {
                visited.add(neighbor);
                voltages.set(neighbor, voltage);
                queue.push(neighbor);
              }
            }
          }
        }
      }
    }

    return voltages;
  }

  // ============================================================================
  // CIRCUIT GRAPH
  // ============================================================================

  getCircuit(): CircuitGraph {
    return { ...this.circuit };
  }

  setCircuit(circuit: CircuitGraph): void {
    this.circuit = circuit;
    this.rebuildNets();
  }

  clear(): void {
    this.circuit = {
      nodes: [],
      edges: [],
      nets: [],
      groundNode: '',
      powerRails: [],
    };
    this.componentMap.clear();
    this.nextNodeId = 0;
    this.nextEdgeId = 0;
    this.nextNetId = 0;
  }

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  private generateNodeId(): string {
    return `node_${this.nextNodeId++}`;
  }

  private generateEdgeId(): string {
    return `edge_${this.nextEdgeId++}`;
  }

  private generateNetId(): string {
    return `net_${this.nextNetId++}`;
  }

  exportToJSON(): string {
    return JSON.stringify({
      circuit: this.circuit,
      components: Array.from(this.componentMap.entries()),
    }, null, 2);
  }

  importFromJSON(json: string): void {
    const data = JSON.parse(json);
    this.circuit = data.circuit;
    this.componentMap = new Map(data.components);
    this.rebuildNets();
  }
}
