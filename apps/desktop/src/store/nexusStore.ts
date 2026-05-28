'use client';

import { ipcEngineeringRuntime, ipcSimulation, ipcSystem, isTauri } from '@nexus/ipc-client';
import type {
  CopilotMessage,
  DRCReport,
  EngineeringModule,
  FirmwareBuildRecord,
  ERCReport,
  PanelDefinition,
  RuntimeEventPayload,
  RuntimeEventRecord,
  RuntimeSnapshot,
  SchematicPinMutation,
  SimulationState,
  SystemSnapshot,
  TelemetryPacket,
  TerminalEntry,
  TraceMutation,
  WorkspaceConfig,
  WorkspaceTemplate,
} from '@nexus/types';
import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { bootstrapRuntimeProject, defaultRuntimeProjectPath } from './runtimeProject';

const nowId = (prefix: string) => `${prefix}-${Date.now()}-${Math.round(Math.random() * 1e4)}`;
let runtimeUnsubscribe: (() => void) | null = null;

const panelRegistry: PanelDefinition[] = [
  {
    id: 'mission-control',
    kind: 'mission-control',
    title: 'Mission Control',
    subtitle: 'Cross-domain orchestration for the active lab workspace',
    module: 'telemetry',
    defaultSize: 'xl',
  },
  {
    id: 'cad-scene',
    kind: 'cad-scene',
    title: 'CAD Scene',
    subtitle: 'Assembly and geometry viewport',
    module: 'cad',
    defaultSize: 'lg',
  },
  {
    id: 'schematic',
    kind: 'schematic',
    title: 'Schematic Matrix',
    subtitle: 'Net graph, symbol flow, and board intent',
    module: 'eda',
    defaultSize: 'lg',
  },
  {
    id: 'telemetry',
    kind: 'telemetry',
    title: 'Telemetry Streams',
    subtitle: 'Signal buses, mission traces, and anomaly feed',
    module: 'telemetry',
    defaultSize: 'lg',
  },
  {
    id: 'firmware',
    kind: 'firmware',
    title: 'Firmware Forge',
    subtitle: 'Build, flash, debug, and target orchestration',
    module: 'firmware',
    defaultSize: 'lg',
  },
  {
    id: 'robotics',
    kind: 'robotics',
    title: 'Robotics Motion',
    subtitle: 'Kinematics, localization, and route planning',
    module: 'robotics',
    defaultSize: 'md',
  },
  {
    id: 'digital-twin',
    kind: 'digital-twin',
    title: 'Digital Twin',
    subtitle: 'Replica health, replay, and predictive sync',
    module: 'digitalTwin',
    defaultSize: 'md',
  },
  {
    id: 'copilot',
    kind: 'copilot',
    title: 'Copilot',
    subtitle: 'Engineering assistant with live workspace context',
    module: 'copilot',
    defaultSize: 'md',
  },
  {
    id: 'terminal',
    kind: 'terminal',
    title: 'Engineering Terminal',
    subtitle: 'Runtime logs and command execution channel',
    module: 'firmware',
    defaultSize: 'md',
  },
];

const defaultTemplates: WorkspaceTemplate[] = [
  {
    id: 'systems-lab',
    name: 'Systems Lab',
    description: 'Cross-domain control room for simulation, firmware, and telemetry.',
    modules: ['telemetry', 'firmware', 'digitalTwin', 'copilot', 'iot'],
  },
  {
    id: 'robotics-lab',
    name: 'Robotics Lab',
    description: 'Motion planning, sensor fusion, and embedded bring-up.',
    modules: ['robotics', 'telemetry', 'firmware', 'copilot', 'digitalTwin'],
  },
  {
    id: 'pcb-lab',
    name: 'Electronics Lab',
    description: 'Schematic capture, board routing foundations, and diagnostics.',
    modules: ['eda', 'firmware', 'telemetry', 'copilot'],
  },
  {
    id: 'digital-twin-lab',
    name: 'Digital Twin Lab',
    description: 'Replica sync, analytics, control loops, and replay.',
    modules: ['digitalTwin', 'telemetry', 'iot', 'cad', 'copilot'],
  },
];

