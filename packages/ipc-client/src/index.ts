import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type {
  AgentExecutionReport,
  AgentRuntimeRequest,
  DeviceDescriptor,
  BOMReport,
  CopilotResponse,
  ConstraintExecutionReport,
  CopperPourRequest,
  CopperPourResult,
  DRCReport,
  DigitalTwinReport,
  DifferentialPairReport,
  DifferentialPairRouteRequest,
  EngineeringKnowledgeGraph,
  EngineeringPromptRequest,
  ERCReport,
  FirmwareBuildRequest,
  FirmwareExecutionEvent,
  FirmwareExecutionReport,
  FirmwareFlashRequest,
  HardwareRegistryEvent,
  HardwareRegistrySnapshot,
  HierarchicalProjectGraph,
  IPCResponse,
  InteractiveRouteRequest,
  InteractiveRouteResponse,
  IoTNodeDescriptor,
  LocalInferenceStatus,
  ManufacturingArchive,
  MQTTConnectionConfig,
  MqttPublishRequest,
  MqttToolingStatus,
  NetlistDocument,
  OscilloscopeCapture,
  OscilloscopeCaptureRequest,
  RuntimeEditTransaction,
  RuntimeEventRecord,
  RuntimeEventPayload,
  RuntimePatchEvent,
  RuntimePatchProtocol,
  RecoverySnapshot,
  RecoveryStatus,
  ReleaseBuildStatus,
  RenderOptimizationReport,
  RenderOptimizationRequest,
  RuntimeDiagnosticsReport,
  RuntimePersistedEvent,
  RuntimePerformanceSnapshot,
  RuntimeSecurityReport,
  RuntimeProjectInput,
  RuntimeReportEvent,
  RuntimeSelectionMap,
  RuntimeSnapshotEvent,
  RuntimeSnapshot,
  RuntimeTaskProfiler,
  RouteAdvice,
  SchematicPinMutation,
  SerialConnectionRequest,
  SerialTransmitRequest,
  SimulationState,
  SimulationInsightReport,
  SignalIntegrityReport,
  SemanticSearchRequest,
  SemanticSearchResult,
  SystemSnapshot,
  TaskProfilerEvent,
  TelemetryFrameEvent,
  TelemetryIntelligenceReport,
  TelemetrySnapshot,
  ToolchainDescriptor,
  TraceMutation,
  WorkspaceTemplate,
  PluginRuntimeStatus,
} from '@nexus/types';

export const isTauri = (): boolean => {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
};

function normalizeRuntimeEventRecord(
  record: RuntimeEventRecord<Record<string, unknown>>,
): RuntimeEventRecord<RuntimeEventPayload> {
  const event = record.event ?? {};

  if ('GraphUpdated' in event || 'graphUpdated' in event) {
    const payload = (event.GraphUpdated ?? event.graphUpdated) as {
      revision?: number;
      recomputedNodes?: string[];
      recomputed_nodes?: string[];
    };
    return {
      sequence: record.sequence,
      event: {
        graphUpdated: {
          revision: payload.revision ?? 0,
          recomputedNodes: payload.recomputedNodes ?? payload.recomputed_nodes ?? [],
        },
      },
    };
  }

  if ('SchematicResolved' in event || 'schematicResolved' in event) {
    const payload = (event.SchematicResolved ?? event.schematicResolved) as {
      netCount?: number;
      net_count?: number;
      violationCount?: number;
      violation_count?: number;
    };
    return {
      sequence: record.sequence,
      event: {
        schematicResolved: {
          netCount: payload.netCount ?? payload.net_count ?? 0,
          violationCount: payload.violationCount ?? payload.violation_count ?? 0,
        },
      },
    };
  }

  if ('PcbValidated' in event || 'pcbValidated' in event) {
    const payload = (event.PcbValidated ?? event.pcbValidated) as {
      violationCount?: number;
      violation_count?: number;
      unroutedNetCount?: number;
      unrouted_net_count?: number;
    };
    return {
      sequence: record.sequence,
      event: {
        pcbValidated: {
          violationCount: payload.violationCount ?? payload.violation_count ?? 0,
          unroutedNetCount: payload.unroutedNetCount ?? payload.unrouted_net_count ?? 0,
        },
      },
    };
  }

  const payload = (event.SnapshotPersisted ?? event.snapshotPersisted ?? {}) as {
    revision?: number;
  };

  return {
    sequence: record.sequence,
    event: {
      snapshotPersisted: {
        revision: payload.revision ?? 0,
      },
    },
  };
}

