export type TelemetryCategory =
  | 'system'
  | 'simulation'
  | 'hardware'
  | 'firmware'
  | 'eda'
  | 'cad'
  | 'telemetry'
  | 'robotics'
  | 'iot'
  | 'ai';

export type TelemetryLevel = 'info' | 'warn' | 'error' | 'fatal';

export interface SimulationState {
  tick: number;
  temperature: number;
  coreLoad: number;
  activeNodes: number;
  isRunning: boolean;
  solverMode?: 'realtime' | 'accelerated' | 'paused';
}

export interface WorkspaceConfig {
  id: string;
  name: string;
  rootPath: string;
  createdAt: string;
  template: WorkspaceTemplateId;
  modules: EngineeringModuleId[];
}

export interface TelemetryPacket {
  timestamp: number;
  category: TelemetryCategory;
  level: TelemetryLevel;
  message: string;
  meta?: Record<string, unknown>;
}

export interface IPCRequest<T = unknown> {
  action: string;
  payload: T;
}

export interface IPCResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface HardwareBridgeStatus {
  connected: boolean;
  port: string;
  deviceType: string;
  baudRate: number;
  bufferSize: number;
}

export type DeviceTransport = 'uart' | 'usbCdc' | 'lineProtocol' | 'binaryFramed';

export interface DeviceDescriptor {
  id: string;
  portPath: string;
  transport: DeviceTransport;
  boardFamily: string;
  connected: boolean;
  baudRate: number;
  metadata: Record<string, string>;
}

export interface HardwareRegistrySnapshot {
  devices: DeviceDescriptor[];
}

export type LocalModelProvider =
  | 'ollama'
  | 'llamaCpp'
  | 'onnxRuntime'
  | 'candle'
  | 'burnRs'
  | 'tract';

export interface LocalModelDescriptor {
  id: string;
  provider: LocalModelProvider;
  loaded: boolean;
  parameterHint?: string | null;
  quantization?: string | null;
}

export interface GPUCapabilitySnapshot {
  metalAvailable: boolean;
  cudaAvailable: boolean;
  cpuFallback: boolean;
}

export interface LocalInferenceStatus {
  ollamaAvailable: boolean;
  llamaCppAvailable: boolean;
  onnxRuntimeAvailable: boolean;
  detectedModels: LocalModelDescriptor[];
  gpu: GPUCapabilitySnapshot;
}

export type EngineeringModuleId =
  | 'cad'
  | 'eda'
  | 'telemetry'
  | 'firmware'
  | 'robotics'
  | 'digitalTwin'
  | 'iot'
  | 'copilot';

export interface EngineeringModule {
  id: EngineeringModuleId;
  name: string;
  shortName: string;
  description: string;
  accent: 'cyan' | 'green' | 'orange' | 'magenta' | 'purple';
  status: 'online' | 'standby' | 'degraded';
  metrics: Array<{ label: string; value: string }>;
}

export type WorkspaceTemplateId =
  | 'systems-lab'
  | 'robotics-lab'
  | 'pcb-lab'
  | 'digital-twin-lab';

export interface WorkspaceTemplate {
  id: WorkspaceTemplateId;
  name: string;
  description: string;
  modules: EngineeringModuleId[];
}

export type PanelKind =
  | 'mission-control'
  | 'cad-scene'
  | 'schematic'
  | 'telemetry'
  | 'firmware'
  | 'robotics'
  | 'digital-twin'
  | 'copilot'
  | 'terminal';

export interface PanelDefinition {
  id: string;
  kind: PanelKind;
  title: string;
  subtitle: string;
  module: EngineeringModuleId;
  defaultSize: 'sm' | 'md' | 'lg' | 'xl';
}

