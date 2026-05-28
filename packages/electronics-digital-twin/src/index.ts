// Digital Twin Runtime for NEXUS LAB
// Real-time simulation engine for physical systems

export enum SimulationMode {
  REAL_TIME = 'real_time',
  ACCELERATED = 'accelerated',
  STEP = 'step',
  PAUSED = 'paused',
}

export interface DigitalTwinState {
  id: string;
  name: string;
  components: Map<string, any>;
  connections: Map<string, any>;
  signals: Map<string, number>;
  timestamp: number;
  simulationTime: number;
}

export interface SimulationConfig {
  mode: SimulationMode;
  timeScale: number;
  stepSize: number;
  maxSteps: number;
  enablePhysics: boolean;
  enableTelemetry: boolean;
}

export class DigitalTwinRuntime {
  private state: DigitalTwinState;
  private config: SimulationConfig;
  private running: boolean = false;
  private callbacks: Map<string, Function[]> = new Map();
  private simulationInterval?: NodeJS.Timeout;

  constructor(id: string, name: string, config?: Partial<SimulationConfig>) {
    this.state = {
      id,
      name,
      components: new Map(),
      connections: new Map(),
      signals: new Map(),
      timestamp: Date.now(),
      simulationTime: 0,
    };

    this.config = {
      mode: SimulationMode.REAL_TIME,
      timeScale: 1,
      stepSize: 0.001,
      maxSteps: 10000,
      enablePhysics: true,
      enableTelemetry: true,
      ...config,
    };
  }

  addComponent(_id: string, component: any): void {
    this.state.components.set(_id, component);
    this.emit('componentAdded', { id: _id, component });
  }

  removeComponent(id: string): void {
    this.state.components.delete(id);
    this.emit('componentRemoved', { id });
  }

  getComponent(id: string): any {
    return this.state.components.get(id);
  }

  addConnection(id: string, connection: any): void {
    this.state.connections.set(id, connection);
    this.emit('connectionAdded', { id, connection });
  }

  removeConnection(id: string): void {
    this.state.connections.delete(id);
    this.emit('connectionRemoved', { id });
  }

  getConnection(id: string): any {
    return this.state.connections.get(id);
  }

  setSignal(id: string, value: number): void {
    this.state.signals.set(id, value);
    this.emit('signalChanged', { id, value });
  }

  getSignal(id: string): number | undefined {
    return this.state.signals.get(id);
  }

  getAllSignals(): Map<string, number> {
    return new Map(this.state.signals);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.state.timestamp = Date.now();

    if (this.config.mode === SimulationMode.REAL_TIME || this.config.mode === SimulationMode.ACCELERATED) {
      this.startContinuousSimulation();
    }

    this.emit('started');
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;

    if (this.simulationInterval) {
      clearInterval(this.simulationInterval);
      this.simulationInterval = undefined;
    }

    this.emit('stopped');
  }

  step(): void {
    if (this.config.mode !== SimulationMode.STEP) {
      this.config.mode = SimulationMode.STEP;
    }
    this.simulationStep();
  }

  pause(): void {
    this.config.mode = SimulationMode.PAUSED;
    if (this.simulationInterval) {
      clearInterval(this.simulationInterval);
      this.simulationInterval = undefined;
    }
    this.emit('paused');
  }

  resume(): void {
    if (this.config.mode === SimulationMode.PAUSED) {
      this.config.mode = SimulationMode.REAL_TIME;
      this.startContinuousSimulation();
      this.emit('resumed');
    }
  }

  private startContinuousSimulation(): void {
    const interval = this.config.stepSize * 1000 / this.config.timeScale;
    this.simulationInterval = setInterval(() => {
      this.simulationStep();
    }, interval);
  }

  private simulationStep(): void {
    if (!this.running || this.config.mode === SimulationMode.PAUSED) return;

    this.state.simulationTime += this.config.stepSize;

    if (this.config.enablePhysics) {
      this.updatePhysics();
    }

    if (this.config.enableTelemetry) {
      this.emit('telemetry', this.getStateSnapshot());
    }

    this.emit('step', {
      simulationTime: this.state.simulationTime,
      signals: this.getAllSignals(),
    });
  }

  private updatePhysics(): void {
    // Update physics simulation
    // This is a placeholder - in production, implement actual physics calculations
    this.state.components.forEach((component, _id) => {
      if (component.update) {
        component.update(this.config.stepSize);
      }
    });
  }

  getState(): DigitalTwinState {
    return {
      ...this.state,
      components: new Map(this.state.components),
      connections: new Map(this.state.connections),
      signals: new Map(this.state.signals),
    };
  }

  getStateSnapshot(): any {
    return {
      id: this.state.id,
      name: this.state.name,
      timestamp: this.state.timestamp,
      simulationTime: this.state.simulationTime,
      signals: Object.fromEntries(this.state.signals),
      componentCount: this.state.components.size,
      connectionCount: this.state.connections.size,
    };
  }

  loadState(state: DigitalTwinState): void {
    this.state = {
      ...state,
      components: new Map(state.components),
      connections: new Map(state.connections),
      signals: new Map(state.signals),
    };
    this.emit('stateLoaded', state);
  }

  reset(): void {
    this.state.simulationTime = 0;
    this.state.signals.clear();
    this.emit('reset');
  }

  setConfig(config: Partial<SimulationConfig>): void {
    this.config = { ...this.config, ...config };
    this.emit('configChanged', this.config);
  }

  getConfig(): SimulationConfig {
    return { ...this.config };
  }

  isRunning(): boolean {
    return this.running;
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

  exportState(): string {
    return JSON.stringify(this.getState(), (_key, value) => {
      if (value instanceof Map) {
        return Array.from(value.entries());
      }
      return value;
    }, 2);
  }

  importState(json: string): void {
    const parsed = JSON.parse(json, (_key, value) => {
      if (Array.isArray(value) && value.length === 2 && typeof value[0] === 'string') {
        return new Map(value);
      }
      return value;
    });
    this.loadState(parsed);
  }
}

export class DigitalTwinManager {
  private twins: Map<string, DigitalTwinRuntime> = new Map();

  createTwin(id: string, name: string, config?: Partial<SimulationConfig>): DigitalTwinRuntime {
    const twin = new DigitalTwinRuntime(id, name, config);
    this.twins.set(id, twin);
    return twin;
  }

  getTwin(id: string): DigitalTwinRuntime | undefined {
    return this.twins.get(id);
  }

  deleteTwin(id: string): void {
    const twin = this.twins.get(id);
    if (twin) {
      twin.stop();
      this.twins.delete(id);
    }
  }

  getAllTwins(): DigitalTwinRuntime[] {
    return Array.from(this.twins.values());
  }

  startAll(): void {
    this.twins.forEach((twin) => twin.start());
  }

  stopAll(): void {
    this.twins.forEach((twin) => twin.stop());
  }

  pauseAll(): void {
    this.twins.forEach((twin) => twin.pause());
  }

  resumeAll(): void {
    this.twins.forEach((twin) => twin.resume());
  }

  resetAll(): void {
    this.twins.forEach((twin) => twin.reset());
  }
}

// Singleton instance
export const digitalTwinManager = new DigitalTwinManager();