export async function safeInvoke<T>(
  command: string,
  args?: Record<string, unknown>,
  fallback?: T,
): Promise<T> {
  if (isTauri()) {
    try {
      return await invoke<T>(command, args);
    } catch (error) {
      console.error(`Tauri invoke error for '${command}':`, error);
      if (fallback !== undefined) {
        return fallback;
      }
      throw error;
    }
  }

  if (fallback !== undefined) {
    return fallback;
  }

  throw new Error(`Tauri context not available for command: ${command}`);
}

const mockSimulationState: SimulationState = {
  tick: 24,
  temperature: 41.8,
  coreLoad: 28.4,
  activeNodes: 12,
  isRunning: false,
  solverMode: 'paused',
};

const mockSystemSnapshot: SystemSnapshot = {
  platform: 'Browser Preview',
  runtime: 'Next.js shell',
  version: '0.1.0',
  gpu: 'WebGL fallback renderer',
  workspaceRoot: '/Users/kishore/Documents/Celeby/Nexus',
  bridge: {
    connected: false,
    port: 'mock://bridge',
    deviceType: 'Virtual Device',
    baudRate: 115200,
    bufferSize: 4096,
  },
  services: [
    { id: 'sim', name: 'Simulation Engine', status: 'online' },
    { id: 'eda', name: 'EDA Graph Runtime', status: 'online' },
    { id: 'bridge', name: 'Hardware Bridge', status: 'standby' },
    { id: 'copilot', name: 'AI Copilot', status: 'online' },
  ],
};

const mockTemplates: WorkspaceTemplate[] = [
  {
    id: 'systems-lab',
    name: 'Systems Lab',
    description: 'Cross-domain control room for firmware, telemetry, and digital twin operations.',
    modules: ['telemetry', 'firmware', 'digitalTwin', 'copilot', 'iot'],
  },
  {
    id: 'robotics-lab',
    name: 'Robotics Lab',
    description: 'Motion, kinematics, sensors, and autonomy orchestration workspace.',
    modules: ['robotics', 'telemetry', 'firmware', 'digitalTwin', 'copilot'],
  },
  {
    id: 'pcb-lab',
    name: 'Electronics Lab',
    description: 'Schematic capture, PCB planning, and embedded bring-up environment.',
    modules: ['eda', 'firmware', 'telemetry', 'copilot'],
  },
  {
    id: 'digital-twin-lab',
    name: 'Digital Twin Lab',
    description: 'Twin synchronization, replay, anomaly detection, and orchestration workspace.',
    modules: ['digitalTwin', 'telemetry', 'iot', 'copilot', 'cad'],
  },
];

export const ipcSimulation = {
  getState: async (): Promise<IPCResponse<SimulationState>> => {
    return safeInvoke<IPCResponse<SimulationState>>('get_simulation_state', {}, {
      success: true,
      data: mockSimulationState,
    });
  },

  start: async (): Promise<IPCResponse<string>> => {
    return safeInvoke<IPCResponse<string>>('start_simulation', {}, {
      success: true,
      data: 'Simulation started in browser preview mode',
    });
  },

  stop: async (): Promise<IPCResponse<string>> => {
    return safeInvoke<IPCResponse<string>>('stop_simulation', {}, {
      success: true,
      data: 'Simulation stopped in browser preview mode',
    });
  },

  executeCommand: async (command: string): Promise<IPCResponse<string>> => {
    return safeInvoke<IPCResponse<string>>('execute_terminal_command', { command }, {
      success: true,
      data: `Executed in preview shell: ${command}`,
    });
  },
};