export interface PanelLayoutItem {
  id: string;
  panelId: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CopilotMessage {
  id: string;
  sender: 'user' | 'nexus';
  text: string;
  timestamp: number;
}

export interface TerminalEntry {
  id: string;
  level: 'stdout' | 'stderr' | 'system';
  text: string;
  timestamp: number;
}

export interface FirmwareBuildRecord {
  id: string;
  profile: 'debug' | 'release';
  target: string;
  status: 'idle' | 'building' | 'success' | 'failed';
  lastOutput: string[];
}

export type FirmwareToolchain =
  | 'platformIo'
  | 'cargo'
  | 'cargoEmbed'
  | 'arduinoCli'
  | 'espIdf';

export interface ToolchainDescriptor {
  toolchain: FirmwareToolchain;
  executable: string;
  available: boolean;
}

export interface FirmwareBuildRequest {
  workspaceRoot: string;
  target: string;
  profile: string;
  toolchain: FirmwareToolchain;
}

export interface FirmwareFlashRequest {
  workspaceRoot: string;
  target: string;
  portPath: string;
  toolchain: FirmwareToolchain;
}

export interface FirmwareExecutionReport {
  success: boolean;
  command: string[];
  logs: string[];
  artifactPath?: string | null;
}

export interface BuildArtifactRegistry {
  artifacts: Record<string, string>;
}

export interface SystemSnapshot {
  platform: string;
  runtime: string;
  version: string;
  gpu: string;
  workspaceRoot: string;
  bridge: HardwareBridgeStatus;
  services: Array<{
    id: string;
    name: string;
    status: 'online' | 'standby' | 'degraded';
  }>;
}

export interface EngineeringContextSnapshot {
  projectName: string;
  netCount: number;
  ercViolationCount: number;
  drcViolationCount: number;
  telemetryChannelCount: number;
  manufacturingRiskCount: number;
  signalsAnalyzed: number;
}

export interface EngineeringPromptRequest {
  prompt: string;
  preferredModel?: string | null;
  provider?: LocalModelProvider | null;
}

export interface CopilotResponse {
  provider: string;
  model: string;
  response: string;
  usedFallback: boolean;
}

export interface RouteAdvice {
  summary: string;
  congestionRisk: number;
  manufacturabilityRisk: number;
  recommendedLayer?: string | null;
}

export interface RuntimeProjectPinInput {
  id: string;
  name: string;
  pinType: string;
  net?: string | null;
}

export interface RuntimeProjectSchematicComponentInput {
  id: string;
  symbolId: string;
  symbolName: string;
  sheetPath: string;
  pins: RuntimeProjectPinInput[];
}

export interface RuntimePcbPoint {
  x: number;
  y: number;
}

export interface NetConstraint {
  net: string;
  minWidthMm?: number | null;
  maxLengthMm?: number | null;
  impedanceOhms?: number | null;
}

export interface DifferentialPairConstraint {
  pairName: string;
  positiveNet: string;
  negativeNet: string;
  targetGapMm: number;
  maxSkewMm: number;
  targetImpedanceOhms?: number | null;
}

export interface BoardConstraintSet {
  minTraceWidthMm?: number | null;
  minClearanceMm?: number | null;
  maxDrillMm?: number | null;
  differentialPairs: DifferentialPairConstraint[];
  netConstraints: NetConstraint[];
}

export interface TelemetrySample {
  channelId: string;
  timestampUnixMs: number;
  value: number;
  unit: string;
}

export interface TelemetryAnomaly {
  channelId: string;
  score: number;
  reason: string;
}

export interface TelemetryIntelligenceReport {
  anomalies: TelemetryAnomaly[];
  driftChannels: string[];
  predictedInstability: string[];
}

export interface RuntimeSignalChannel {
  id: string;
  name: string;
  unit: string;
  sampleRateHz: number;
  latestValue: number;
}

export interface TelemetryFrame {
  samples: TelemetrySample[];
}

export interface TelemetrySnapshot {
  channels: Record<string, RuntimeSignalChannel>;
  waveformLengths: Record<string, number>;
}

export interface WaveformSample {
  timeS: number;
  value: number;
}

export interface WaveformBuffer {
  sampleRateHz: number;
  samples: WaveformSample[];
}

export interface FrequencyBin {
  frequencyHz: number;
  magnitude: number;
}

export interface SpectrumAnalysisRuntime {
  bins: FrequencyBin[];
}

export type TriggerMode = 'auto' | 'risingEdge' | 'fallingEdge';

export interface TriggerConfiguration {
  channelId: string;
  level: number;
  mode: TriggerMode;
}

export interface OscilloscopeCapture {
  waveform?: WaveformBuffer | null;
  spectrum?: SpectrumAnalysisRuntime | null;
}

export interface SerialConnectionRequest {
  portPath: string;
  baudRate: number;
}

export interface SerialTransmitRequest {
  portPath: string;
  line: string;
}

export interface OscilloscopeCaptureRequest {
  trigger: TriggerConfiguration;
  sampleRateHz: number;
}

export interface MQTTConnectionConfig {
  brokerHost: string;
  brokerPort: number;
  topic: string;
  clientId: string;
}

export interface MqttPublishRequest {
  config: MQTTConnectionConfig;
  payload: string;
}

export interface IoTNodeDescriptor {
  id: string;
  topic: string;
  online: boolean;
  lastSeenUnixMs: number;
  metadata: Record<string, string>;
}

export interface MqttToolingStatus {
  mosquittoPub: boolean;
  mosquittoSub: boolean;
}

export type WorkerKind =
  | 'simulation'
  | 'fft'
  | 'telemetry'
  | 'geometry'
  | 'firmware'
  | 'mqtt'
  | 'hardware';

export type RuntimeTaskStatus = 'idle' | 'running' | 'completed' | 'failed';

export interface RuntimeTaskProfile {
  id: string;
  worker: WorkerKind;
  status: RuntimeTaskStatus;
  startedAtUnixMs: number;
  finishedAtUnixMs?: number | null;
  lastMessage?: string | null;
}

export interface RuntimeTaskProfiler {
  tasks: RuntimeTaskProfile[];
}

export interface EmbeddingRecord {
  id: string;
  text: string;
  embedding: number[];
  metadata: Record<string, string>;
}

export interface SemanticSearchResult {
  id: string;
  score: number;
  text: string;
  metadata: Record<string, string>;
}

export interface SemanticSearchRequest {
  query: string;
  limit?: number | null;
}

export type AgentTaskKind =
  | 'drcReview'
  | 'telemetryInvestigation'
  | 'manufacturingAudit'
  | 'routingOptimization'
  | 'digitalTwinAnalysis';

export interface AgentExecutionRequest {
  task: AgentTaskKind;
  goal: string;
  requiresApproval: boolean;
}

export interface AgentPlanStep {
  title: string;
  destructive: boolean;
}

export interface AgentExecutionReport {
  summary: string;
  steps: AgentPlanStep[];
  blockedOnApproval: boolean;
}

export interface AgentRuntimeRequest {
  request: AgentExecutionRequest;
  durationS?: number | null;
  dtS?: number | null;
}

export interface RecoverySnapshot {
  revision: number;
  createdAtUnixMs: number;
  projectPath: string;
  valid: boolean;
}

export interface RecoveryStatus {
  snapshots: RecoverySnapshot[];
  latestValidSnapshot?: RecoverySnapshot | null;
}

export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  entry: string;
  capabilities: string[];
}

