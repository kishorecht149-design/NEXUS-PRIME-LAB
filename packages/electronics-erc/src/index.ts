import {
    CircuitGraph,
    ComponentModel,
    DesignError,
    ErrorSeverity,
    ErrorType,
    PinType,
} from '@nexus/electronics-types';
import { WiringEngine } from '@nexus/electronics-wiring';

// ============================================================================
// ERC/DRC ENGINE
// ============================================================================

export class ERCEngine {
  private wiringEngine: WiringEngine;
  private errors: DesignError[] = [];

  constructor(wiringEngine: WiringEngine) {
    this.wiringEngine = wiringEngine;
  }

  // ============================================================================
  // ELECTRICAL RULES CHECK (ERC)
  // ============================================================================

  runERC(): DesignError[] {
    this.errors = [];
    const circuit = this.wiringEngine.getCircuit();
    const components = this.wiringEngine.getAllComponents();

    // Check for unconnected pins
    this.checkUnconnectedPins(components, circuit);

    // Check for power/ground conflicts
    this.checkPowerGroundConflicts(circuit);

    // Check for short circuits
    this.checkShortCircuits(circuit);

    // Check for floating nets
    this.checkFloatingNets(circuit);

    // Check for input pin conflicts
    this.checkInputPinConflicts(components, circuit);

    // Check for output pin conflicts
    this.checkOutputPinConflicts(components, circuit);

    // Check for bidirectional pin conflicts
    this.checkBidirectionalPinConflicts(components, circuit);

    return this.errors;
  }

  private checkUnconnectedPins(components: ComponentModel[], circuit: CircuitGraph): void {
    for (const component of components) {
      for (const pin of component.pins) {
        const node = circuit.nodes.find(
          (n: any) => n.componentId === component.id && n.pinId === pin.id
        );

        if (node) {
          // Check if this pin is connected to any other pin
          const isConnected = circuit.edges.some(
            (e: any) => e.fromNode === node.id || e.toNode === node.id
          );

          if (!isConnected && pin.type !== PinType.POWER && pin.type !== PinType.GROUND) {
            this.errors.push({
              id: `unconnected-${component.id}-${pin.id}`,
              type: ErrorType.UNCONNECTED_PIN,
              severity: ErrorSeverity.WARNING,
              message: `Unconnected pin: ${component.name}.${pin.name}`,
              location: {
                componentId: component.id,
                pinId: pin.id,
              },
              suggestedFix: 'Connect this pin to an appropriate net or leave it unconnected if intentional',
            });
          }
        }
      }
    }
  }

  private checkPowerGroundConflicts(circuit: CircuitGraph): void {
    for (const net of circuit.nets) {
      if (net.isPower && net.isGround) {
        this.errors.push({
          id: `power-ground-conflict-${net.id}`,
          type: ErrorType.POWER_GROUND_CONFLICT,
          severity: ErrorSeverity.ERROR,
          message: `Power and ground connected on same net: ${net.name || net.id}`,
          location: {
            netId: net.id,
          },
          suggestedFix: 'Separate power and ground connections',
        });
      }
    }
  }

  private checkShortCircuits(circuit: CircuitGraph): void {
    for (const net of circuit.nets) {
      if (net.isPower && net.isGround) {
        this.errors.push({
          id: `short-circuit-${net.id}`,
          type: ErrorType.SHORT_CIRCUIT,
          severity: ErrorSeverity.ERROR,
          message: `Short circuit detected: ${net.name || net.id}`,
          location: {
            netId: net.id,
          },
          suggestedFix: 'Remove direct connection between power and ground',
        });
      }
    }
  }

  private checkFloatingNets(circuit: CircuitGraph): void {
    for (const net of circuit.nets) {
      if (net.nodes.length === 1 && !net.isPower && !net.isGround) {
        this.errors.push({
          id: `floating-net-${net.id}`,
          type: ErrorType.FLOATING_NET,
          severity: ErrorSeverity.WARNING,
          message: `Floating net detected: ${net.name || net.id}`,
          location: {
            netId: net.id,
          },
          suggestedFix: 'Connect this net to a signal or remove unused components',
        });
      }
    }
  }