const defaultWorkspaces: WorkspaceConfig[] = [
  {
    id: 'ws-systems',
    name: 'Orion Systems Lab',
    rootPath: '/Users/kishore/Documents/Celeby/Nexus',
    createdAt: new Date().toISOString(),
    template: 'systems-lab',
    modules: ['telemetry', 'firmware', 'digitalTwin', 'copilot', 'iot'],
  },
  {
    id: 'ws-robotics',
    name: 'Atlas Robotics Cell',
    rootPath: '/Users/kishore/Documents/Celeby/Nexus',
    createdAt: new Date().toISOString(),
    template: 'robotics-lab',
    modules: ['robotics', 'telemetry', 'firmware', 'copilot', 'digitalTwin'],
  },
];

const defaultSimulationState: SimulationState = {
  tick: 0,
  temperature: 24.5,
  coreLoad: 0,
  activeNodes: 0,
  isRunning: false,
  solverMode: 'paused',
};

const defaultSystemSnapshot: SystemSnapshot = {
  platform: 'macOS',
  runtime: 'Tauri v2',
  version: '0.1.0',
  gpu: 'Metal / WebGPU bridge',
  workspaceRoot: '/Users/kishore/Documents/Celeby/Nexus',
  bridge: {
    connected: false,
    port: '/dev/tty.nexus-virtual',
    deviceType: 'Virtual Bridge',
    baudRate: 115200,
    bufferSize: 4096,
  },
  services: [
    { id: 'sim', name: 'Simulation Engine', status: 'standby' },
    { id: 'eda', name: 'EDA Graph Runtime', status: 'online' },
    { id: 'bridge', name: 'Hardware Bridge', status: 'standby' },
    { id: 'copilot', name: 'AI Copilot', status: 'online' },
  ],
};

const defaultTelemetry: TelemetryPacket[] = [
  {
    timestamp: Date.now() - 18_000,
    category: 'system',
    level: 'info',
    message: 'NEXUS shell initialized with shared engineering runtime.',
  },
  {
    timestamp: Date.now() - 9_000,
    category: 'eda',
    level: 'info',
    message: 'Schematic graph cache warmed for the active workspace.',
  },
  {
    timestamp: Date.now() - 4_000,
    category: 'telemetry',
    level: 'warn',
    message: 'Telemetry replay buffering at 24 ms mean latency.',
  },
];

const defaultTerminal: TerminalEntry[] = [
  {
    id: nowId('term'),
    level: 'system',
    text: 'NEXUS runtime booted. Awaiting operator command stream.',
    timestamp: Date.now() - 10_000,
  },
  {
    id: nowId('term'),
    level: 'stdout',
    text: 'bridge://sim-engine registered on localhost transport',
    timestamp: Date.now() - 8_000,
  },
];

const defaultCopilot: CopilotMessage[] = [
  {
    id: nowId('copilot'),
    sender: 'nexus',
    text: 'Engineering context synchronized. Ask for a build, simulation check, or design review.',
    timestamp: Date.now() - 6_000,
  },
];

const defaultFirmwareBuild: FirmwareBuildRecord = {
  id: 'build-active',
  profile: 'debug',
  target: 'esp32dev',
  status: 'idle',
  lastOutput: ['Toolchains ready', 'Awaiting build request'],
};

const defaultRuntimeSnapshot: RuntimeSnapshot = {
  revision: 0,
  graphRevision: 0,
  dirtyNodeCount: 0,
  schematicNetCount: 0,
  ercViolationCount: 0,
  drcViolationCount: 0,
};

const defaultERCReport: ERCReport = {
  componentCount: 0,
  netCount: 0,
  violations: [],
};

const defaultDRCReport: DRCReport = {
  violationCount: 0,
  unroutedNets: [],
  minimumClearanceMm: null,
  totalTraceLengthMm: 0,
  violations: [],
};

const runtimeStatusLabel = (connected: boolean) => (connected ? 'Live' : 'Preview');