export interface PluginRuntimeStatus {
  plugins: PluginManifest[];
  rejected: string[];
}

export interface RuntimePerformanceSnapshot {
  activeTasks: number;
  failedTasks: number;
  estimatedMemoryPressure: number;
  workerUtilization: Record<string, number>;
}

export interface RenderOptimizationRequest {
  entityCount: number;
}

export interface RenderOptimizationReport {
  batchCount: number;
  virtualizedEntities: number;
  streamingChunks: number;
}

export interface RuntimeSecurityReport {
  allowed: boolean;
  reason: string;
}

export interface ReleaseBuildStatus {
  version: string;
  macosDmg: boolean;
  windowsMsi: boolean;
  linuxAppImage: boolean;
  updaterReady: boolean;
}

export interface RuntimeDiagnosticsReport {
  generatedAtUnixMs: number;
  recovery: RecoveryStatus;
  plugins: PluginRuntimeStatus;
  performance: RuntimePerformanceSnapshot;
  release: ReleaseBuildStatus;
}

export interface RuntimeTraceInput {
  id: string;
  net: string;
  layer: string;
  widthMm: number;
  points: RuntimePcbPoint[];
}

export interface RouteProposal {
  net: string;
  layer: string;
  points: RuntimePcbPoint[];
  estimatedCost: number;
}

export interface RouteOptimizationReport {
  pointCountReduction: number;
  optimizedLengthMm: number;
}

export interface InteractiveRouteRequest {
  net: string;
  start: RuntimePcbPoint;
  end: RuntimePcbPoint;
  activeLayer: string;
}

export interface InteractiveRouteResponse {
  proposal: RouteProposal;
  optimization: RouteOptimizationReport;
}

export interface DifferentialPairRouteRequest {
  pairName: string;
  startA: RuntimePcbPoint;
  endA: RuntimePcbPoint;
  startB: RuntimePcbPoint;
  endB: RuntimePcbPoint;
  activeLayer: string;
}

