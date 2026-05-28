use crate::agents::{AgentExecutionReport, AgentExecutionRequest, MultiStepEngineeringExecutor};
use crate::ai::{
    AIRoutingAdvisor, CopilotResponse, EngineeringCopilotRuntime, EngineeringPromptRequest,
    LocalInferenceStatus, ModelLifecycleRuntime, RouteAdvice,
};
use crate::components::{BOMGenerationEngine, BOMReport};
use crate::constraints::{ConstraintExecutionReport, ConstraintExecutionRuntime};
use crate::embeddings::{ContextRetrievalPipeline, SemanticSearchResult};
use crate::manufacturing::{
    EDIFFoundation, IPC2581Foundation, ManufacturingArchive, ManufacturingArchiveBuilder,
    NetlistDocument, NetlistImportPipeline,
};
use crate::events::{
    AsyncComputationPipeline, RuntimeEvent, RuntimeEventBus, RuntimeEventRecord, RuntimeStateManager,
};
use crate::graph::{
    DependencyGraph, GraphNode, GraphNodeKind, GraphUpdate, IncrementalSolver, RuntimeGraphStore,
};
use crate::mutations::{
    EngineeringMutation, HistoryRecord, RuntimeEditTransaction, RuntimeEntityDomain,
    RuntimeHistoryEngine, RuntimePatch, RuntimePatchProtocol, RuntimeSelectionMap, RuntimeViaInput,
    RuntimeWireInput,
};
use crate::pcb::{
    AutorouteFoundation, CopperPourEngine, CopperPourResult, DRCComputationEngine, DRCReport,
    DifferentialPairReport, DifferentialPairRouter, InteractiveRouter, LayerInfo, LayerKind,
    LayerStackManager, PCBProject, PcbPoint, RouteOptimizationReport, RouteProposal,
    TraceSegment,
};
use crate::persistence::{
    EngineeringFileFormat, EngineeringProjectDocument, IncrementalPersistenceLayer, RuntimeSnapshot,
};
use crate::schematic::{
    DesignBlockDefinition, DesignBlockRegistry, ERCReport, ElectricalRuleEngine,
    HierarchicalSheet, NetResolver, PinBinding, ReusableSheetSystem,
    SchematicComponentInstance, SchematicGraph, SymbolDefinition, SymbolRegistry,
};
use crate::signal::{SpectrumAnalysisRuntime, WaveformBuffer};
use crate::intelligence::{
    DigitalTwinAI, DigitalTwinReport, EngineeringKnowledgeGraph,
    EngineeringKnowledgeGraphBuilder, SimulationInsightReport, SimulationInsightRuntime,
    TelemetryAnomalyEngine, TelemetryIntelligenceReport,
};
use crate::signal_integrity::{SignalIntegrityReport, SignalIntegrityRuntime};
use crate::simulation::{SimulationNode, SimulationNodeGraph, SimulationReport, TimeStepEngine};
use crate::telemetry::TelemetrySnapshot;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::sync::Arc;
use thiserror::Error;
use tokio::sync::RwLock;