const buildModuleRegistry = (
  snapshot: RuntimeSnapshot,
  drcReport: DRCReport,
  connected: boolean,
): EngineeringModule[] => [
  {
    id: 'cad',
    name: 'CAD Studio',
    shortName: 'CAD',
    description: '3D scene composition, assemblies, and geometry review.',
    accent: 'cyan',
    status: 'online',
    metrics: [
      { label: 'Bodies', value: '42' },
      { label: 'Constraints', value: '118' },
    ],
  },
  {
    id: 'eda',
    name: 'EDA Matrix',
    shortName: 'EDA',
    description: 'Schematic, net connectivity, ERC/DRC, and board planning.',
    accent: 'orange',
    status: connected ? 'online' : 'standby',
    metrics: [
      { label: 'Nets', value: String(snapshot.schematicNetCount) },
      { label: 'DRC', value: String(snapshot.drcViolationCount) },
    ],
  },
  {
    id: 'telemetry',
    name: 'Telemetry Nexus',
    shortName: 'TEL',
    description: 'Mission-stream visualization, FFT, and anomaly analysis.',
    accent: 'green',
    status: 'online',
    metrics: [
      { label: 'Dirty', value: String(snapshot.dirtyNodeCount) },
      { label: 'Sync', value: runtimeStatusLabel(connected) },
    ],
  },
  {
    id: 'firmware',
    name: 'Firmware Forge',
    shortName: 'FW',
    description: 'Embedded development, build orchestration, flashing, and debug.',
    accent: 'magenta',
    status: 'online',
    metrics: [
      { label: 'Targets', value: 'ESP32' },
      { label: 'Profile', value: 'Debug' },
    ],
  },
  {
    id: 'robotics',
    name: 'Robotics Motion',
    shortName: 'BOT',
    description: 'Actuation, kinematics, SLAM foundations, and path review.',
    accent: 'purple',
    status: 'standby',
    metrics: [
      { label: 'DOF', value: '6' },
      { label: 'Planner', value: 'A*' },
    ],
  },
  {
    id: 'digitalTwin',
    name: 'Digital Twin',
    shortName: 'TWIN',
    description: 'Hardware mirroring, replay, and predictive synchronization.',
    accent: 'cyan',
    status: connected ? 'online' : 'standby',
    metrics: [
      { label: 'Revision', value: String(snapshot.revision) },
      { label: 'Sync', value: connected ? 'Active' : 'Local' },
    ],
  },
  {
    id: 'iot',
    name: 'IoT Fabric',
    shortName: 'IOT',
    description: 'Protocol orchestration across MQTT, CAN, BLE, and industrial buses.',
    accent: 'orange',
    status: 'standby',
    metrics: [
      { label: 'Nodes', value: '27' },
      { label: 'Bus', value: 'CAN/MQTT' },
    ],
  },
  {
    id: 'copilot',
    name: 'AI Copilot',
    shortName: 'AI',
    description: 'Engineering reasoning, diagnostics, and task automation.',
    accent: 'green',
    status: 'online',
    metrics: [
      { label: 'ERC', value: String(snapshot.ercViolationCount) },
      { label: 'Route', value: `${drcReport.unroutedNets.length} open` },
    ],
  },
];

const describeRuntimeEvent = (record: RuntimeEventRecord<RuntimeEventPayload>) => {
  const payload = record.event;

  if ('graphUpdated' in payload) {
    return {
      category: 'eda' as const,
      level: 'info' as const,
      message: `Runtime graph recomputed ${payload.graphUpdated.recomputedNodes.length} nodes at revision ${payload.graphUpdated.revision}.`,
    };
  }

  if ('schematicResolved' in payload) {
    return {
      category: 'eda' as const,
      level: payload.schematicResolved.violationCount > 0 ? ('warn' as const) : ('info' as const),
      message: `ERC completed: ${payload.schematicResolved.netCount} nets, ${payload.schematicResolved.violationCount} violations.`,
    };
  }

  if ('pcbValidated' in payload) {
    return {
      category: 'eda' as const,
      level: payload.pcbValidated.violationCount > 0 ? ('warn' as const) : ('info' as const),
      message: `DRC completed: ${payload.pcbValidated.violationCount} violations, ${payload.pcbValidated.unroutedNetCount} unrouted nets.`,
    };
  }

  return {
    category: 'system' as const,
    level: 'info' as const,
    message: `Runtime snapshot persisted at revision ${payload.snapshotPersisted.revision}.`,
  };
};