export interface DifferentialPairReport {
  pairName: string;
  routeALengthMm: number;
  routeBLengthMm: number;
  skewMm: number;
  coupled: boolean;
}

export interface CopperRegion {
  id: string;
  net: string;
  layer: string;
  polygon: RuntimePcbPoint[];
}

export interface CopperPourResult {
  regions: CopperRegion[];
  isolatedIslands: string[];
}

export interface CopperPourRequest {
  net: string;
  layer: string;
}

export interface ConstraintViolation {
  code: string;
  severity: string;
  message: string;
}

export interface ConstraintExecutionReport {
  violations: ConstraintViolation[];
  affectedNets: string[];
}

export interface SignalNetReport {
  net: string;
  lengthMm: number;
  estimatedDelayPs: number;
  reflectionRisk: number;
  crosstalkRisk: number;
}

export interface SignalIntegrityReport {
  nets: SignalNetReport[];
  maxSkewMm?: number | null;
}

export interface SimulationInsightReport {
  unstableNets: string[];
  timingWarnings: string[];
  powerWarnings: string[];
}

export interface DigitalTwinReport {
  divergenceScore: number;
  mismatchedChannels: string[];
  predictedFailures: string[];
}

export interface EngineeringKnowledgeNode {
  id: string;
  kind: string;
  label: string;
}

export interface EngineeringKnowledgeEdge {
  from: string;
  to: string;
  relation: string;
}

export interface EngineeringKnowledgeGraph {
  nodes: EngineeringKnowledgeNode[];
  edges: EngineeringKnowledgeEdge[];
}

export interface DesignBlockDefinition {
  id: string;
  title: string;
  sheetPath: string;
  componentIds: string[];
  parameters: Record<string, string>;
}

export interface HierarchicalProjectGraph {
  sheets: string[];
  blockDependencies: Record<string, string[]>;
}

export interface BOMLineItem {
  symbolId: string;
  symbolName: string;
  references: string[];
  quantity: number;
  footprintId?: string | null;
  packageName?: string | null;
  manufacturerPartNumber?: string | null;
  supplier?: string | null;
  supplierSku?: string | null;
}

export interface BOMReport {
  items: BOMLineItem[];
  missingFootprints: string[];
  unlinkedSymbols: string[];
}

export interface GerberLayerFile {
  layerId: string;
  fileName: string;
  content: string;
}

export interface DrillFileExport {
  fileName: string;
  content: string;
  hitCount: number;
}

export interface PickPlaceEntry {
  reference: string;
  packageName: string;
  xMm: number;
  yMm: number;
  rotationDeg: number;
  side: string;
}

export interface PickPlaceFile {
  fileName: string;
  entries: PickPlaceEntry[];
}

export interface ManufacturingArchive {
  gerbers: GerberLayerFile[];
  drill: DrillFileExport;
  pickPlace: PickPlaceFile;
  bom: BOMReport;
  manifest: Record<string, string>;
}

export interface NetlistDocument {
  nets: Record<string, string[]>;
}

export interface RuntimeProjectInput {
  name: string;
  metadata: Record<string, string>;
  schematicComponents: RuntimeProjectSchematicComponentInput[];
  pcbTraces: RuntimeTraceInput[];
  pcbWidthMm: number;
  pcbHeightMm: number;
  minTraceWidthMm: number;
  minClearanceMm: number;
  minEdgeClearanceMm: number;
}

export interface RuntimeWireInput {
  id: string;
  net?: string | null;
  points: RuntimePcbPoint[];
  sheetPath: string;
}

export interface RuntimeViaInput {
  id: string;
  net: string;
  x: number;
  y: number;
  drillMm: number;
  diameterMm: number;
  layers: string[];
}

export interface RuleViolation {
  code: string;
  severity: 'info' | 'warning' | 'error';
  message: string;
}

export interface ERCReport {
  componentCount: number;
  netCount: number;
  violations: RuleViolation[];
}

export interface DRCViolation {
  code: string;
  severity: string;
  message: string;
}

export interface DRCReport {
  violationCount: number;
  unroutedNets: string[];
  minimumClearanceMm?: number | null;
  totalTraceLengthMm: number;
  violations: DRCViolation[];
}

export interface RuntimeSnapshot {
  revision: number;
  graphRevision: number;
  dirtyNodeCount: number;
  schematicNetCount: number;
  ercViolationCount: number;
  drcViolationCount: number;
}

