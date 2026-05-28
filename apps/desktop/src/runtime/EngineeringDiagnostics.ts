'use client';

export interface PerformanceMonitor {
  fps: number;
  frameTime: number;
  renderTime: number;
  updateTime: number;
  memoryUsage: number;
  cpuUsage: number;
  gpuUsage: number;
}

export interface TelemetryThroughput {
  signalsPerSecond: number;
  metricsPerSecond: number;
  eventsPerSecond: number;
  totalSignals: number;
  totalMetrics: number;
  totalEvents: number;
}

export interface SimulationTiming {
  simulationTime: number;
  realTime: number;
  timeScale: number;
  stepCount: number;
  stepsPerSecond: number;
  lastStepTime: number;
}

export interface RuntimeLog {
  id: string;
  timestamp: number;
  level: 'info' | 'warning' | 'error' | 'debug';
  source: string;
  message: string;
  data?: any;
}

export interface WorkerActivity {
  workerId: number;
  status: 'idle' | 'busy' | 'error';
  taskCount: number;
  lastTaskTime: number;
  cpuUsage: number;
}

export interface RenderTimingDiagnostics {
  frameTime: number;
  renderTime: number;
  geometryTime: number;
  overlayTime: number;
  updateTime: number;
  cullingTime: number;
  batchingTime: number;
}

export interface ActiveSimulationState {
  running: boolean;
  paused: boolean;
  step: number;
  time: number;
  speed: number;
  activeNets: number;
  activeSignals: number;
}

export interface RuntimeSynchronizationIndicator {
  syncStatus: 'synced' | 'syncing' | 'error';
  lastSyncTime: number;
  pendingUpdates: number;
  syncLatency: number;
  syncErrors: number;
}

export interface LiveEngineeringStatistics {
  totalObjects: number;
  visibleObjects: number;
  selectedObjects: number;
  activeNets: number;
  drcViolations: number;
  ercViolations: number;
  routingSegments: number;
  viaCount: number;
  padCount: number;
}

export class EngineeringDiagnostics {
  private performanceMonitor: PerformanceMonitor;
  private telemetryThroughput: TelemetryThroughput;
  private simulationTiming: SimulationTiming;
  private runtimeLogs: RuntimeLog[] = [];
  private workerActivities: Map<number, WorkerActivity> = new Map();
  private renderTimingDiagnostics: RenderTimingDiagnostics;
  private activeSimulationState: ActiveSimulationState;
  private runtimeSynchronizationIndicator: RuntimeSynchronizationIndicator;
  private liveEngineeringStatistics: LiveEngineeringStatistics;

  private maxLogEntries: number = 1000;
  private updateInterval: number = 1000;
  private lastUpdateTime: number = 0;
  private updateTimer: number | null = null;

  constructor() {
    this.performanceMonitor = {
      fps: 60,
      frameTime: 16.67,
      renderTime: 8,
      updateTime: 8,
      memoryUsage: 0,
      cpuUsage: 0,
      gpuUsage: 0,
    };

    this.telemetryThroughput = {
      signalsPerSecond: 0,
      metricsPerSecond: 0,
      eventsPerSecond: 0,
      totalSignals: 0,
      totalMetrics: 0,
      totalEvents: 0,
    };

    this.simulationTiming = {
      simulationTime: 0,
      realTime: 0,
      timeScale: 1.0,
      stepCount: 0,
      stepsPerSecond: 0,
      lastStepTime: 0,
    };

    this.renderTimingDiagnostics = {
      frameTime: 16.67,
      renderTime: 8,
      geometryTime: 2,
      overlayTime: 2,
      updateTime: 4,
      cullingTime: 1,
      batchingTime: 1,
    };

    this.activeSimulationState = {
      running: false,
      paused: false,
      step: 0,
      time: 0,
      speed: 1.0,
      activeNets: 0,
      activeSignals: 0,
    };

    this.runtimeSynchronizationIndicator = {
      syncStatus: 'synced',
      lastSyncTime: Date.now(),
      pendingUpdates: 0,
      syncLatency: 0,
      syncErrors: 0,
    };

    this.liveEngineeringStatistics = {
      totalObjects: 0,
      visibleObjects: 0,
      selectedObjects: 0,
      activeNets: 0,
      drcViolations: 0,
      ercViolations: 0,
      routingSegments: 0,
      viaCount: 0,
      padCount: 0,
    };

    this.startMonitoring();
  }

  // Performance Monitoring
  getPerformanceMonitor(): PerformanceMonitor {
    return { ...this.performanceMonitor };
  }

  updatePerformanceMonitor(metrics: Partial<PerformanceMonitor>): void {
    Object.assign(this.performanceMonitor, metrics);
  }

  // Telemetry Throughput Indicators
  getTelemetryThroughput(): TelemetryThroughput {
    return { ...this.telemetryThroughput };
  }

  updateTelemetryThroughput(metrics: Partial<TelemetryThroughput>): void {
    Object.assign(this.telemetryThroughput, metrics);
  }

  recordSignal(): void {
    this.telemetryThroughput.totalSignals++;
  }

  recordMetric(): void {
    this.telemetryThroughput.totalMetrics++;
  }

  recordEvent(): void {
    this.telemetryThroughput.totalEvents++;
  }

  // Simulation Timing Indicators
  getSimulationTiming(): SimulationTiming {
    return { ...this.simulationTiming };
  }

  updateSimulationTiming(timing: Partial<SimulationTiming>): void {
    Object.assign(this.simulationTiming, timing);
  }

  recordSimulationStep(): void {
    this.simulationTiming.stepCount++;
    this.simulationTiming.lastStepTime = Date.now();
  }