export const ipcSystem = {
  getSnapshot: async (): Promise<IPCResponse<SystemSnapshot>> => {
    return safeInvoke<IPCResponse<SystemSnapshot>>('get_system_snapshot', {}, {
      success: true,
      data: mockSystemSnapshot,
    });
  },

  listWorkspaceTemplates: async (): Promise<IPCResponse<WorkspaceTemplate[]>> => {
    return safeInvoke<IPCResponse<WorkspaceTemplate[]>>('list_workspace_templates', {}, {
      success: true,
      data: mockTemplates,
    });
  },
};

export const ipcHardware = {
  listDevices: async (): Promise<IPCResponse<HardwareRegistrySnapshot>> => {
    return safeInvoke<IPCResponse<HardwareRegistrySnapshot>>('list_hardware_devices', {}, {
      success: true,
      data: { devices: [] },
    });
  },

  connectSerial: async (
    request: SerialConnectionRequest,
  ): Promise<IPCResponse<DeviceDescriptor>> => {
    return safeInvoke<IPCResponse<DeviceDescriptor>>('connect_serial_device', { request }, {
      success: false,
      error: 'Serial connection requires native Tauri runtime',
    });
  },

  disconnectSerial: async (portPath: string): Promise<IPCResponse<string>> => {
    return safeInvoke<IPCResponse<string>>('disconnect_serial_device', { portPath }, {
      success: true,
      data: portPath,
    });
  },

  sendSerialLine: async (
    request: SerialTransmitRequest,
  ): Promise<IPCResponse<string>> => {
    return safeInvoke<IPCResponse<string>>('send_serial_line', { request }, {
      success: false,
      error: 'Serial transmit requires native Tauri runtime',
    });
  },

  subscribe: async (callbacks: {
    onHardware?: (event: HardwareRegistryEvent) => void;
    onTelemetryFrame?: (event: TelemetryFrameEvent) => void;
    onFirmware?: (event: FirmwareExecutionEvent) => void;
    onTasks?: (event: TaskProfilerEvent) => void;
  }): Promise<() => void> => {
    if (!isTauri()) {
      return () => undefined;
    }

    const unlisteners: UnlistenFn[] = [];

    if (callbacks.onHardware) {
      unlisteners.push(
        await listen<HardwareRegistryEvent>('runtime://hardware', (event) =>
          callbacks.onHardware?.(event.payload),
        ),
      );
    }
    if (callbacks.onTelemetryFrame) {
      unlisteners.push(
        await listen<TelemetryFrameEvent>('runtime://telemetry-frame', (event) =>
          callbacks.onTelemetryFrame?.(event.payload),
        ),
      );
    }
    if (callbacks.onFirmware) {
      unlisteners.push(
        await listen<FirmwareExecutionEvent>('runtime://firmware', (event) =>
          callbacks.onFirmware?.(event.payload),
        ),
      );
    }
    if (callbacks.onTasks) {
      unlisteners.push(
        await listen<TaskProfilerEvent>('runtime://tasks', (event) =>
          callbacks.onTasks?.(event.payload),
        ),
      );
    }

    return () => {
      for (const unlisten of unlisteners) {
        unlisten();
      }
    };
  },
};

export const ipcTelemetry = {
  getSnapshot: async (): Promise<IPCResponse<TelemetrySnapshot>> => {
    return safeInvoke<IPCResponse<TelemetrySnapshot>>('get_telemetry_snapshot', {}, {
      success: true,
      data: {
        channels: {},
        waveformLengths: {},
      },
    });
  },

  captureOscilloscope: async (
    request: OscilloscopeCaptureRequest,
  ): Promise<IPCResponse<OscilloscopeCapture | null>> => {
    return safeInvoke<IPCResponse<OscilloscopeCapture | null>>('capture_oscilloscope', { request }, {
      success: true,
      data: null,
    });
  },
};