  private checkInputPinConflicts(components: ComponentModel[], circuit: CircuitGraph): void {
    const inputPinMap = new Map<string, string[]>();

    // Map input pins to nets
    for (const component of components) {
      for (const pin of component.pins) {
        if (pin.type === PinType.INPUT) {
          const node = circuit.nodes.find(
            (n: any) => n.componentId === component.id && n.pinId === pin.id
          );

          if (node) {
            const net = circuit.nets.find((n: any) => n.nodes.includes(node.id));
            if (net) {
              if (!inputPinMap.has(net.id)) {
                inputPinMap.set(net.id, []);
              }
              inputPinMap.get(net.id)!.push(`${component.id}.${pin.id}`);
            }
          }
        }
      }
    }

    // Check for multiple outputs driving the same input net
    for (const [netId, pins] of inputPinMap) {
      if (pins.length > 1) {
        this.errors.push({
          id: `input-conflict-${netId}`,
          type: ErrorType.INPUT_CONFLICT,
          severity: ErrorSeverity.ERROR,
          message: `Multiple inputs connected to same net: ${pins.join(', ')}`,
          location: {
            netId,
          },
          suggestedFix: 'Use a multiplexer or separate the inputs',
        });
      }
    }
  }

  private checkOutputPinConflicts(components: ComponentModel[], circuit: CircuitGraph): void {
    const outputPinMap = new Map<string, string[]>();

    // Map output pins to nets
    for (const component of components) {
      for (const pin of component.pins) {
        if (pin.type === PinType.OUTPUT) {
          const node = circuit.nodes.find(
            (n: any) => n.componentId === component.id && n.pinId === pin.id
          );

          if (node) {
            const net = circuit.nets.find((n: any) => n.nodes.includes(node.id));
            if (net) {
              if (!outputPinMap.has(net.id)) {
                outputPinMap.set(net.id, []);
              }
              outputPinMap.get(net.id)!.push(`${component.id}.${pin.id}`);
            }
          }
        }
      }
    }

    // Check for multiple outputs driving the same net
    for (const [netId, pins] of outputPinMap) {
      if (pins.length > 1) {
        this.errors.push({
          id: `output-conflict-${netId}`,
          type: ErrorType.OUTPUT_CONFLICT,
          severity: ErrorSeverity.ERROR,
          message: `Multiple outputs connected to same net: ${pins.join(', ')}`,
          location: {
            netId,
          },
          suggestedFix: 'Use a bus driver or separate the outputs',
        });
      }
    }
  }

  private checkBidirectionalPinConflicts(components: ComponentModel[], circuit: CircuitGraph): void {
    const bidiPinMap = new Map<string, string[]>();

    // Map bidirectional pins to nets
    for (const component of components) {
      for (const pin of component.pins) {
        if (pin.type === PinType.BIDIRECTIONAL) {
          const node = circuit.nodes.find(
            (n: any) => n.componentId === component.id && n.pinId === pin.id
          );

          if (node) {
            const net = circuit.nets.find((n: any) => n.nodes.includes(node.id));
            if (net) {
              if (!bidiPinMap.has(net.id)) {
                bidiPinMap.set(net.id, []);
              }
              bidiPinMap.get(net.id)!.push(`${component.id}.${pin.id}`);
            }
          }
        }
      }
    }

    // Check for bidirectional pin conflicts
    for (const [netId, pins] of bidiPinMap) {
      if (pins.length > 2) {
        this.errors.push({
          id: `bidi-conflict-${netId}`,
          type: ErrorType.BIDIRECTIONAL_CONFLICT,
          severity: ErrorSeverity.WARNING,
          message: `Multiple bidirectional pins on same net: ${pins.join(', ')}`,
          location: {
            netId,
          },
          suggestedFix: 'Ensure proper bus arbitration',
        });
      }
    }
  }

  // ============================================================================
  // DESIGN RULES CHECK (DRC)
  // ============================================================================

  runDRC(): DesignError[] {
    this.errors = [];
    const circuit = this.wiringEngine.getCircuit();

    // Check minimum trace width
    this.checkMinimumTraceWidth(circuit);

    // Check minimum clearance
    this.checkMinimumClearance(circuit);

    // Check via spacing
    this.checkViaSpacing(circuit);

    // Check component placement
    this.checkComponentPlacement(circuit);

    return this.errors;
  }