  // Engineering Runtime Logs
  addLog(level: 'info' | 'warning' | 'error' | 'debug', source: string, message: string, data?: any): void {
    const log: RuntimeLog = {
      id: `log-${Date.now()}-${Math.random()}`,
      timestamp: Date.now(),
      level,
      source,
      message,
      data,
    };

    this.runtimeLogs.push(log);

    // Trim logs if exceeding max entries
    if (this.runtimeLogs.length > this.maxLogEntries) {
      this.runtimeLogs = this.runtimeLogs.slice(-this.maxLogEntries);
    }
  }

  getLogs(level?: 'info' | 'warning' | 'error' | 'debug', source?: string, limit: number = 100): RuntimeLog[] {
    let logs = [...this.runtimeLogs];

    if (level) {
      logs = logs.filter((log) => log.level === level);
    }

    if (source) {
      logs = logs.filter((log) => log.source === source);
    }

    return logs.slice(-limit);
  }

  clearLogs(): void {
    this.runtimeLogs = [];
  }

  // Worker Activity Indicators
  updateWorkerActivity(workerId: number, activity: Partial<WorkerActivity>): void {
    const existing = this.workerActivities.get(workerId) || {
      workerId,
      status: 'idle',
      taskCount: 0,
      lastTaskTime: 0,
      cpuUsage: 0,
    };
    Object.assign(existing, activity);
    this.workerActivities.set(workerId, existing);
  }

  getWorkerActivities(): WorkerActivity[] {
    return Array.from(this.workerActivities.values());
  }

  getWorkerActivity(workerId: number): WorkerActivity | null {
    return this.workerActivities.get(workerId) || null;
  }

  // Render Timing Diagnostics
  getRenderTimingDiagnostics(): RenderTimingDiagnostics {
    return { ...this.renderTimingDiagnostics };
  }

  updateRenderTimingDiagnostics(timing: Partial<RenderTimingDiagnostics>): void {
    Object.assign(this.renderTimingDiagnostics, timing);
  }

  // Active Simulation States
  getActiveSimulationState(): ActiveSimulationState {
    return { ...this.activeSimulationState };
  }

  updateActiveSimulationState(state: Partial<ActiveSimulationState>): void {
    Object.assign(this.activeSimulationState, state);
  }

  // Runtime Synchronization Indicators
  getRuntimeSynchronizationIndicator(): RuntimeSynchronizationIndicator {
    return { ...this.runtimeSynchronizationIndicator };
  }

  updateRuntimeSynchronizationIndicator(indicator: Partial<RuntimeSynchronizationIndicator>): void {
    Object.assign(this.runtimeSynchronizationIndicator, indicator);
  }

  recordSyncError(): void {
    this.runtimeSynchronizationIndicator.syncErrors++;
  }

  // Live Engineering Statistics
  getLiveEngineeringStatistics(): LiveEngineeringStatistics {
    return { ...this.liveEngineeringStatistics };
  }

  updateLiveEngineeringStatistics(stats: Partial<LiveEngineeringStatistics>): void {
    Object.assign(this.liveEngineeringStatistics, stats);
  }

  // Comprehensive Diagnostics
  getAllDiagnostics(): {
    performance: PerformanceMonitor;
    telemetry: TelemetryThroughput;
    simulation: SimulationTiming;
    render: RenderTimingDiagnostics;
    sync: RuntimeSynchronizationIndicator;
    statistics: LiveEngineeringStatistics;
    simulationState: ActiveSimulationState;
  } {
    return {
      performance: this.getPerformanceMonitor(),
      telemetry: this.getTelemetryThroughput(),
      simulation: this.getSimulationTiming(),
      render: this.getRenderTimingDiagnostics(),
      sync: this.getRuntimeSynchronizationIndicator(),
      statistics: this.getLiveEngineeringStatistics(),
      simulationState: this.getActiveSimulationState(),
    };
  }

  // Monitoring Control
  private startMonitoring(): void {
    const update = () => {
      this.update();
      this.updateTimer = requestAnimationFrame(update);
    };
    this.updateTimer = requestAnimationFrame(update);
  }

  stopMonitoring(): void {
    if (this.updateTimer !== null) {
      cancelAnimationFrame(this.updateTimer);
      this.updateTimer = null;
    }
  }

  private update(): void {
    const now = Date.now();
    const delta = now - this.lastUpdateTime;

    if (delta < this.updateInterval) return;

    // Calculate throughput rates
    this.telemetryThroughput.signalsPerSecond = (this.telemetryThroughput.totalSignals / (delta / 1000));
    this.telemetryThroughput.metricsPerSecond = (this.telemetryThroughput.totalMetrics / (delta / 1000));
    this.telemetryThroughput.eventsPerSecond = (this.telemetryThroughput.totalEvents / (delta / 1000));

    // Reset counters
    this.telemetryThroughput.totalSignals = 0;
    this.telemetryThroughput.totalMetrics = 0;
    this.telemetryThroughput.totalEvents = 0;

    // Calculate simulation steps per second
    this.simulationTiming.stepsPerSecond = (this.simulationTiming.stepCount / (delta / 1000));
    this.simulationTiming.stepCount = 0;

    // Update sync latency
    this.runtimeSynchronizationIndicator.syncLatency = now - this.runtimeSynchronizationIndicator.lastSyncTime;

    this.lastUpdateTime = now;
  }

  // Export Diagnostics
  exportDiagnostics(): string {
    const diagnostics = this.getAllDiagnostics();
    return JSON.stringify(diagnostics, null, 2);
  }

  exportLogs(): string {
    return JSON.stringify(this.runtimeLogs, null, 2);
  }

  dispose(): void {
    this.stopMonitoring();
    this.runtimeLogs = [];
    this.workerActivities.clear();
  }
}