export const ipcFirmware = {
  listToolchains: async (): Promise<IPCResponse<ToolchainDescriptor[]>> => {
    return safeInvoke<IPCResponse<ToolchainDescriptor[]>>('list_firmware_toolchains', {}, {
      success: true,
      data: [],
    });
  },

  build: async (
    request: FirmwareBuildRequest,
  ): Promise<IPCResponse<FirmwareExecutionReport>> => {
    return safeInvoke<IPCResponse<FirmwareExecutionReport>>('build_firmware', { request }, {
      success: false,
      error: 'Firmware build requires native runtime and installed toolchains',
    });
  },

  flash: async (
    request: FirmwareFlashRequest,
  ): Promise<IPCResponse<FirmwareExecutionReport>> => {
    return safeInvoke<IPCResponse<FirmwareExecutionReport>>('flash_firmware', { request }, {
      success: false,
      error: 'Firmware flash requires native runtime and installed toolchains',
    });
  },
};

export const ipcExecution = {
  getTasks: async (): Promise<IPCResponse<RuntimeTaskProfiler>> => {
    return safeInvoke<IPCResponse<RuntimeTaskProfiler>>('get_runtime_tasks', {}, {
      success: true,
      data: { tasks: [] },
    });
  },
};

export const ipcMqtt = {
  getTooling: async (): Promise<IPCResponse<MqttToolingStatus>> => {
    return safeInvoke<IPCResponse<MqttToolingStatus>>('get_mqtt_tooling', {}, {
      success: true,
      data: { mosquittoPub: false, mosquittoSub: false },
    });
  },

  subscribe: async (config: MQTTConnectionConfig): Promise<IPCResponse<string>> => {
    return safeInvoke<IPCResponse<string>>('subscribe_mqtt', { config }, {
      success: false,
      error: 'MQTT subscription requires native runtime and mosquitto_sub',
    });
  },

  unsubscribe: async (config: MQTTConnectionConfig): Promise<IPCResponse<string>> => {
    return safeInvoke<IPCResponse<string>>('unsubscribe_mqtt', { config }, {
      success: true,
      data: config.topic,
    });
  },

  publish: async (request: MqttPublishRequest): Promise<IPCResponse<string>> => {
    return safeInvoke<IPCResponse<string>>('publish_mqtt', { request }, {
      success: false,
      error: 'MQTT publish requires native runtime and mosquitto_pub',
    });
  },

  listNodes: async (): Promise<IPCResponse<IoTNodeDescriptor[]>> => {
    return safeInvoke<IPCResponse<IoTNodeDescriptor[]>>('list_iot_nodes', {}, {
      success: true,
      data: [],
    });
  },
};