  private checkMinimumTraceWidth(circuit: CircuitGraph): void {
    const minWidth = 0.1; // 0.1mm minimum trace width

    for (const edge of circuit.edges) {
      if (edge.wirePath && edge.wirePath.length > 1) {
        for (let i = 0; i < edge.wirePath.length - 1; i++) {
          const p1 = edge.wirePath[i];
          const p2 = edge.wirePath[i + 1];
          if (!p1 || !p2) continue;

          const distance = Math.sqrt(
            Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2)
          );

          if (distance < minWidth) {
            this.errors.push({
              id: `trace-width-${edge.id}`,
              type: ErrorType.MINIMUM_TRACE_WIDTH,
              severity: ErrorSeverity.ERROR,
              message: `Trace width too small: ${distance}mm (minimum: ${minWidth}mm)`,
              location: {
                position: { x: p1.x, y: p1.y },
              },
              suggestedFix: 'Increase trace width to meet minimum requirements',
            });
          }
        }
      }
    }
  }

  private checkMinimumClearance(circuit: CircuitGraph): void {
    const minClearance = 0.1; // 0.1mm minimum clearance

    // Check clearance between wires
    for (let i = 0; i < circuit.edges.length; i++) {
      for (let j = i + 1; j < circuit.edges.length; j++) {
        const edge1 = circuit.edges[i];
        const edge2 = circuit.edges[j];

        if (!edge1 || !edge2) continue;
        if (edge1.wirePath && edge2.wirePath) {
          for (const p1 of edge1.wirePath) {
            for (const p2 of edge2.wirePath) {
              if (!p1 || !p2) continue;

              const distance = Math.sqrt(
                Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2)
              );

              if (distance < minClearance && distance > 0) {
                this.errors.push({
                  id: `clearance-${edge1.id}-${edge2.id}`,
                  type: ErrorType.MINIMUM_CLEARANCE,
                  severity: ErrorSeverity.ERROR,
                  message: `Clearance violation: ${distance}mm (minimum: ${minClearance}mm)`,
                  location: {
                    position: p1,
                  },
                  suggestedFix: 'Increase clearance between traces',
                });
              }
            }
          }
        }
      }
    }
  }

  private checkViaSpacing(circuit: CircuitGraph): void {
    const minViaSpacing = 0.15; // 0.15mm minimum via spacing

    // Check spacing between nodes (vias)
    for (let i = 0; i < circuit.nodes.length; i++) {
      for (let j = i + 1; j < circuit.nodes.length; j++) {
        const node1 = circuit.nodes[i];
        const node2 = circuit.nodes[j];
        if (!node1 || !node2) continue;

        const distance = Math.sqrt(
          Math.pow(node2.position.x - node1.position.x, 2) +
            Math.pow(node2.position.y - node1.position.y, 2)
        );

        if (distance < minViaSpacing && distance > 0) {
          this.errors.push({
            id: `via-spacing-${node1.id}-${node2.id}`,
            type: ErrorType.VIA_SPACING,
            severity: ErrorSeverity.ERROR,
            message: `Via spacing violation: ${distance}mm (minimum: ${minViaSpacing}mm)`,
            location: {
              position: node1.position,
            },
            suggestedFix: 'Increase spacing between vias',
          });
        }
      }
    }
  }

  private checkComponentPlacement(circuit: CircuitGraph): void {
    const components = this.wiringEngine.getAllComponents();

    for (const component of components) {
      const nodes = circuit.nodes.filter((n: any) => n.componentId === component.id);

      if (nodes.length > 0) {
        const minX = Math.min(...nodes.map((n: any) => n.position.x));
        const minY = Math.min(...nodes.map((n: any) => n.position.y));
        const maxX = Math.max(...nodes.map((n: any) => n.position.x));
        const maxY = Math.max(...nodes.map((n: any) => n.position.y));

        // Check if component is within board boundaries
        if (minX < 0 || minY < 0 || maxX > 100 || maxY > 100) {
          this.errors.push({
            id: `component-placement-${component.id}`,
            type: ErrorType.COMPONENT_PLACEMENT,
            severity: ErrorSeverity.ERROR,
            message: `Component outside board boundaries: ${component.name}`,
            location: {
              componentId: component.id,
              position: { x: minX, y: minY },
            },
            suggestedFix: 'Move component within board boundaries',
          });
        }
      }
    }
  }

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  getErrors(): DesignError[] {
    return this.errors;
  }

  getErrorsBySeverity(severity: ErrorSeverity): DesignError[] {
    return this.errors.filter((e) => e.severity === severity);
  }

  clearErrors(): void {
    this.errors = [];
  }

  runAll(): {
    ercErrors: DesignError[];
    drcErrors: DesignError[];
    totalErrors: number;
  } {
    const ercErrors = this.runERC();
    const drcErrors = this.runDRC();

    return {
      ercErrors,
      drcErrors,
      totalErrors: ercErrors.length + drcErrors.length,
    };
  }
}