interface NexusShellState {
  initialized: boolean;
  runtimeConnected: boolean;
  runtimeProjectPath: string;
  runtimeSnapshot: RuntimeSnapshot;
  ercReport: ERCReport;
  drcReport: DRCReport;
  runtimeEvents: RuntimeEventRecord<RuntimeEventPayload>[];
  workspaceTemplates: WorkspaceTemplate[];
  workspacesList: WorkspaceConfig[];
  activeWorkspace: WorkspaceConfig | null;
  modules: EngineeringModule[];
  panelRegistry: PanelDefinition[];
  visiblePanelIds: string[];
  systemSnapshot: SystemSnapshot;
  simulationState: SimulationState;
  telemetryLogs: TelemetryPacket[];
  terminalEntries: TerminalEntry[];
  copilotMessages: CopilotMessage[];
  firmwareBuild: FirmwareBuildRecord;
  firmwareSource: string;
  initialize: () => Promise<void>;
  syncRuntimeState: () => Promise<void>;
  setWorkspace: (workspaceId: string) => void;
  createWorkspaceFromTemplate: (templateId: WorkspaceTemplate['id'], name: string) => void;
  togglePanel: (panelId: string) => void;
  addTelemetry: (packet: Omit<TelemetryPacket, 'timestamp'>) => void;
  appendTerminalEntry: (entry: Omit<TerminalEntry, 'id' | 'timestamp'>) => void;
  fetchSimulationState: () => Promise<void>;
  startSimulation: () => Promise<void>;
  stopSimulation: () => Promise<void>;
  runFirmwareBuild: () => Promise<void>;
  executeTerminalCommand: (command: string) => Promise<void>;
  sendCopilotMessage: (text: string) => void;
  mutateSchematicPinNet: (mutation: SchematicPinMutation) => Promise<void>;
  mutatePcbTrace: (mutation: TraceMutation) => Promise<void>;
  saveRuntimeProject: () => Promise<void>;
}