export const ipcEngineeringRuntime = {
  loadProject: async (project: RuntimeProjectInput): Promise<IPCResponse<RuntimeSnapshot>> => {
    return safeInvoke<IPCResponse<RuntimeSnapshot>>('load_runtime_project', { project }, {
      success: true,
      data: {
        revision: 0,
        graphRevision: 0,
        dirtyNodeCount: 0,
        schematicNetCount: 0,
        ercViolationCount: 0,
        drcViolationCount: 0,
      },
    });
  },

  getSnapshot: async (): Promise<IPCResponse<RuntimeSnapshot>> => {
    return safeInvoke<IPCResponse<RuntimeSnapshot>>('get_runtime_snapshot', {}, {
      success: true,
      data: {
        revision: 0,
        graphRevision: 0,
        dirtyNodeCount: 0,
        schematicNetCount: 0,
        ercViolationCount: 0,
        drcViolationCount: 0,
      },
    });
  },

  runERC: async (): Promise<IPCResponse<ERCReport>> => {
    return safeInvoke<IPCResponse<ERCReport>>('run_runtime_erc', {}, {
      success: true,
      data: {
        componentCount: 0,
        netCount: 0,
        violations: [],
      },
    });
  },

  runDRC: async (): Promise<IPCResponse<DRCReport>> => {
    return safeInvoke<IPCResponse<DRCReport>>('run_runtime_drc', {}, {
      success: true,
      data: {
        violationCount: 0,
        unroutedNets: [],
        minimumClearanceMm: null,
        totalTraceLengthMm: 0,
        violations: [],
      },
    });
  },

  updateSchematicPinNet: async (
    mutation: SchematicPinMutation,
  ): Promise<IPCResponse<RuntimeSnapshot>> => {
    return safeInvoke<IPCResponse<RuntimeSnapshot>>('update_schematic_pin_net', { mutation }, {
      success: true,
      data: {
        revision: 0,
        graphRevision: 0,
        dirtyNodeCount: 0,
        schematicNetCount: 0,
        ercViolationCount: 0,
        drcViolationCount: 0,
      },
    });
  },

  updatePcbTrace: async (mutation: TraceMutation): Promise<IPCResponse<RuntimeSnapshot>> => {
    return safeInvoke<IPCResponse<RuntimeSnapshot>>('update_pcb_trace', { mutation }, {
      success: true,
      data: {
        revision: 0,
        graphRevision: 0,
        dirtyNodeCount: 0,
        schematicNetCount: 0,
        ercViolationCount: 0,
        drcViolationCount: 0,
      },
    });
  },

  listEvents: async (limit = 64): Promise<IPCResponse<RuntimeEventRecord<RuntimeEventPayload>[]>> => {
    const response = await safeInvoke<IPCResponse<RuntimeEventRecord<Record<string, unknown>>[]>>(
      'list_runtime_events',
      { limit },
      {
        success: true,
        data: [],
      },
    );

    if (!response.success || !response.data) {
      return response as IPCResponse<RuntimeEventRecord<RuntimeEventPayload>[]>;
    }

    return {
      success: true,
      data: response.data.map(normalizeRuntimeEventRecord),
    };
  },

  saveProject: async (path?: string): Promise<IPCResponse<string>> => {
    return safeInvoke<IPCResponse<string>>('save_runtime_project', { path }, {
      success: true,
      data: path ?? '',
    });
  },

  loadProjectFromFile: async (path?: string): Promise<IPCResponse<RuntimeSnapshot>> => {
    return safeInvoke<IPCResponse<RuntimeSnapshot>>('load_runtime_project_from_file', { path }, {
      success: false,
      error: 'Runtime project file not available in browser preview',
    });
  },

  applyTransaction: async (
    transaction: RuntimeEditTransaction,
  ): Promise<IPCResponse<RuntimePatchProtocol>> => {
    return safeInvoke<IPCResponse<RuntimePatchProtocol>>('apply_runtime_transaction', { transaction }, {
      success: false,
      error: 'Runtime transaction execution requires native Tauri runtime',
    });
  },

  undoTransaction: async (): Promise<IPCResponse<RuntimePatchProtocol | null>> => {
    return safeInvoke<IPCResponse<RuntimePatchProtocol | null>>('undo_runtime_transaction', {}, {
      success: true,
      data: null,
    });
  },

  redoTransaction: async (): Promise<IPCResponse<RuntimePatchProtocol | null>> => {
    return safeInvoke<IPCResponse<RuntimePatchProtocol | null>>('redo_runtime_transaction', {}, {
      success: true,
      data: null,
    });
  },

  getSelection: async (): Promise<IPCResponse<RuntimeSelectionMap>> => {
    return safeInvoke<IPCResponse<RuntimeSelectionMap>>('get_runtime_selection', {}, {
      success: true,
      data: { schematic: [], pcb: [] },
    });
  },

  setSelection: async (
    domain: 'schematic' | 'pcb',
    selectedIds: string[],
  ): Promise<IPCResponse<RuntimePatchProtocol>> => {
    return safeInvoke<IPCResponse<RuntimePatchProtocol>>('set_runtime_selection', { domain, selectedIds }, {
      success: false,
      error: 'Runtime selection sync requires native Tauri runtime',
    });
  },

  subscribePatches: async (callback: (event: RuntimePatchEvent) => void): Promise<() => void> => {
    if (!isTauri()) {
      return () => undefined;
    }
    const unlisten = await listen<RuntimePatchEvent>('runtime://patch', (event) =>
      callback(event.payload),
    );
    return () => unlisten();
  },

  subscribe: async (callbacks: {
    onSnapshot?: (event: RuntimeSnapshotEvent) => void;
    onERC?: (event: RuntimeReportEvent<ERCReport>) => void;
    onDRC?: (event: RuntimeReportEvent<DRCReport>) => void;
    onEvent?: (event: RuntimeEventRecord<RuntimeEventPayload>) => void;
    onProjectSaved?: (event: RuntimePersistedEvent) => void;
  }): Promise<() => void> => {
    if (!isTauri()) {
      return () => undefined;
    }

    const unlisteners: UnlistenFn[] = [];

    if (callbacks.onSnapshot) {
      unlisteners.push(await listen<RuntimeSnapshotEvent>('runtime://snapshot', (event) => callbacks.onSnapshot?.(event.payload)));
    }
    if (callbacks.onERC) {
      unlisteners.push(await listen<RuntimeReportEvent<ERCReport>>('runtime://erc', (event) => callbacks.onERC?.(event.payload)));
    }
    if (callbacks.onDRC) {
      unlisteners.push(await listen<RuntimeReportEvent<DRCReport>>('runtime://drc', (event) => callbacks.onDRC?.(event.payload)));
    }
    if (callbacks.onEvent) {
      unlisteners.push(
        await listen<RuntimeEventRecord<Record<string, unknown>>>('runtime://event', (event) =>
          callbacks.onEvent?.(normalizeRuntimeEventRecord(event.payload)),
        ),
      );
    }
    if (callbacks.onProjectSaved) {
      unlisteners.push(
        await listen<RuntimePersistedEvent>('runtime://project-saved', (event) =>
          callbacks.onProjectSaved?.(event.payload),
        ),
      );
    }

    return () => {
      for (const unlisten of unlisteners) {
        unlisten();
      }
    };
  },

  generateBOM: async (): Promise<IPCResponse<BOMReport>> => {
    return safeInvoke<IPCResponse<BOMReport>>('generate_bom', {}, {
      success: true,
      data: {
        items: [],
        missingFootprints: [],
        unlinkedSymbols: [],
      },
    });
  },

  generateManufacturingArchive: async (): Promise<IPCResponse<ManufacturingArchive>> => {
    return safeInvoke<IPCResponse<ManufacturingArchive>>('generate_manufacturing_archive', {}, {
      success: false,
      error: 'Manufacturing archive generation requires native runtime',
    });
  },

  exportNetlist: async (): Promise<IPCResponse<NetlistDocument>> => {
    return safeInvoke<IPCResponse<NetlistDocument>>('export_runtime_netlist', {}, {
      success: true,
      data: { nets: {} },
    });
  },

  exportEdif: async (): Promise<IPCResponse<string>> => {
    return safeInvoke<IPCResponse<string>>('export_runtime_edif', {}, {
      success: false,
      error: 'EDIF export requires native runtime',
    });
  },

  exportIpc2581Summary: async (): Promise<IPCResponse<string>> => {
    return safeInvoke<IPCResponse<string>>('export_runtime_ipc2581_summary', {}, {
      success: false,
      error: 'IPC-2581 export requires native runtime',
    });
  },

  analyzeConstraints: async (): Promise<IPCResponse<ConstraintExecutionReport>> => {
    return safeInvoke<IPCResponse<ConstraintExecutionReport>>('analyze_runtime_constraints', {}, {
      success: true,
      data: { violations: [], affectedNets: [] },
    });
  },

  analyzeSignalIntegrity: async (): Promise<IPCResponse<SignalIntegrityReport>> => {
    return safeInvoke<IPCResponse<SignalIntegrityReport>>(
      'analyze_runtime_signal_integrity',
      {},
      {
        success: true,
        data: { nets: [], maxSkewMm: null },
      },
    );
  },

  refillCopper: async (
    request: CopperPourRequest,
  ): Promise<IPCResponse<CopperPourResult>> => {
    return safeInvoke<IPCResponse<CopperPourResult>>('refill_runtime_copper', { request }, {
      success: true,
      data: { regions: [], isolatedIslands: [] },
    });
  },

  routeInteractive: async (
    request: InteractiveRouteRequest,
  ): Promise<IPCResponse<InteractiveRouteResponse | null>> => {
    return safeInvoke<IPCResponse<InteractiveRouteResponse | null>>(
      'route_runtime_interactive',
      { request },
      { success: true, data: null },
    );
  },

  routeDifferentialPair: async (
    request: DifferentialPairRouteRequest,
  ): Promise<IPCResponse<DifferentialPairReport | null>> => {
    return safeInvoke<IPCResponse<DifferentialPairReport | null>>(
      'route_runtime_differential_pair',
      { request },
      { success: true, data: null },
    );
  },

  getHierarchicalGraph: async (): Promise<IPCResponse<HierarchicalProjectGraph>> => {
    return safeInvoke<IPCResponse<HierarchicalProjectGraph>>('get_runtime_hierarchical_graph', {}, {
      success: true,
      data: { sheets: [], blockDependencies: {} },
    });
  },

  getLocalAIStatus: async (): Promise<IPCResponse<LocalInferenceStatus>> => {
    return safeInvoke<IPCResponse<LocalInferenceStatus>>('get_local_ai_status', {}, {
      success: true,
      data: {
        ollamaAvailable: false,
        llamaCppAvailable: false,
        onnxRuntimeAvailable: false,
        detectedModels: [],
        gpu: { metalAvailable: false, cudaAvailable: false, cpuFallback: true },
      },
    });
  },

  runEngineeringCopilot: async (
    request: EngineeringPromptRequest,
  ): Promise<IPCResponse<CopilotResponse>> => {
    return safeInvoke<IPCResponse<CopilotResponse>>('run_engineering_copilot', { request }, {
      success: true,
      data: {
        provider: 'deterministic-local',
        model: 'engineering-rule-runtime',
        response: request.prompt,
        usedFallback: true,
      },
    });
  },

  analyzeTelemetryIntelligence: async (): Promise<IPCResponse<TelemetryIntelligenceReport>> => {
    return safeInvoke<IPCResponse<TelemetryIntelligenceReport>>('analyze_telemetry_intelligence', {}, {
      success: true,
      data: { anomalies: [], driftChannels: [], predictedInstability: [] },
    });
  },

  getEngineeringKnowledgeGraph: async (): Promise<IPCResponse<EngineeringKnowledgeGraph>> => {
    return safeInvoke<IPCResponse<EngineeringKnowledgeGraph>>('get_engineering_knowledge_graph', {}, {
      success: true,
      data: { nodes: [], edges: [] },
    });
  },

  analyzeSimulationIntelligence: async (
    durationS?: number,
    dtS?: number,
  ): Promise<IPCResponse<SimulationInsightReport>> => {
    return safeInvoke<IPCResponse<SimulationInsightReport>>(
      'analyze_simulation_intelligence',
      { durationS, dtS },
      { success: true, data: { unstableNets: [], timingWarnings: [], powerWarnings: [] } },
    );
  },

  analyzeDigitalTwinIntelligence: async (
    durationS?: number,
    dtS?: number,
  ): Promise<IPCResponse<DigitalTwinReport>> => {
    return safeInvoke<IPCResponse<DigitalTwinReport>>(
      'analyze_digital_twin_intelligence',
      { durationS, dtS },
      { success: true, data: { divergenceScore: 0, mismatchedChannels: [], predictedFailures: [] } },
    );
  },

  getAIRouteAdvice: async (): Promise<IPCResponse<RouteAdvice>> => {
    return safeInvoke<IPCResponse<RouteAdvice>>('get_ai_route_advice', {}, {
      success: true,
      data: {
        summary: 'No local AI route guidance available in browser preview',
        congestionRisk: 0,
        manufacturabilityRisk: 0,
        recommendedLayer: null,
      },
    });
  },

  indexEngineeringSemantics: async (): Promise<IPCResponse<string>> => {
    return safeInvoke<IPCResponse<string>>('index_engineering_semantics', {}, {
      success: true,
      data: 'semantic-index-updated',
    });
  },

  searchEngineeringSemantics: async (
    request: SemanticSearchRequest,
  ): Promise<IPCResponse<SemanticSearchResult[]>> => {
    return safeInvoke<IPCResponse<SemanticSearchResult[]>>('search_engineering_semantics', { request }, {
      success: true,
      data: [],
    });
  },

  executeEngineeringAgent: async (
    payload: AgentRuntimeRequest,
  ): Promise<IPCResponse<AgentExecutionReport>> => {
    return safeInvoke<IPCResponse<AgentExecutionReport>>('execute_engineering_agent', { payload }, {
      success: true,
      data: {
        summary: payload.request.goal,
        steps: [],
        blockedOnApproval: false,
      },
    });
  },

  writeRecoverySnapshot: async (): Promise<IPCResponse<RecoverySnapshot>> => {
    return safeInvoke<IPCResponse<RecoverySnapshot>>('write_recovery_snapshot', {}, {
      success: false,
      error: 'Recovery snapshots require native runtime',
    });
  },

  inspectRecoverySnapshots: async (): Promise<IPCResponse<RecoveryStatus>> => {
    return safeInvoke<IPCResponse<RecoveryStatus>>('inspect_recovery_snapshots', {}, {
      success: true,
      data: { snapshots: [], latestValidSnapshot: null },
    });
  },

  inspectPluginRuntime: async (): Promise<IPCResponse<PluginRuntimeStatus>> => {
    return safeInvoke<IPCResponse<PluginRuntimeStatus>>('inspect_plugin_runtime', {}, {
      success: true,
      data: { plugins: [], rejected: [] },
    });
  },

  profileRuntimePerformance: async (): Promise<IPCResponse<RuntimePerformanceSnapshot>> => {
    return safeInvoke<IPCResponse<RuntimePerformanceSnapshot>>('profile_runtime_performance', {}, {
      success: true,
      data: { activeTasks: 0, failedTasks: 0, estimatedMemoryPressure: 0, workerUtilization: {} },
    });
  },

  optimizeRenderBatches: async (
    request: RenderOptimizationRequest,
  ): Promise<IPCResponse<RenderOptimizationReport>> => {
    return safeInvoke<IPCResponse<RenderOptimizationReport>>('optimize_render_batches', { request }, {
      success: true,
      data: { batchCount: 0, virtualizedEntities: 0, streamingChunks: 0 },
    });
  },

  validateRuntimeCommand: async (command: string): Promise<IPCResponse<RuntimeSecurityReport>> => {
    return safeInvoke<IPCResponse<RuntimeSecurityReport>>('validate_runtime_command', { command }, {
      success: true,
      data: { allowed: false, reason: 'Native security manager unavailable in browser preview' },
    });
  },

  inspectReleaseBuilds: async (): Promise<IPCResponse<ReleaseBuildStatus>> => {
    return safeInvoke<IPCResponse<ReleaseBuildStatus>>('inspect_release_builds', {}, {
      success: true,
      data: {
        version: '0.2.0',
        macosDmg: false,
        windowsMsi: false,
        linuxAppImage: false,
        updaterReady: false,
      },
    });
  },

  collectRuntimeDiagnostics: async (): Promise<IPCResponse<RuntimeDiagnosticsReport>> => {
    return safeInvoke<IPCResponse<RuntimeDiagnosticsReport>>('collect_runtime_diagnostics', {}, {
      success: true,
      data: {
        generatedAtUnixMs: Date.now(),
        recovery: { snapshots: [], latestValidSnapshot: null },
        plugins: { plugins: [], rejected: [] },
        performance: { activeTasks: 0, failedTasks: 0, estimatedMemoryPressure: 0, workerUtilization: {} },
        release: { version: '0.2.0', macosDmg: false, windowsMsi: false, linuxAppImage: false, updaterReady: false },
      },
    });
  },

  rebalanceWorkerRuntime: async (): Promise<IPCResponse<Record<string, number>>> => {
    return safeInvoke<IPCResponse<Record<string, number>>>('rebalance_worker_runtime', {}, {
      success: true,
      data: {},
    });
  },
};