#[derive(Debug, Error)]
pub enum RuntimeError {
    #[error("schematic component not found: {0}")]
    MissingSchematicComponent(String),
    #[error("schematic pin not found: {0}.{1}")]
    MissingSchematicPin(String, String),
    #[error("pcb trace not found: {0}")]
    MissingPcbTrace(String),
    #[error("pcb via not found: {0}")]
    MissingPcbVia(String),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeProjectInput {
    pub name: String,
    pub metadata: BTreeMap<String, String>,
    pub schematic_components: Vec<RuntimeSchematicComponentInput>,
    pub pcb_traces: Vec<RuntimeTraceInput>,
    pub pcb_width_mm: f64,
    pub pcb_height_mm: f64,
    pub min_trace_width_mm: f64,
    pub min_clearance_mm: f64,
    pub min_edge_clearance_mm: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeSchematicComponentInput {
    pub id: String,
    pub symbol_id: String,
    pub symbol_name: String,
    pub sheet_path: String,
    pub pins: Vec<RuntimePinInput>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimePinInput {
    pub id: String,
    pub name: String,
    pub pin_type: String,
    pub net: Option<String>,
    #[serde(default)]
    pub voltage_domain: Option<String>,
    #[serde(default)]
    pub bus: Option<String>,
    #[serde(default)]
    pub bus_index: Option<u32>,
    #[serde(default)]
    pub differential_pair: Option<String>,
    #[serde(default)]
    pub aliases: Vec<String>,
    #[serde(default)]
    pub local_label: Option<String>,
    #[serde(default)]
    pub global_label: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeTraceInput {
    pub id: String,
    pub net: String,
    pub layer: String,
    pub width_mm: f64,
    pub points: Vec<PcbPoint>,
}

#[derive(Debug, Clone)]
pub struct EngineeringRuntime {
    project: Arc<RwLock<EngineeringProjectDocument>>,
    graph_store: RuntimeGraphStore,
    graph_solver: IncrementalSolver,
    event_bus: RuntimeEventBus,
    event_log: Arc<RwLock<Vec<RuntimeEventRecord>>>,
    event_state: RuntimeStateManager,
    pipeline: AsyncComputationPipeline,
    persistence: IncrementalPersistenceLayer,
    history: Arc<RwLock<RuntimeHistoryEngine>>,
    selection: Arc<RwLock<RuntimeSelectionMap>>,
}

impl Default for EngineeringRuntime {
    fn default() -> Self {
        Self::new()
    }
}

impl EngineeringRuntime {
    pub fn new() -> Self {
        Self {
            project: Arc::new(RwLock::new(Self::bootstrap_project())),
            graph_store: RuntimeGraphStore::new(),
            graph_solver: IncrementalSolver::default(),
            event_bus: RuntimeEventBus::default(),
            event_log: Arc::new(RwLock::new(Vec::new())),
            event_state: RuntimeStateManager::default(),
            pipeline: AsyncComputationPipeline::default(),
            persistence: IncrementalPersistenceLayer::default(),
            history: Arc::new(RwLock::new(RuntimeHistoryEngine::default())),
            selection: Arc::new(RwLock::new(RuntimeSelectionMap::default())),
        }
    }

    pub async fn load_project(&self, input: RuntimeProjectInput) -> RuntimeSnapshot {
        self.load_document(Self::document_from_input(input)).await
    }

    pub async fn import_project_document(&self, document: EngineeringProjectDocument) -> RuntimeSnapshot {
        self.load_document(document).await
    }

    pub async fn snapshot(&self) -> RuntimeSnapshot {
        let project = self.project.read().await;
        let net_resolver = NetResolver;
        let erc_engine = ElectricalRuleEngine;
        let drc_engine = DRCComputationEngine::default();
        let resolved = net_resolver.resolve(&project.schematic);
        let net_count = resolved.nets.len();
        let erc = erc_engine.run(&project.schematic, &resolved);
        let drc = drc_engine.run(&project.pcb, &Self::required_nets(&project.schematic));
        RuntimeSnapshot {
            revision: project.graph.revision,
            graph_revision: project.graph.revision,
            dirty_node_count: project.graph.dirty_nodes().len(),
            schematic_net_count: net_count,
            erc_violation_count: erc.violations.len(),
            drc_violation_count: drc.violations.len(),
        }
    }

    pub async fn export_project(&self) -> EngineeringProjectDocument {
        self.project.read().await.clone()
    }

    pub async fn run_erc(&self) -> ERCReport {
        let project = self.project.read().await;
        let net_resolver = NetResolver;
        let erc_engine = ElectricalRuleEngine;
        let resolved = net_resolver.resolve(&project.schematic);
        let report = erc_engine.run(&project.schematic, &resolved);
        self.record_event(RuntimeEvent::SchematicResolved {
            net_count: report.net_count,
            violation_count: report.violations.len(),
        })
        .await;
        report
    }

    pub async fn run_drc(&self) -> DRCReport {
        let project = self.project.read().await;
        let drc_engine = DRCComputationEngine::default();
        let report = drc_engine.run(&project.pcb, &Self::required_nets(&project.schematic));
        self.record_event(RuntimeEvent::PcbValidated {
            violation_count: report.violations.len(),
            unrouted_net_count: report.unrouted_nets.len(),
        })
        .await;
        report
    }

    pub async fn generate_bom(&self) -> BOMReport {
        let project = self.project.read().await;
        BOMGenerationEngine::default().generate(&project.schematic, &project.pcb, None)
    }

    pub async fn generate_manufacturing_archive(&self) -> ManufacturingArchive {
        let project = self.project.read().await;
        ManufacturingArchiveBuilder::default().build(&project.schematic, &project.pcb, None)
    }

    pub async fn export_netlist(&self) -> NetlistDocument {
        let project = self.project.read().await;
        NetlistImportPipeline::default().export_netlist(&project.schematic)
    }

    pub async fn export_edif_netlist(&self) -> String {
        let netlist = self.export_netlist().await;
        EDIFFoundation.export_netlist(&netlist)
    }

    pub async fn export_ipc2581_summary(&self) -> String {
        let archive = self.generate_manufacturing_archive().await;
        IPC2581Foundation.export_summary(&archive)
    }

    pub async fn analyze_constraints(&self) -> ConstraintExecutionReport {
        let project = self.project.read().await;
        let resolved = NetResolver.resolve(&project.schematic);
        ConstraintExecutionRuntime::default().analyze(&project.pcb, &resolved, &project.pcb.constraints)
    }

    pub async fn analyze_signal_integrity(&self) -> SignalIntegrityReport {
        let project = self.project.read().await;
        SignalIntegrityRuntime::default().analyze(&project.pcb, &project.pcb.constraints)
    }

    pub async fn refill_copper(&self, net: &str, layer: &str) -> CopperPourResult {
        let project = self.project.read().await;
        CopperPourEngine::default().refill(&project.pcb, net, layer)
    }

    pub async fn route_interactive(
        &self,
        net: &str,
        start: PcbPoint,
        end: PcbPoint,
        active_layer: &str,
    ) -> Option<(RouteProposal, RouteOptimizationReport)> {
        let project = self.project.read().await;
        InteractiveRouter::default().route(&project.pcb, net, start, end, active_layer)
    }

    pub async fn route_differential_pair(
        &self,
        pair_name: &str,
        start_a: PcbPoint,
        end_a: PcbPoint,
        start_b: PcbPoint,
        end_b: PcbPoint,
        active_layer: &str,
    ) -> Option<DifferentialPairReport> {
        let project = self.project.read().await;
        let pair = project
            .pcb
            .constraints
            .differential_pairs
            .iter()
            .find(|pair| pair.pair_name == pair_name)?
            .clone();
        DifferentialPairRouter::default().route_pair(
            &project.pcb,
            &pair,
            start_a,
            end_a,
            start_b,
            end_b,
            active_layer,
        )
    }

    pub async fn hierarchical_project_graph(&self) -> crate::schematic::HierarchicalProjectGraph {
        let project = self.project.read().await;
        ReusableSheetSystem::default().project_graph(&project.schematic)
    }

    pub async fn local_ai_status(&self) -> LocalInferenceStatus {
        ModelLifecycleRuntime::default().status().await
    }

    pub async fn telemetry_intelligence(
        &self,
        telemetry: &TelemetrySnapshot,
    ) -> TelemetryIntelligenceReport {
        TelemetryAnomalyEngine::default().analyze(telemetry)
    }

    pub async fn knowledge_graph(
        &self,
        telemetry: &TelemetrySnapshot,
    ) -> EngineeringKnowledgeGraph {
        let constraints = self.analyze_constraints().await;
        let manufacturing = self.generate_manufacturing_archive().await;
        EngineeringKnowledgeGraphBuilder::default().build(telemetry, &constraints, &manufacturing)
    }

    pub async fn simulation_intelligence(
        &self,
        duration_s: f64,
        dt_s: f64,
    ) -> SimulationInsightReport {
        let simulation = self.simulate_network(duration_s, dt_s).await;
        let constraints = self.analyze_constraints().await;
        let signal = self.analyze_signal_integrity().await;
        SimulationInsightRuntime::default().analyze(&simulation, &constraints, &signal)
    }

    pub async fn digital_twin_intelligence(
        &self,
        telemetry: &TelemetrySnapshot,
        duration_s: f64,
        dt_s: f64,
    ) -> DigitalTwinReport {
        let simulation = self.simulate_network(duration_s, dt_s).await;
        let manufacturing = self.generate_manufacturing_archive().await;
        DigitalTwinAI::default().compare(telemetry, &simulation, &manufacturing)
    }

    pub async fn ai_route_advice(&self) -> RouteAdvice {
        let project = self.project.read().await;
        let drc = DRCComputationEngine::default().run(&project.pcb, &Self::required_nets(&project.schematic));
        let resolved = NetResolver::default().resolve(&project.schematic);
        let constraints = ConstraintExecutionRuntime::default().analyze(&project.pcb, &resolved, &project.pcb.constraints);
        AIRoutingAdvisor::default().advise(&drc, &constraints, &project.pcb)
    }

    pub async fn copilot_respond(
        &self,
        request: EngineeringPromptRequest,
        telemetry: &TelemetrySnapshot,
    ) -> CopilotResponse {
        let project = self.project.read().await;
        let project_name = project
            .schematic
            .sheets
            .get("/")
            .map(|sheet| sheet.title.clone())
            .unwrap_or_else(|| "NEXUS Project".to_string());
        let resolved = NetResolver::default().resolve(&project.schematic);
        let erc = ElectricalRuleEngine::default().run(&project.schematic, &resolved);
        let drc = DRCComputationEngine::default().run(&project.pcb, &Self::required_nets(&project.schematic));
        let manufacturing = ManufacturingArchiveBuilder::default().build(&project.schematic, &project.pcb, None);
        let signal = SignalIntegrityRuntime::default().analyze(&project.pcb, &project.pcb.constraints);
        EngineeringCopilotRuntime::default()
            .respond(
                request,
                &project_name,
                &project.schematic,
                &project.pcb,
                &erc,
                &drc,
                telemetry,
                &manufacturing,
                &signal,
            )
            .await
    }

    pub async fn semantic_index_project(&self, pipeline: &ContextRetrievalPipeline) {
        let project = self.project.read().await;
        for component in project.schematic.components.values() {
            let text = format!(
                "{} {} {}",
                component.id,
                component.symbol_id,
                component
                    .pins
                    .iter()
                    .filter_map(|pin| pin.net.clone())
                    .collect::<Vec<_>>()
                    .join(" ")
            );
            pipeline
                .index_text(
                    format!("component:{}", component.id),
                    text,
                    BTreeMap::from([("kind".to_string(), "component".to_string())]),
                )
                .await;
        }
        for trace in project.pcb.geometry.traces.values() {
            pipeline
                .index_text(
                    format!("trace:{}", trace.id),
                    format!("{} {} {}", trace.id, trace.net, trace.layer),
                    BTreeMap::from([("kind".to_string(), "trace".to_string())]),
                )
                .await;
        }
    }

    pub async fn semantic_search(
        &self,
        pipeline: &ContextRetrievalPipeline,
        query: &str,
        limit: usize,
    ) -> Vec<SemanticSearchResult> {
        pipeline.search(query, limit).await
    }

    pub async fn execute_agent(
        &self,
        request: AgentExecutionRequest,
        telemetry: &TelemetrySnapshot,
        duration_s: f64,
        dt_s: f64,
    ) -> AgentExecutionReport {
        let telemetry_report = self.telemetry_intelligence(telemetry).await;
        let constraints = self.analyze_constraints().await;
        let routing = self.ai_route_advice().await;
        let twin = self.digital_twin_intelligence(telemetry, duration_s, dt_s).await;
        MultiStepEngineeringExecutor::default().execute(
            request,
            &telemetry_report,
            &constraints,
            &routing,
            &twin,
        )
    }

    pub async fn propose_route(
        &self,
        net: &str,
        start: PcbPoint,
        end: PcbPoint,
        active_layer: &str,
    ) -> Option<RouteProposal> {
        let project = self.project.read().await;
        let autorouter = AutorouteFoundation::default();
        autorouter.propose_route(&project.pcb, net, start, end, active_layer)
    }

    pub async fn simulate_network(&self, duration_s: f64, dt_s: f64) -> SimulationReport {
        let project = self.project.read().await;
        let mut graph = SimulationNodeGraph::default();
        let resolver = NetResolver;
        let resolved = resolver.resolve(&project.schematic);

        for (net, pins) in resolved.nets {
            let voltage_domain = pins
                .iter()
                .find_map(|pin| pin.voltage_domain.clone())
                .unwrap_or_else(|| "logic".to_string());
            let nominal_voltage = infer_voltage_domain(&voltage_domain);
            graph.nodes.insert(
                net.clone(),
                SimulationNode {
                    id: net.clone(),
                    voltage: nominal_voltage,
                    capacitance_pf: pins.len() as f64 * 4.0,
                    drive_strength: pins
                        .iter()
                        .filter(|pin| pin.pin_type.eq_ignore_ascii_case("output"))
                        .count()
                        .max(1) as f64,
                },
            );
        }

        for trace in project.pcb.geometry.traces.values() {
            if trace.points.len() < 2 {
                continue;
            }
            let endpoints = [trace.points.first().copied(), trace.points.last().copied()];
            let endpoint_labels = endpoints
                .into_iter()
                .flatten()
                .map(|point| format!("{}:{:.3}:{:.3}", trace.net, point.x, point.y))
                .collect::<Vec<_>>();
            graph.edges.insert(trace.net.clone(), endpoint_labels);
        }

        TimeStepEngine::default().run(&graph, duration_s, dt_s)
    }

    pub fn analyze_waveform(
        &self,
        waveform: &WaveformBuffer,
        max_bins: usize,
    ) -> SpectrumAnalysisRuntime {
        crate::signal::SignalProcessingEngine::default().analyze(waveform, max_bins)
    }

    pub async fn update_schematic_pin_net(
        &self,
        component_id: &str,
        pin_id: &str,
        net: Option<String>,
    ) -> Result<RuntimeSnapshot, RuntimeError> {
        {
            let mut project = self.project.write().await;
            let component = project
                .schematic
                .components
                .get_mut(component_id)
                .ok_or_else(|| RuntimeError::MissingSchematicComponent(component_id.to_string()))?;
            let pin = component
                .pins
                .iter_mut()
                .find(|pin| pin.pin_id == pin_id)
                .ok_or_else(|| RuntimeError::MissingSchematicPin(component_id.to_string(), pin_id.to_string()))?;
            pin.net = net;
        }
        self.mark_graph_dirty(component_id, GraphNodeKind::SchematicComponent).await;
        Ok(self.snapshot().await)
    }

    pub async fn update_pcb_trace(
        &self,
        trace_id: &str,
        width_mm: Option<f64>,
        points: Option<Vec<PcbPoint>>,
    ) -> Result<RuntimeSnapshot, RuntimeError> {
        {
            let mut project = self.project.write().await;
            let trace = project
                .pcb
                .geometry
                .traces
                .get_mut(trace_id)
                .ok_or_else(|| RuntimeError::MissingPcbTrace(trace_id.to_string()))?;
            if let Some(width_mm) = width_mm {
                trace.width_mm = width_mm;
            }
            if let Some(points) = points {
                trace.points = points;
            }
        }
        self.mark_graph_dirty(trace_id, GraphNodeKind::PcbTrace).await;
        Ok(self.snapshot().await)
    }

    pub async fn list_events(&self, limit: usize) -> Vec<RuntimeEventRecord> {
        let log = self.event_log.read().await;
        let start = log.len().saturating_sub(limit);
        log[start..].to_vec()
    }

    pub async fn mark_persisted(&self, revision: u64) {
        self.persistence.mark_persisted(revision).await;
        self.record_event(RuntimeEvent::SnapshotPersisted { revision }).await;
    }

    pub async fn selection(&self) -> RuntimeSelectionMap {
        self.selection.read().await.clone()
    }

    pub async fn set_selection(
        &self,
        domain: RuntimeEntityDomain,
        selected_ids: Vec<String>,
    ) -> Result<RuntimePatchProtocol, RuntimeError> {
        let transaction = RuntimeEditTransaction {
            transaction_id: format!("selection-{}", self.event_state.next_sequence().await),
            label: "Selection Sync".to_string(),
            mutations: vec![EngineeringMutation::SelectionSet {
                domain,
                selected_ids,
            }],
        };
        self.apply_transaction(transaction).await
    }

    pub async fn apply_transaction(
        &self,
        transaction: RuntimeEditTransaction,
    ) -> Result<RuntimePatchProtocol, RuntimeError> {
        let previous_project = self.project.read().await.clone();
        let previous_selection = self.selection.read().await.clone();
        let inverse = self.build_inverse_transaction(&previous_project, &previous_selection, &transaction)?;
        let (next_project, next_selection, patches, dirty_entities) =
            self.evaluate_transaction(previous_project, previous_selection, &transaction)?;

        *self.project.write().await = next_project.clone();
        *self.selection.write().await = next_selection;
        *self.graph_store.graph().write().await = next_project.graph.clone();
        self.history
            .write()
            .await
            .push(HistoryRecord {
                forward: transaction.clone(),
                inverse,
            });

        self.pipeline.stage_dirty_nodes(dirty_entities.clone()).await;
        let snapshot = self.snapshot().await;
        self.record_event(RuntimeEvent::GraphUpdated {
            revision: snapshot.graph_revision,
            recomputed_nodes: dirty_entities.clone(),
        })
        .await;

        Ok(RuntimePatchProtocol {
            transaction_id: transaction.transaction_id,
            revision: snapshot.revision,
            patches,
            dirty_entities,
            snapshot,
        })
    }

    pub async fn undo_transaction(&self) -> Result<Option<RuntimePatchProtocol>, RuntimeError> {
        let record = self.history.write().await.pop_undo();
        match record {
            Some(record) => self
                .apply_history_transaction(record.inverse, false)
                .await
                .map(Some),
            None => Ok(None),
        }
    }

    pub async fn redo_transaction(&self) -> Result<Option<RuntimePatchProtocol>, RuntimeError> {
        let record = self.history.write().await.pop_redo();
        match record {
            Some(record) => self
                .apply_history_transaction(record.forward, false)
                .await
                .map(Some),
            None => Ok(None),
        }
    }

    async fn load_document(&self, project: EngineeringProjectDocument) -> RuntimeSnapshot {
        let graph = project.graph.clone();
        let tracked_nodes = graph.nodes.keys().cloned().collect::<Vec<_>>();
        *self.project.write().await = project;
        *self.graph_store.graph().write().await = graph.clone();
        self.history.write().await.clear();
        *self.selection.write().await = RuntimeSelectionMap::default();
        self.pipeline.stage_dirty_nodes(tracked_nodes.clone()).await;
        self.record_event(RuntimeEvent::GraphUpdated {
            revision: graph.revision,
            recomputed_nodes: tracked_nodes,
        })
        .await;
        self.snapshot().await
    }

    async fn mark_graph_dirty(&self, node_id: &str, kind: GraphNodeKind) {
        let updates = vec![
            GraphUpdate::UpsertNode(GraphNode {
                id: node_id.to_string(),
                kind,
                revision: 0,
                dirty: false,
                metadata: BTreeMap::new(),
            }),
            GraphUpdate::MarkDirty {
                node_id: node_id.to_string(),
            },
        ];
        let result = self.graph_solver.apply_updates(&self.graph_store, updates).await;
        self.pipeline
            .stage_dirty_nodes(result.recomputed_nodes.clone())
            .await;
        self.record_event(RuntimeEvent::GraphUpdated {
            revision: result.graph_revision,
            recomputed_nodes: result.recomputed_nodes,
        })
        .await;
    }

    async fn record_event(&self, event: RuntimeEvent) {
        let sequence = self.event_state.next_sequence().await;
        let record = RuntimeEventRecord { sequence, event };
        self.event_bus.emit(record.clone());
        self.event_log.write().await.push(record);
    }

    fn required_nets(schematic: &SchematicGraph) -> Vec<String> {
        let resolver = NetResolver;
        let mut nets = resolver.resolve(schematic).nets.keys().cloned().collect::<Vec<_>>();
        nets.sort();
        nets.dedup();
        nets
    }

    fn bootstrap_project() -> EngineeringProjectDocument {
        Self::document_from_input(RuntimeProjectInput {
            name: "NEXUS Bootstrap".to_string(),
            metadata: BTreeMap::new(),
            schematic_components: Vec::new(),
            pcb_traces: Vec::new(),
            pcb_width_mm: 100.0,
            pcb_height_mm: 80.0,
            min_trace_width_mm: 0.2,
            min_clearance_mm: 0.2,
            min_edge_clearance_mm: 0.25,
        })
    }

    fn document_from_input(input: RuntimeProjectInput) -> EngineeringProjectDocument {
        let mut registry = SymbolRegistry::default();
        let mut components = BTreeMap::new();
        let mut sheet_components = Vec::new();
        let mut graph = DependencyGraph::default();

        for component in input.schematic_components {
            registry.register(SymbolDefinition {
                id: component.symbol_id.clone(),
                name: component.symbol_name.clone(),
                pin_names: component.pins.iter().map(|pin| pin.name.clone()).collect(),
            });

            let instance = SchematicComponentInstance {
                id: component.id.clone(),
                symbol_id: component.symbol_id.clone(),
                sheet_path: component.sheet_path.clone(),
                attributes: BTreeMap::new(),
                pins: component
                    .pins
                    .iter()
                    .map(|pin| PinBinding {
                        pin_id: pin.id.clone(),
                        pin_name: pin.name.clone(),
                        pin_type: pin.pin_type.clone(),
                        net: pin.net.clone(),
                        voltage_domain: pin.voltage_domain.clone(),
                        bus: pin.bus.clone(),
                        bus_index: pin.bus_index,
                        differential_pair: pin.differential_pair.clone(),
                        aliases: pin.aliases.clone(),
                        local_label: pin.local_label.clone(),
                        global_label: pin.global_label.clone(),
                    })
                    .collect(),
            };

            graph.upsert_node(GraphNode {
                id: component.id.clone(),
                kind: GraphNodeKind::SchematicComponent,
                revision: 0,
                dirty: false,
                metadata: BTreeMap::from([("sheet".to_string(), component.sheet_path.clone())]),
            });
            sheet_components.push(component.id.clone());
            components.insert(component.id.clone(), instance);
        }

        let schematic = SchematicGraph {
            components,
            sheets: BTreeMap::from([(
                "/".to_string(),
                HierarchicalSheet {
                    path: "/".to_string(),
                    title: input.name.clone(),
                    components: sheet_components.clone(),
                    children: Vec::new(),
                },
            )]),
            wires: BTreeMap::new(),
            design_blocks: DesignBlockRegistry {
                blocks: BTreeMap::from([(
                    "root".to_string(),
                    DesignBlockDefinition {
                        id: "root".to_string(),
                        title: input.name.clone(),
                        sheet_path: "/".to_string(),
                        component_ids: sheet_components.clone(),
                        parameters: BTreeMap::new(),
                    },
                )]),
            },
            symbol_variants: Default::default(),
        };

        let mut traces = BTreeMap::new();
        for trace in input.pcb_traces {
            graph.upsert_node(GraphNode {
                id: trace.id.clone(),
                kind: GraphNodeKind::PcbTrace,
                revision: 0,
                dirty: false,
                metadata: BTreeMap::from([("layer".to_string(), trace.layer.clone())]),
            });
            traces.insert(
                trace.id.clone(),
                TraceSegment {
                    id: trace.id,
                    net: trace.net,
                    layer: trace.layer,
                    width_mm: trace.width_mm,
                    points: trace.points,
                },
            );
        }

        let pcb = PCBProject {
            width_mm: input.pcb_width_mm,
            height_mm: input.pcb_height_mm,
            min_trace_width_mm: input.min_trace_width_mm,
            min_clearance_mm: input.min_clearance_mm,
            min_edge_clearance_mm: input.min_edge_clearance_mm,
            min_drill_mm: 0.2,
            layer_stack: LayerStackManager {
                layers: vec![
                    LayerInfo {
                        id: "top".to_string(),
                        name: "Top Copper".to_string(),
                        kind: LayerKind::CopperTop,
                    },
                    LayerInfo {
                        id: "bottom".to_string(),
                        name: "Bottom Copper".to_string(),
                        kind: LayerKind::CopperBottom,
                    },
                    LayerInfo {
                        id: "silk".to_string(),
                        name: "Top Silkscreen".to_string(),
                        kind: LayerKind::SilkscreenTop,
                    },
                    LayerInfo {
                        id: "outline".to_string(),
                        name: "Board Outline".to_string(),
                        kind: LayerKind::Outline,
                    },
                ],
            },
            geometry: crate::pcb::CopperGeometryStore {
                traces,
                vias: BTreeMap::new(),
                keepouts: BTreeMap::new(),
                copper_regions: BTreeMap::new(),
            },
            constraints: Default::default(),
        };

        EngineeringProjectDocument {
            version: 1,
            format: EngineeringFileFormat::JsonV1,
            metadata: input.metadata,
            graph,
            schematic,
            pcb,
        }
    }

    async fn apply_history_transaction(
        &self,
        transaction: RuntimeEditTransaction,
        push_history: bool,
    ) -> Result<RuntimePatchProtocol, RuntimeError> {
        let previous_project = self.project.read().await.clone();
        let previous_selection = self.selection.read().await.clone();
        let (next_project, next_selection, patches, dirty_entities) =
            self.evaluate_transaction(previous_project, previous_selection, &transaction)?;

        *self.project.write().await = next_project.clone();
        *self.selection.write().await = next_selection;
        *self.graph_store.graph().write().await = next_project.graph.clone();
        if push_history {
            let current_selection = self.selection.read().await.clone();
            let inverse =
                self.build_inverse_transaction(&next_project, &current_selection, &transaction)?;
            self.history
                .write()
                .await
                .push(HistoryRecord {
                    forward: transaction.clone(),
                    inverse,
                });
        }
        self.pipeline.stage_dirty_nodes(dirty_entities.clone()).await;
        let snapshot = self.snapshot().await;
        Ok(RuntimePatchProtocol {
            transaction_id: transaction.transaction_id,
            revision: snapshot.revision,
            patches,
            dirty_entities,
            snapshot,
        })
    }

    fn evaluate_transaction(
        &self,
        mut project: EngineeringProjectDocument,
        mut selection: RuntimeSelectionMap,
        transaction: &RuntimeEditTransaction,
    ) -> Result<
        (
            EngineeringProjectDocument,
            RuntimeSelectionMap,
            Vec<RuntimePatch>,
            Vec<String>,
        ),
        RuntimeError,
    > {
        let mut patches = Vec::new();
        let mut dirty_entities = Vec::new();

        for mutation in &transaction.mutations {
            match mutation {
                EngineeringMutation::SchematicPlaceSymbol { component } => {
                    let instance = component.to_instance();
                    project.graph.upsert_node(GraphNode {
                        id: component.id.clone(),
                        kind: GraphNodeKind::SchematicComponent,
                        revision: project.graph.revision + 1,
                        dirty: false,
                        metadata: BTreeMap::from([("sheet".to_string(), component.sheet_path.clone())]),
                    });
                    if let Some(root_sheet) = project.schematic.sheets.get_mut("/") {
                        if !root_sheet.components.contains(&component.id) {
                            root_sheet.components.push(component.id.clone());
                        }
                    }
                    project
                        .schematic
                        .components
                        .insert(component.id.clone(), instance.clone());
                    patches.push(RuntimePatch::SchematicComponentUpserted { component: instance });
                    dirty_entities.push(component.id.clone());
                }
                EngineeringMutation::SchematicCreateWire { wire } => {
                    let wire_model = wire.to_wire();
                    project.graph.upsert_node(GraphNode {
                        id: wire.id.clone(),
                        kind: GraphNodeKind::SchematicNet,
                        revision: project.graph.revision + 1,
                        dirty: false,
                        metadata: BTreeMap::from([("sheet".to_string(), wire.sheet_path.clone())]),
                    });
                    project.schematic.wires.insert(wire.id.clone(), wire_model.clone());
                    patches.push(RuntimePatch::SchematicWireUpserted { wire: wire_model });
                    dirty_entities.push(wire.id.clone());
                }
                EngineeringMutation::SchematicUpdatePinNet {
                    component_id,
                    pin_id,
                    net,
                } => {
                    let component = project
                        .schematic
                        .components
                        .get_mut(component_id)
                        .ok_or_else(|| RuntimeError::MissingSchematicComponent(component_id.clone()))?;
                    let pin = component
                        .pins
                        .iter_mut()
                        .find(|pin| pin.pin_id == *pin_id)
                        .ok_or_else(|| RuntimeError::MissingSchematicPin(component_id.clone(), pin_id.clone()))?;
                    pin.net = net.clone();
                    patches.push(RuntimePatch::SchematicPinNetUpdated {
                        component_id: component_id.clone(),
                        pin_id: pin_id.clone(),
                        net: net.clone(),
                    });
                    dirty_entities.push(component_id.clone());
                }
                EngineeringMutation::SchematicDeleteEntity { entity_id } => {
                    let removed_component = project.schematic.components.remove(entity_id);
                    let removed_wire = project.schematic.wires.remove(entity_id);
                    if removed_component.is_some() || removed_wire.is_some() {
                        if let Some(root_sheet) = project.schematic.sheets.get_mut("/") {
                            root_sheet.components.retain(|component_id| component_id != entity_id);
                        }
                        patches.push(RuntimePatch::EntityDeleted {
                            domain: RuntimeEntityDomain::Schematic,
                            entity_id: entity_id.clone(),
                        });
                        dirty_entities.push(entity_id.clone());
                    }
                }
                EngineeringMutation::SchematicRenameNet { from_net, to_net } => {
                    for component in project.schematic.components.values_mut() {
                        for pin in &mut component.pins {
                            if pin.net.as_deref() == Some(from_net.as_str()) {
                                pin.net = Some(to_net.clone());
                            }
                        }
                    }
                    for wire in project.schematic.wires.values_mut() {
                        if wire.net.as_deref() == Some(from_net.as_str()) {
                            wire.net = Some(to_net.clone());
                        }
                    }
                    dirty_entities.push(from_net.clone());
                    dirty_entities.push(to_net.clone());
                    patches.push(RuntimePatch::ViewportInvalidated {
                        domain: RuntimeEntityDomain::Schematic,
                        entity_ids: vec![from_net.clone(), to_net.clone()],
                    });
                }
                EngineeringMutation::SchematicRotateSymbol {
                    component_id,
                    rotation_deg,
                } => {
                    let component = project
                        .schematic
                        .components
                        .get_mut(component_id)
                        .ok_or_else(|| RuntimeError::MissingSchematicComponent(component_id.clone()))?;
                    component
                        .attributes
                        .insert("rotationDeg".to_string(), rotation_deg.to_string());
                    patches.push(RuntimePatch::SchematicComponentUpserted {
                        component: component.clone(),
                    });
                    dirty_entities.push(component_id.clone());
                }
                EngineeringMutation::SchematicTransformSymbol {
                    component_id,
                    x,
                    y,
                    rotation_deg,
                } => {
                    let component = project
                        .schematic
                        .components
                        .get_mut(component_id)
                        .ok_or_else(|| RuntimeError::MissingSchematicComponent(component_id.clone()))?;
                    component
                        .attributes
                        .insert("positionX".to_string(), x.to_string());
                    component
                        .attributes
                        .insert("positionY".to_string(), y.to_string());
                    component
                        .attributes
                        .insert("rotationDeg".to_string(), rotation_deg.to_string());
                    patches.push(RuntimePatch::SchematicComponentUpserted {
                        component: component.clone(),
                    });
                    dirty_entities.push(component_id.clone());
                }
                EngineeringMutation::PcbCreateTrace { trace } => {
                    let trace_segment = trace.to_trace_segment();
                    project.graph.upsert_node(GraphNode {
                        id: trace.id.clone(),
                        kind: GraphNodeKind::PcbTrace,
                        revision: project.graph.revision + 1,
                        dirty: false,
                        metadata: BTreeMap::from([("layer".to_string(), trace.layer.clone())]),
                    });
                    project
                        .pcb
                        .geometry
                        .traces
                        .insert(trace.id.clone(), trace_segment.clone());
                    patches.push(RuntimePatch::PcbTraceUpserted {
                        trace: trace_segment,
                    });
                    dirty_entities.push(trace.id.clone());
                }
                EngineeringMutation::PcbPlaceVia { via } => {
                    let via_model = via.to_via();
                    project.graph.upsert_node(GraphNode {
                        id: via.id.clone(),
                        kind: GraphNodeKind::PcbTrace,
                        revision: project.graph.revision + 1,
                        dirty: false,
                        metadata: BTreeMap::from([("net".to_string(), via.net.clone())]),
                    });
                    project
                        .pcb
                        .geometry
                        .vias
                        .insert(via.id.clone(), via_model.clone());
                    patches.push(RuntimePatch::PcbViaUpserted { via: via_model });
                    dirty_entities.push(via.id.clone());
                }
                EngineeringMutation::PcbUpdateTrace {
                    trace_id,
                    width_mm,
                    points,
                } => {
                    let trace = project
                        .pcb
                        .geometry
                        .traces
                        .get_mut(trace_id)
                        .ok_or_else(|| RuntimeError::MissingPcbTrace(trace_id.clone()))?;
                    if let Some(width_mm) = width_mm {
                        trace.width_mm = *width_mm;
                    }
                    if let Some(points) = points {
                        trace.points = points.clone();
                    }
                    patches.push(RuntimePatch::PcbTraceUpserted {
                        trace: trace.clone(),
                    });
                    dirty_entities.push(trace_id.clone());
                }
                EngineeringMutation::PcbDeleteEntity { entity_id } => {
                    let removed_trace = project.pcb.geometry.traces.remove(entity_id);
                    let removed_via = project.pcb.geometry.vias.remove(entity_id);
                    if removed_trace.is_some() || removed_via.is_some() {
                        patches.push(RuntimePatch::EntityDeleted {
                            domain: RuntimeEntityDomain::Pcb,
                            entity_id: entity_id.clone(),
                        });
                        dirty_entities.push(entity_id.clone());
                    }
                }
                EngineeringMutation::SelectionSet {
                    domain,
                    selected_ids,
                } => {
                    match domain {
                        RuntimeEntityDomain::Schematic => selection.schematic = selected_ids.clone(),
                        RuntimeEntityDomain::Pcb => selection.pcb = selected_ids.clone(),
                    }
                    patches.push(RuntimePatch::SelectionUpdated {
                        domain: domain.clone(),
                        selected_ids: selected_ids.clone(),
                    });
                }
            }
        }

        dirty_entities.sort();
        dirty_entities.dedup();
        if !dirty_entities.is_empty() {
            patches.push(RuntimePatch::ViewportInvalidated {
                domain: RuntimeEntityDomain::Pcb,
                entity_ids: dirty_entities.clone(),
            });
        }

        Ok((project, selection, patches, dirty_entities))
    }

    fn build_inverse_transaction(
        &self,
        project: &EngineeringProjectDocument,
        selection: &RuntimeSelectionMap,
        transaction: &RuntimeEditTransaction,
    ) -> Result<RuntimeEditTransaction, RuntimeError> {
        let mut mutations = Vec::new();

        for mutation in transaction.mutations.iter().rev() {
            match mutation {
                EngineeringMutation::SchematicPlaceSymbol { component } => {
                    mutations.push(EngineeringMutation::SchematicDeleteEntity {
                        entity_id: component.id.clone(),
                    });
                }
                EngineeringMutation::SchematicCreateWire { wire } => {
                    mutations.push(EngineeringMutation::SchematicDeleteEntity {
                        entity_id: wire.id.clone(),
                    });
                }
                EngineeringMutation::SchematicUpdatePinNet {
                    component_id,
                    pin_id,
                    ..
                } => {
                    let component = project
                        .schematic
                        .components
                        .get(component_id)
                        .ok_or_else(|| RuntimeError::MissingSchematicComponent(component_id.clone()))?;
                    let pin = component
                        .pins
                        .iter()
                        .find(|pin| pin.pin_id == *pin_id)
                        .ok_or_else(|| RuntimeError::MissingSchematicPin(component_id.clone(), pin_id.clone()))?;
                    mutations.push(EngineeringMutation::SchematicUpdatePinNet {
                        component_id: component_id.clone(),
                        pin_id: pin_id.clone(),
                        net: pin.net.clone(),
                    });
                }
                EngineeringMutation::SchematicDeleteEntity { entity_id } => {
                    if let Some(component) = project.schematic.components.get(entity_id) {
                        mutations.push(EngineeringMutation::SchematicPlaceSymbol {
                            component: RuntimeSchematicComponentInput {
                                id: component.id.clone(),
                                symbol_id: component.symbol_id.clone(),
                                symbol_name: component.symbol_id.clone(),
                                sheet_path: component.sheet_path.clone(),
                                pins: component
                                    .pins
                                    .iter()
                                    .map(|pin| RuntimePinInput {
                                        id: pin.pin_id.clone(),
                                        name: pin.pin_name.clone(),
                                        pin_type: pin.pin_type.clone(),
                                        net: pin.net.clone(),
                                        voltage_domain: pin.voltage_domain.clone(),
                                        bus: pin.bus.clone(),
                                        bus_index: pin.bus_index,
                                        differential_pair: pin.differential_pair.clone(),
                                        aliases: pin.aliases.clone(),
                                        local_label: pin.local_label.clone(),
                                        global_label: pin.global_label.clone(),
                                    })
                                    .collect(),
                            },
                        });
                    } else if let Some(wire) = project.schematic.wires.get(entity_id) {
                        mutations.push(EngineeringMutation::SchematicCreateWire {
                            wire: RuntimeWireInput {
                                id: wire.id.clone(),
                                net: wire.net.clone(),
                                points: wire.points.clone(),
                                sheet_path: wire.sheet_path.clone(),
                            },
                        });
                    }
                }
                EngineeringMutation::SchematicRenameNet { from_net, to_net } => {
                    mutations.push(EngineeringMutation::SchematicRenameNet {
                        from_net: to_net.clone(),
                        to_net: from_net.clone(),
                    });
                }
                EngineeringMutation::SchematicRotateSymbol { component_id, .. } => {
                    let component = project
                        .schematic
                        .components
                        .get(component_id)
                        .ok_or_else(|| RuntimeError::MissingSchematicComponent(component_id.clone()))?;
                    let rotation = component
                        .attributes
                        .get("rotationDeg")
                        .and_then(|value| value.parse::<i32>().ok())
                        .unwrap_or(0);
                    mutations.push(EngineeringMutation::SchematicRotateSymbol {
                        component_id: component_id.clone(),
                        rotation_deg: rotation,
                    });
                }
                EngineeringMutation::SchematicTransformSymbol { component_id, .. } => {
                    let component = project
                        .schematic
                        .components
                        .get(component_id)
                        .ok_or_else(|| RuntimeError::MissingSchematicComponent(component_id.clone()))?;
                    let position_x = component
                        .attributes
                        .get("positionX")
                        .and_then(|value| value.parse::<f64>().ok())
                        .unwrap_or(0.0);
                    let position_y = component
                        .attributes
                        .get("positionY")
                        .and_then(|value| value.parse::<f64>().ok())
                        .unwrap_or(0.0);
                    let rotation = component
                        .attributes
                        .get("rotationDeg")
                        .and_then(|value| value.parse::<i32>().ok())
                        .unwrap_or(0);
                    mutations.push(EngineeringMutation::SchematicTransformSymbol {
                        component_id: component_id.clone(),
                        x: position_x,
                        y: position_y,
                        rotation_deg: rotation,
                    });
                }
                EngineeringMutation::PcbCreateTrace { trace } => {
                    mutations.push(EngineeringMutation::PcbDeleteEntity {
                        entity_id: trace.id.clone(),
                    });
                }
                EngineeringMutation::PcbPlaceVia { via } => {
                    mutations.push(EngineeringMutation::PcbDeleteEntity {
                        entity_id: via.id.clone(),
                    });
                }
                EngineeringMutation::PcbUpdateTrace { trace_id, .. } => {
                    let trace = project
                        .pcb
                        .geometry
                        .traces
                        .get(trace_id)
                        .ok_or_else(|| RuntimeError::MissingPcbTrace(trace_id.clone()))?;
                    mutations.push(EngineeringMutation::PcbUpdateTrace {
                        trace_id: trace_id.clone(),
                        width_mm: Some(trace.width_mm),
                        points: Some(trace.points.clone()),
                    });
                }
                EngineeringMutation::PcbDeleteEntity { entity_id } => {
                    if let Some(trace) = project.pcb.geometry.traces.get(entity_id) {
                        mutations.push(EngineeringMutation::PcbCreateTrace {
                            trace: RuntimeTraceInput {
                                id: trace.id.clone(),
                                net: trace.net.clone(),
                                layer: trace.layer.clone(),
                                width_mm: trace.width_mm,
                                points: trace.points.clone(),
                            },
                        });
                    } else if let Some(via) = project.pcb.geometry.vias.get(entity_id) {
                        mutations.push(EngineeringMutation::PcbPlaceVia {
                            via: RuntimeViaInput {
                                id: via.id.clone(),
                                net: via.net.clone(),
                                x: via.x,
                                y: via.y,
                                drill_mm: via.drill_mm,
                                diameter_mm: via.drill_mm * 2.0,
                                layers: vec!["top-copper".to_string(), "bottom-copper".to_string()],
                            },
                        });
                    }
                }
                EngineeringMutation::SelectionSet { domain, .. } => {
                    let selected_ids = match domain {
                        RuntimeEntityDomain::Schematic => selection.schematic.clone(),
                        RuntimeEntityDomain::Pcb => selection.pcb.clone(),
                    };
                    mutations.push(EngineeringMutation::SelectionSet {
                        domain: domain.clone(),
                        selected_ids,
                    });
                }
            }
        }

        Ok(RuntimeEditTransaction {
            transaction_id: format!("inverse-{}", transaction.transaction_id),
            label: format!("Undo {}", transaction.label),
            mutations,
        })
    }
}

fn infer_voltage_domain(domain: &str) -> f64 {
    let normalized = domain.to_ascii_lowercase();
    if normalized.contains("1v8") || normalized.contains("1.8") {
        1.8
    } else if normalized.contains("2v5") || normalized.contains("2.5") {
        2.5
    } else if normalized.contains("5v") || normalized.contains("vin") {
        5.0
    } else {
        3.3
    }
}