export const useNexusStore = create<NexusShellState>()(
  subscribeWithSelector(
    immer((set, get) => ({
      initialized: false,
      runtimeConnected: false,
      runtimeProjectPath: defaultRuntimeProjectPath,
      runtimeSnapshot: defaultRuntimeSnapshot,
      ercReport: defaultERCReport,
      drcReport: defaultDRCReport,
      runtimeEvents: [],
      workspaceTemplates: defaultTemplates,
      workspacesList: defaultWorkspaces,
      activeWorkspace: defaultWorkspaces[0]!,
      modules: buildModuleRegistry(defaultRuntimeSnapshot, defaultDRCReport, false),
      panelRegistry,
      visiblePanelIds: ['mission-control', 'cad-scene', 'schematic', 'telemetry', 'firmware', 'copilot', 'terminal'],
      systemSnapshot: defaultSystemSnapshot,
      simulationState: defaultSimulationState,
      telemetryLogs: defaultTelemetry,
      terminalEntries: defaultTerminal,
      copilotMessages: defaultCopilot,
      firmwareBuild: defaultFirmwareBuild,
      firmwareSource: [
        '#include <nexus/runtime.h>',
        '',
        'void nexus_setup(void) {',
        '  nexus_attach_stream("powertrain/temp");',
        '  nexus_register_node("motor_controller");',
        '}',
        '',
        'void nexus_loop(void) {',
        '  const float current = nexus_read_signal("drive.current");',
        '  if (current > 8.2f) {',
        '    nexus_emit_event("cooling_boost");',
        '  }',
        '}',
      ].join('\n'),

      initialize: async () => {
        if (get().initialized) {
          return;
        }

        const [snapshotResponse, templatesResponse, simulationResponse] = await Promise.all([
          ipcSystem.getSnapshot(),
          ipcSystem.listWorkspaceTemplates(),
          ipcSimulation.getState(),
        ]);

        const systemSnapshot = snapshotResponse.success && snapshotResponse.data ? snapshotResponse.data : defaultSystemSnapshot;
        const runtimeProjectPath = `${systemSnapshot.workspaceRoot}/.nexus/runtime-project.json`;
        let runtimeConnected = isTauri();

        const runtimeLoadResponse = await ipcEngineeringRuntime.loadProjectFromFile(runtimeProjectPath);
        if (!runtimeLoadResponse.success) {
          const bootstrapResponse = await ipcEngineeringRuntime.loadProject(bootstrapRuntimeProject);
          runtimeConnected = runtimeConnected && bootstrapResponse.success;
          if (bootstrapResponse.success) {
            await ipcEngineeringRuntime.saveProject(runtimeProjectPath);
          }
        }

        const [runtimeSnapshotResponse, ercResponse, drcResponse, eventsResponse] = await Promise.all([
          ipcEngineeringRuntime.getSnapshot(),
          ipcEngineeringRuntime.runERC(),
          ipcEngineeringRuntime.runDRC(),
          ipcEngineeringRuntime.listEvents(32),
        ]);

        if (runtimeUnsubscribe) {
          runtimeUnsubscribe();
        }
        runtimeUnsubscribe = await ipcEngineeringRuntime.subscribe({
          onSnapshot: (event) => {
            set((state) => {
              state.runtimeConnected = true;
              state.runtimeSnapshot = event.snapshot;
              state.modules = buildModuleRegistry(event.snapshot, state.drcReport, true);
            });
          },
          onERC: (event) => {
            set((state) => {
              state.runtimeConnected = true;
              state.runtimeSnapshot = event.snapshot;
              state.ercReport = event.report;
              state.modules = buildModuleRegistry(event.snapshot, state.drcReport, true);
            });
            get().addTelemetry({
              category: 'eda',
              level: event.report.violations.length > 0 ? 'warn' : 'info',
              message: `ERC stream update: ${event.report.netCount} nets, ${event.report.violations.length} violations.`,
            });
          },
          onDRC: (event) => {
            set((state) => {
              state.runtimeConnected = true;
              state.runtimeSnapshot = event.snapshot;
              state.drcReport = event.report;
              state.modules = buildModuleRegistry(event.snapshot, event.report, true);
            });
            get().addTelemetry({
              category: 'eda',
              level: event.report.violationCount > 0 ? 'warn' : 'info',
              message: `DRC stream update: ${event.report.violationCount} violations, ${event.report.unroutedNets.length} unrouted nets.`,
            });
          },
          onEvent: (event) => {
            const described = describeRuntimeEvent(event);
            set((state) => {
              state.runtimeEvents.unshift(event);
              state.runtimeEvents = state.runtimeEvents.slice(0, 40);
            });
            get().addTelemetry(described);
          },
          onProjectSaved: (event) => {
            set((state) => {
              state.runtimeProjectPath = event.path;
              state.runtimeSnapshot = event.snapshot;
            });
            get().appendTerminalEntry({
              level: 'system',
              text: `Runtime project persisted to ${event.path}`,
            });
          },
        });

        set((state) => {
          state.initialized = true;
          state.systemSnapshot = systemSnapshot;
          state.runtimeProjectPath = runtimeProjectPath;
          state.runtimeConnected = runtimeConnected;
          if (templatesResponse.success && templatesResponse.data) {
            state.workspaceTemplates = templatesResponse.data;
          }
          if (simulationResponse.success && simulationResponse.data) {
            state.simulationState = simulationResponse.data;
          }
          if (runtimeSnapshotResponse.success && runtimeSnapshotResponse.data) {
            state.runtimeSnapshot = runtimeSnapshotResponse.data;
          }
          if (ercResponse.success && ercResponse.data) {
            state.ercReport = ercResponse.data;
          }
          if (drcResponse.success && drcResponse.data) {
            state.drcReport = drcResponse.data;
          }
          if (eventsResponse.success && eventsResponse.data) {
            state.runtimeEvents = eventsResponse.data as RuntimeEventRecord<RuntimeEventPayload>[];
          }
          state.modules = buildModuleRegistry(
            state.runtimeSnapshot,
            state.drcReport,
            state.runtimeConnected,
          );
        });

        get().appendTerminalEntry({
          level: 'system',
          text: runtimeConnected
            ? `Engineering runtime synchronized through ${runtimeProjectPath}`
            : 'Engineering runtime running in preview fallback mode',
        });
      },

      syncRuntimeState: async () => {
        const [snapshotResponse, ercResponse, drcResponse, eventsResponse] = await Promise.all([
          ipcEngineeringRuntime.getSnapshot(),
          ipcEngineeringRuntime.runERC(),
          ipcEngineeringRuntime.runDRC(),
          ipcEngineeringRuntime.listEvents(32),
        ]);

        set((state) => {
          if (snapshotResponse.success && snapshotResponse.data) {
            state.runtimeSnapshot = snapshotResponse.data;
          }
          if (ercResponse.success && ercResponse.data) {
            state.ercReport = ercResponse.data;
          }
          if (drcResponse.success && drcResponse.data) {
            state.drcReport = drcResponse.data;
          }
          if (eventsResponse.success && eventsResponse.data) {
            state.runtimeEvents = eventsResponse.data as RuntimeEventRecord<RuntimeEventPayload>[];
          }
          state.modules = buildModuleRegistry(
            state.runtimeSnapshot,
            state.drcReport,
            state.runtimeConnected,
          );
        });
      },

      setWorkspace: (workspaceId) => {
        const nextWorkspace = get().workspacesList.find((workspace) => workspace.id === workspaceId);
        if (!nextWorkspace) {
          return;
        }

        set((state) => {
          state.activeWorkspace = nextWorkspace;
          state.visiblePanelIds = panelRegistry
            .filter((panel) => nextWorkspace.modules.includes(panel.module))
            .map((panel) => panel.id);
        });

        get().addTelemetry({
          category: 'system',
          level: 'info',
          message: `Workspace switched to ${nextWorkspace.name}`,
          meta: { template: nextWorkspace.template },
        });
      },

      createWorkspaceFromTemplate: (templateId, name) => {
        const template = get().workspaceTemplates.find((item) => item.id === templateId);
        if (!template) {
          return;
        }

        const workspace: WorkspaceConfig = {
          id: nowId('ws'),
          name,
          rootPath: `/Users/kishore/Documents/Celeby/${name.replace(/\s+/g, '-')}`,
          createdAt: new Date().toISOString(),
          template: template.id,
          modules: template.modules,
        };

        set((state) => {
          state.workspacesList.unshift(workspace);
          state.activeWorkspace = workspace;
          state.visiblePanelIds = panelRegistry
            .filter((panel) => workspace.modules.includes(panel.module))
            .map((panel) => panel.id);
        });

        get().addTelemetry({
          category: 'system',
          level: 'info',
          message: `Workspace created from ${template.name}`,
          meta: { workspace: name },
        });
      },

      togglePanel: (panelId) => {
        set((state) => {
          if (state.visiblePanelIds.includes(panelId)) {
            state.visiblePanelIds = state.visiblePanelIds.filter((id) => id !== panelId);
            return;
          }
          state.visiblePanelIds.push(panelId);
        });
      },

      addTelemetry: (packet) => {
        set((state) => {
          state.telemetryLogs.unshift({
            ...packet,
            timestamp: Date.now(),
          });
          state.telemetryLogs = state.telemetryLogs.slice(0, 40);
        });
      },

      appendTerminalEntry: (entry) => {
        set((state) => {
          state.terminalEntries.unshift({
            ...entry,
            id: nowId('term'),
            timestamp: Date.now(),
          });
          state.terminalEntries = state.terminalEntries.slice(0, 50);
        });
      },

      fetchSimulationState: async () => {
        const response = await ipcSimulation.getState();
        if (response.success && response.data) {
          set((state) => {
            state.simulationState = response.data!;
          });
        }
      },

      startSimulation: async () => {
        const response = await ipcSimulation.start();
        if (response.success) {
          get().appendTerminalEntry({
            level: 'system',
            text: response.data ?? 'Simulation started',
          });
          get().addTelemetry({
            category: 'simulation',
            level: 'info',
            message: 'Simulation runtime started',
          });
          await get().fetchSimulationState();
        }
      },

      stopSimulation: async () => {
        const response = await ipcSimulation.stop();
        if (response.success) {
          get().appendTerminalEntry({
            level: 'system',
            text: response.data ?? 'Simulation stopped',
          });
          get().addTelemetry({
            category: 'simulation',
            level: 'warn',
            message: 'Simulation runtime halted',
          });
          await get().fetchSimulationState();
        }
      },

      runFirmwareBuild: async () => {
        set((state) => {
          state.firmwareBuild.status = 'building';
          state.firmwareBuild.lastOutput = [
            'Preparing embedded target graph...',
            'Resolving toolchain and linker map...',
            'Compiling workspace firmware bundle...',
          ];
        });

        const response = await ipcSimulation.executeCommand('cargo build --release');

        set((state) => {
          state.firmwareBuild.status = response.success ? 'success' : 'failed';
          state.firmwareBuild.lastOutput = [
            ...state.firmwareBuild.lastOutput,
            response.data ?? response.error ?? 'Build finished',
            response.success ? 'Flash manifest emitted to active workspace.' : 'Build pipeline reported errors.',
          ];
        });

        get().appendTerminalEntry({
          level: response.success ? 'stdout' : 'stderr',
          text: response.data ?? response.error ?? 'Firmware build completed',
        });
        get().addTelemetry({
          category: 'firmware',
          level: response.success ? 'info' : 'error',
          message: response.success ? 'Firmware build completed successfully' : 'Firmware build failed',
        });
      },

      executeTerminalCommand: async (command) => {
        get().appendTerminalEntry({ level: 'system', text: `$ ${command}` });
        const response = await ipcSimulation.executeCommand(command);
        get().appendTerminalEntry({
          level: response.success ? 'stdout' : 'stderr',
          text: response.data ?? response.error ?? 'Command finished',
        });
      },

      sendCopilotMessage: (text) => {
        const trimmed = text.trim();
        if (!trimmed) {
          return;
        }

        const simulation = get().simulationState;
        const workspace = get().activeWorkspace;
        const runtimeSnapshot = get().runtimeSnapshot;
        const ercReport = get().ercReport;
        const drcReport = get().drcReport;

        set((state) => {
          state.copilotMessages.push({
            id: nowId('copilot'),
            sender: 'user',
            text: trimmed,
            timestamp: Date.now(),
          });
        });

        let responseText = `Mapped "${trimmed}" to the active engineering context.`;
        if (trimmed.toLowerCase().includes('status')) {
          responseText = `Workspace ${workspace?.name ?? 'Unknown'} is synchronized. Simulation is ${simulation.isRunning ? 'running' : 'idle'} at tick ${simulation.tick}. Runtime revision ${runtimeSnapshot.revision} tracks ${runtimeSnapshot.schematicNetCount} nets with ${ercReport.violations.length} ERC issues and ${drcReport.violationCount} DRC issues.`;
        } else if (trimmed.toLowerCase().includes('build')) {
          responseText = 'Firmware pipeline is ready. Use Build & Flash to compile the active embedded target bundle.';
        } else if (trimmed.toLowerCase().includes('eda')) {
          responseText = `EDA runtime is ${get().runtimeConnected ? 'attached to the native Rust core' : 'in preview mode'}. Current graph revision is ${runtimeSnapshot.graphRevision}, ERC reports ${ercReport.violations.length} violations, and DRC reports ${drcReport.violationCount} violations across ${drcReport.unroutedNets.length} unrouted nets.`;
        }

        set((state) => {
          state.copilotMessages.push({
            id: nowId('copilot'),
            sender: 'nexus',
            text: responseText,
            timestamp: Date.now(),
          });
        });

        get().addTelemetry({
          category: 'ai',
          level: 'info',
          message: `Copilot handled prompt: ${trimmed}`,
        });
      },

      mutateSchematicPinNet: async (mutation) => {
        const response = await ipcEngineeringRuntime.updateSchematicPinNet(mutation);
        if (response.success && response.data) {
          set((state) => {
            state.runtimeSnapshot = response.data!;
            state.modules = buildModuleRegistry(response.data!, state.drcReport, state.runtimeConnected);
          });
          await get().syncRuntimeState();
          await get().saveRuntimeProject();
        }
      },

      mutatePcbTrace: async (mutation) => {
        const response = await ipcEngineeringRuntime.updatePcbTrace(mutation);
        if (response.success && response.data) {
          set((state) => {
            state.runtimeSnapshot = response.data!;
            state.modules = buildModuleRegistry(response.data!, state.drcReport, state.runtimeConnected);
          });
          await get().syncRuntimeState();
          await get().saveRuntimeProject();
        }
      },

      saveRuntimeProject: async () => {
        const response = await ipcEngineeringRuntime.saveProject(get().runtimeProjectPath);
        if (response.success) {
          get().addTelemetry({
            category: 'system',
            level: 'info',
            message: `Runtime project saved to ${response.data ?? get().runtimeProjectPath}`,
          });
        }
      },
    })),
  ),
);
