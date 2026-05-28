pub mod agents;
pub mod ai;
pub mod components;
pub mod constraints;
pub mod embeddings;
pub mod events;
pub mod execution;
pub mod firmware;
pub mod geometry;
pub mod graph;
pub mod hardware;
pub mod iot;
pub mod intelligence;
pub mod manufacturing;
pub mod mutations;
pub mod pcb;
pub mod persistence;
pub mod production;
pub mod runtime;
pub mod schematic;
pub mod signal;
pub mod signal_integrity;
pub mod simulation;
pub mod telemetry;

pub use components::{
    BOMGenerationEngine, BOMLineItem, BOMReport, ComponentRegistry, ComponentRegistryEntry,
    FootprintLink, FootprintLinker, SupplierMetadataSystem, SupplierPart,
};
pub use constraints::{
    BoardConstraintSet, ConstraintExecutionReport, ConstraintExecutionRuntime,
    ConstraintPropagationEngine, ConstraintViolation, DifferentialPairConstraint,
    ImpedanceConstraintFoundation, LengthMatchingEngine, NetConstraint, RuleDependencyGraph,
};
pub use events::{
    AsyncComputationPipeline, EventScheduler, GraphEventBus, IncrementalUpdateQueue,
    RuntimeEvent, RuntimeEventBus, RuntimeEventRecord, RuntimeStateManager,
};
pub use execution::{
    AsyncPipelineCoordinator, BackgroundRuntimePool, RuntimeExecutionManager,
    RuntimeLifecycleCoordinator, RuntimeTaskProfile, RuntimeTaskProfiler, RuntimeTaskStatus,
    WorkerExecutionGraph, WorkerKind, WorkerTaskScheduler,
};
pub use firmware::{
    BuildArtifactRegistry, FirmwareBuildRequest, FirmwareBuildRuntime, FirmwareExecutionReport,
    FirmwareFlashRequest, FirmwareToolchain, FlashExecutionPipeline, ToolchainDescriptor,
    ToolchainManager,
};
pub use graph::{
    DependencyGraph, DependencyKind, DirtyPropagationEngine, GraphCacheEntry, GraphEdge,
    GraphNode, GraphNodeKind, GraphUpdate, IncrementalRecomputeScheduler, IncrementalSolver,
    IncrementalSolverResult, RuntimeComputationPipeline, RuntimeGraphStore,
};
pub use geometry::{
    CopperPolygon, GeometryBounds, GeometryKernel, KeepoutGeometry,
    SpatialAccelerationStructure,
};
pub use hardware::{
    DeviceConnectionRegistry, DeviceDescriptor, DeviceTransport, HardwareRegistrySnapshot,
    PacketDecoderPipeline, SerialPacket, SerialRuntimeManager,
};
pub use iot::{
    DistributedTelemetryPipeline, IoTNodeDescriptor, IoTNodeRegistry, MQTTConnectionConfig,
    MQTTExecutionRuntime, MqttToolingStatus,
};
pub use intelligence::{
    DigitalTwinAI, DigitalTwinReport, EngineeringKnowledgeEdge, EngineeringKnowledgeGraph,
    EngineeringKnowledgeGraphBuilder, EngineeringKnowledgeNode, SignalPatternDetector,
    SimulationInsightReport, SimulationInsightRuntime, TelemetryAnomaly, TelemetryAnomalyEngine,
    TelemetryIntelligenceReport,
};
pub use manufacturing::{
    DrillFileExport, DrillFileExporter, EDIFFoundation, GerberGenerationPipeline,
    GerberLayerFile, IPC2581Foundation, KiCadImportFoundation, ManufacturingArchive,
    ManufacturingArchiveBuilder, NetlistDocument, NetlistImportPipeline, PickPlaceEntry,
    PickPlaceExporter, PickPlaceFile,
};
pub use mutations::{
    EngineeringMutation, HistoryRecord, RuntimeEditTransaction, RuntimeEntityDomain,
    RuntimeHistoryEngine, RuntimePatch, RuntimePatchProtocol, RuntimeSelectionMap, RuntimeViaInput,
    RuntimeWireInput,
};
pub use pcb::{
    AutorouteFoundation, ClearanceEngine, CopperConstraintSystem, CopperGeometryStore,
    CopperIslandResolver, CopperPourEngine, CopperPourResult, CopperRegion,
    DRCComputationEngine, DRCReport, DRCViolation, DifferentialPairReport,
    DifferentialPairRouter, InteractiveRouter, KeepoutRegion, LayerInfo,
    LayerConstraintValidator, LayerKind, LayerStackManager, ObstacleAvoidanceSystem, PCBProject,
    PCBTopologyGraph, PathConstraintSolver, PcbPoint, PolygonBooleanKernel, PushShoveEngine,
    RouteOptimizationPipeline, RouteOptimizationReport, RouteProposal, RoutingEdge, RoutingGraph,
    RoutingNode, ThermalReliefGenerator, TraceSegment, TraceTopologyEngine, Via,
    ViaConnectivitySolver,
};
pub use persistence::{
    EngineeringFileFormat, EngineeringProjectDocument, IncrementalPersistenceLayer,
    IncrementalSaveSystem, ProjectSerializer, RuntimeProjectSerializer, RuntimeSnapshot,
    RuntimeStateSnapshot, SnapshotCompressor, VersionedEngineeringArchive,
};
pub use production::{
    AtomicProjectWrites, CrashRecoveryRuntime, ExtensionSandbox, IncrementalAutosavePipeline,
    NexusPluginRuntime, PluginCapabilityRegistry, PluginManifest, PluginRuntimeStatus,
    RecoverySnapshot, RecoveryStatus, ReleaseBuildCoordinator, ReleaseBuildStatus,
    RenderBatchOptimizer, RenderOptimizationReport, RuntimeDiagnosticsCenter,
    RuntimeDiagnosticsReport, RuntimePerformanceSnapshot, RuntimePluginLoader, RuntimeProfiler,
    RuntimeSecurityManager, RuntimeSecurityReport, SessionRestoreEngine,
    SnapshotIntegrityValidator, TransactionSafePersistence, WorkerLifecycleManager,
    default_nexus_state_root,
};
pub use runtime::{
    EngineeringRuntime, RuntimePinInput, RuntimeProjectInput, RuntimeSchematicComponentInput,
    RuntimeTraceInput,
};
pub use schematic::{
    DesignBlockDefinition, DesignBlockRegistry, ElectricalNode, ElectricalRuleEngine, ERCReport,
    GraphPropagationEngine, HierarchicalProjectGraph, HierarchicalSheet,
    HierarchicalSheetResolver, NetGraph, NetResolution, NetResolver, PinBinding,
    PinConnectivityEngine, ReusableSheetSystem, RuleSeverity, RuleViolation,
    SchematicComponentInstance, SchematicGraph, SchematicPinRef, SchematicWire,
    SymbolDefinition, SymbolRegistry, SymbolVariant, SymbolVariantEngine,
};
pub use signal::{
    FFTComputationPipeline, FrequencyBin, SignalProcessingEngine, SpectrumAnalysisRuntime,
    WaveformBuffer, WaveformSample,
};
pub use signal_integrity::{
    CrosstalkAnalysisFoundation, ReflectionAnalysisFoundation, SignalIntegrityReport,
    SignalIntegrityRuntime, SignalNetReport, TimingConstraintRuntime,
};
pub use simulation::{
    RuntimeWaveformEngine, SimulationNode, SimulationNodeGraph, SimulationReport,
    SimulationTickResult, TimeStepEngine, VoltagePropagationSystem,
};
pub use telemetry::{
    OscilloscopeCapture, OscilloscopeRuntime, PacketNormalizationPipeline,
    RuntimeSignalChannel, StreamingSampleBuffer, TelemetryFrame, TelemetryIngestEngine,
    TelemetrySample, TelemetrySnapshot, TriggerConfiguration, TriggerEngine, TriggerMode,
};
pub use agents::{
    AgentExecutionReport, AgentExecutionRequest, AgentPlanStep, AgentTaskKind,
    AutonomousAnalysisPipeline, MultiStepEngineeringExecutor, RuntimeWorkflowPlanner,
};
pub use ai::{
    AIRoutingAdvisor, CopilotResponse, EngineeringContextSnapshot, EngineeringCopilotRuntime,
    EngineeringPromptCompiler, EngineeringPromptRequest, GPUCapabilityDetector,
    GPUCapabilitySnapshot, LocalInferenceManager, LocalInferenceStatus, LocalModelDescriptor,
    LocalModelProvider, ModelLifecycleRuntime, OllamaRuntimeBridge, ProjectSemanticExtractor,
    RouteAdvice, RuntimeContextAssembler,
};
pub use embeddings::{
    ContextRetrievalPipeline, EmbeddingRecord, EngineeringVectorStore, LocalEmbeddingRuntime,
    SemanticSearchResult,
};