export type RuntimeEntityDomain = 'schematic' | 'pcb';

export interface RuntimeSelectionMap {
  schematic: string[];
  pcb: string[];
}

export type EngineeringMutation =
  | { kind: 'schematicPlaceSymbol'; component: RuntimeProjectSchematicComponentInput }
  | { kind: 'schematicCreateWire'; wire: RuntimeWireInput }
  | { kind: 'schematicUpdatePinNet'; componentId: string; pinId: string; net?: string | null }
  | { kind: 'schematicDeleteEntity'; entityId: string }
  | { kind: 'schematicRenameNet'; fromNet: string; toNet: string }
  | { kind: 'schematicRotateSymbol'; componentId: string; rotationDeg: number }
  | { kind: 'schematicTransformSymbol'; componentId: string; x: number; y: number; rotationDeg: number }
  | { kind: 'pcbCreateTrace'; trace: RuntimeTraceInput }
  | { kind: 'pcbPlaceVia'; via: RuntimeViaInput }
  | { kind: 'pcbUpdateTrace'; traceId: string; widthMm?: number; points?: RuntimePcbPoint[] }
  | { kind: 'pcbDeleteEntity'; entityId: string }
  | { kind: 'selectionSet'; domain: RuntimeEntityDomain; selectedIds: string[] };

export interface RuntimeEditTransaction {
  transactionId: string;
  label: string;
  mutations: EngineeringMutation[];
}

export type RuntimePatch =
  | { kind: 'schematicComponentUpserted'; component: RuntimeProjectSchematicComponentInput & { attributes?: Record<string, string> } }
  | { kind: 'schematicWireUpserted'; wire: RuntimeWireInput }
  | { kind: 'schematicPinNetUpdated'; componentId: string; pinId: string; net?: string | null }
  | { kind: 'pcbTraceUpserted'; trace: RuntimeTraceInput }
  | { kind: 'pcbViaUpserted'; via: RuntimeViaInput }
  | { kind: 'entityDeleted'; domain: RuntimeEntityDomain; entityId: string }
  | { kind: 'selectionUpdated'; domain: RuntimeEntityDomain; selectedIds: string[] }
  | { kind: 'viewportInvalidated'; domain: RuntimeEntityDomain; entityIds: string[] };

export interface RuntimePatchProtocol {
  transactionId: string;
  revision: number;
  patches: RuntimePatch[];
  dirtyEntities: string[];
  snapshot: RuntimeSnapshot;
}

export interface RuntimeGraphUpdatedEvent {
  revision: number;
  recomputedNodes: string[];
}

export interface RuntimeSchematicResolvedEvent {
  netCount: number;
  violationCount: number;
}

export interface RuntimePcbValidatedEvent {
  violationCount: number;
  unroutedNetCount: number;
}

export interface RuntimeSnapshotPersistedEvent {
  revision: number;
}

export type RuntimeEventPayload =
  | { graphUpdated: RuntimeGraphUpdatedEvent }
  | { schematicResolved: RuntimeSchematicResolvedEvent }
  | { pcbValidated: RuntimePcbValidatedEvent }
  | { snapshotPersisted: RuntimeSnapshotPersistedEvent };

export interface RuntimeEventRecord<T = unknown> {
  sequence: number;
  event: T;
}

export interface RuntimeSnapshotEvent {
  source: string;
  snapshot: RuntimeSnapshot;
}

export interface RuntimeReportEvent<T> {
  source: string;
  snapshot: RuntimeSnapshot;
  report: T;
}

export interface RuntimePersistedEvent {
  path: string;
  snapshot: RuntimeSnapshot;
}

export interface RuntimePatchEvent {
  source: string;
  patch: RuntimePatchProtocol;
}

export interface HardwareRegistryEvent {
  source: string;
  registry: HardwareRegistrySnapshot;
}

export interface TelemetryFrameEvent {
  source: string;
  frame: TelemetryFrame;
  snapshot: TelemetrySnapshot;
}

export interface FirmwareExecutionEvent {
  source: string;
  report: FirmwareExecutionReport;
}

export interface TaskProfilerEvent {
  source: string;
  tasks: RuntimeTaskProfiler;
}

export interface SchematicPinMutation {
  componentId: string;
  pinId: string;
  net?: string | null;
}

export interface TraceMutation {
  traceId: string;
  widthMm?: number;
  points?: RuntimePcbPoint[];
}
