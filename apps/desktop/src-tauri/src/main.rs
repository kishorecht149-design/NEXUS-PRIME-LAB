#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use nexus_circuit_solver::{Circuit, CircuitSolver, Component, ComponentType, Node};
use nexus_engineering_core::{
    AgentExecutionReport, AgentExecutionRequest, BOMReport, ConstraintExecutionReport,
    ContextRetrievalPipeline, CopilotResponse, CopperPourResult, DRCReport, DeviceDescriptor,
    DigitalTwinReport, DifferentialPairReport, EngineeringKnowledgeGraph, EngineeringPromptRequest, EngineeringRuntime, FirmwareBuildRequest,
    FirmwareBuildRuntime, FirmwareExecutionReport, FirmwareFlashRequest,
    HardwareRegistrySnapshot, HierarchicalProjectGraph, LocalInferenceStatus,
    ManufacturingArchive, MQTTConnectionConfig, MQTTExecutionRuntime, MqttToolingStatus,
    NetlistDocument, OscilloscopeCapture, OscilloscopeRuntime, PcbPoint, ProjectSerializer,
    RecoverySnapshot, RecoveryStatus, ReleaseBuildStatus, RenderOptimizationReport, RouteAdvice,
    RouteOptimizationReport, RouteProposal, RuntimeDiagnosticsReport, RuntimeEditTransaction,
    RuntimeEntityDomain, RuntimeEventRecord, RuntimeExecutionManager, RuntimePatchProtocol,
    RuntimePerformanceSnapshot, RuntimePluginLoader, RuntimeProjectInput, RuntimeSelectionMap,
    RuntimeSecurityManager, RuntimeSecurityReport, RuntimeSnapshot, RuntimeTaskProfiler,
    SemanticSearchResult, SerialRuntimeManager, SessionRestoreEngine, SignalIntegrityReport, SimulationInsightReport,
    TelemetryFrame, TelemetryIntelligenceReport, TelemetrySnapshot, ToolchainDescriptor,
    ToolchainManager, TriggerConfiguration, WorkerKind, WorkerLifecycleManager,
};
use nexus_engineering_core::{
    default_nexus_state_root, CrashRecoveryRuntime, ERCReport, EngineeringProjectDocument,
    FlashExecutionPipeline, ReleaseBuildCoordinator, RenderBatchOptimizer, RuntimeDiagnosticsCenter,
    RuntimeProfiler,
};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use tokio::sync::Mutex;
use tokio::process::Command;
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SimulationState {
    pub tick: u64,
    pub temperature: f64,
    pub core_load: f64,
    pub active_nodes: usize,
    pub is_running: bool,
}

pub struct AppState {
    pub state: Mutex<SimulationState>,
    pub circuit: Mutex<Option<Circuit>>,
    pub runtime: Arc<EngineeringRuntime>,
    pub serial_runtime: Arc<SerialRuntimeManager>,
    pub oscilloscope: Arc<OscilloscopeRuntime>,
    pub firmware_build: Mutex<FirmwareBuildRuntime>,
    pub flash_pipeline: FlashExecutionPipeline,
    pub toolchains: ToolchainManager,
    pub execution: RuntimeExecutionManager,
    pub mqtt_runtime: Arc<MQTTExecutionRuntime>,
    pub semantic_index: ContextRetrievalPipeline,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IPCResponse<T> {
    pub success: bool,
    pub data: Option<T>,
    pub error: Option<String>,
}

fn success_response<T>(data: T) -> IPCResponse<T> {
    IPCResponse {
        success: true,
        data: Some(data),
        error: None,
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CircuitComponent {
    pub id: String,
    pub component_type: String,
    pub nodes: Vec<String>,
    pub value: f64,
    pub parameters: HashMap<String, f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CircuitNode {
    pub id: String,
    pub voltage: f64,
    pub is_ground: bool,
    pub is_power: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CircuitDefinition {
    pub nodes: Vec<CircuitNode>,
    pub components: Vec<CircuitComponent>,
    pub ground_node: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TraceMutation {
    pub trace_id: String,
    pub width_mm: Option<f64>,
    pub points: Option<Vec<nexus_engineering_core::PcbPoint>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SchematicPinMutation {
    pub component_id: String,
    pub pin_id: String,
    pub net: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HardwareBridgeStatus {
    pub connected: bool,
    pub port: String,
    pub device_type: String,
    pub baud_rate: u32,
    pub buffer_size: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ServiceStatus {
    pub id: String,
    pub name: String,
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemSnapshot {
    pub platform: String,
    pub runtime: String,
    pub version: String,
    pub gpu: String,
    pub workspace_root: String,
    pub bridge: HardwareBridgeStatus,
    pub services: Vec<ServiceStatus>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceTemplate {
    pub id: String,
    pub name: String,
    pub description: String,
    pub modules: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SerialConnectionRequest {
    pub port_path: String,
    pub baud_rate: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SerialTransmitRequest {
    pub port_path: String,
    pub line: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OscilloscopeCaptureRequest {
    pub trigger: TriggerConfiguration,
    pub sample_rate_hz: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MqttPublishRequest {
    pub config: MQTTConnectionConfig,
    pub payload: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InteractiveRouteRequest {
    pub net: String,
    pub start: PcbPoint,
    pub end: PcbPoint,
    pub active_layer: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DifferentialPairRouteRequest {
    pub pair_name: String,
    pub start_a: PcbPoint,
    pub end_a: PcbPoint,
    pub start_b: PcbPoint,
    pub end_b: PcbPoint,
    pub active_layer: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CopperPourRequest {
    pub net: String,
    pub layer: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InteractiveRouteResponse {
    pub proposal: RouteProposal,
    pub optimization: RouteOptimizationReport,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SemanticSearchRequest {
    pub query: String,
    pub limit: Option<usize>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentRuntimeRequest {
    pub request: AgentExecutionRequest,
    pub duration_s: Option<f64>,
    pub dt_s: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenderOptimizationRequest {
    pub entity_count: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct RuntimeSnapshotEvent {
    source: String,
    snapshot: RuntimeSnapshot,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct RuntimeReportEvent<T> {
    source: String,
    snapshot: RuntimeSnapshot,
    report: T,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct RuntimePersistedEvent {
    path: String,
    snapshot: RuntimeSnapshot,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct RuntimePatchEvent {
    source: String,
    patch: RuntimePatchProtocol,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct HardwareRegistryEvent {
    source: String,
    registry: HardwareRegistrySnapshot,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct TelemetryFrameEvent {
    source: String,
    frame: TelemetryFrame,
    snapshot: TelemetrySnapshot,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct FirmwareExecutionEvent {
    source: String,
    report: FirmwareExecutionReport,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct TaskProfilerEvent {
    source: String,
    tasks: RuntimeTaskProfiler,
}

fn default_runtime_project_path() -> PathBuf {
    PathBuf::from("/Users/kishore/Documents/Celeby/Nexus/.nexus/runtime-project.json")
}

fn normalize_runtime_path(path: Option<String>) -> PathBuf {
    path.filter(|value| !value.trim().is_empty())
        .map(PathBuf::from)
        .unwrap_or_else(default_runtime_project_path)
}

fn write_project_file(path: &Path, document: &EngineeringProjectDocument) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }

    let payload = ProjectSerializer::serialize(document).map_err(|error| error.to_string())?;
    fs::write(path, payload).map_err(|error| error.to_string())
}

fn read_project_file(path: &Path) -> Result<EngineeringProjectDocument, String> {
    let payload = fs::read_to_string(path).map_err(|error| error.to_string())?;
    ProjectSerializer::deserialize(&payload).map_err(|error| error.to_string())
}

async fn emit_runtime_snapshot(
    app: &AppHandle,
    source: &str,
    snapshot: RuntimeSnapshot,
) -> Result<(), String> {
    app.emit(
        "runtime://snapshot",
        RuntimeSnapshotEvent {
            source: source.to_string(),
            snapshot,
        },
    )
    .map_err(|error| error.to_string())
}

async fn emit_runtime_report<T: Serialize + Clone>(
    app: &AppHandle,
    channel: &str,
    source: &str,
    snapshot: RuntimeSnapshot,
    report: T,
) -> Result<(), String> {
    app.emit(
        channel,
        RuntimeReportEvent {
            source: source.to_string(),
            snapshot,
            report,
        },
    )
    .map_err(|error| error.to_string())
}

async fn emit_runtime_patch(
    app: &AppHandle,
    source: &str,
    patch: RuntimePatchProtocol,
) -> Result<(), String> {
    app.emit(
        "runtime://patch",
        RuntimePatchEvent {
            source: source.to_string(),
            patch,
        },
    )
    .map_err(|error| error.to_string())
}

async fn emit_runtime_event_log(
    app: &AppHandle,
    runtime: &EngineeringRuntime,
) -> Result<(), String> {
    if let Some(record) = runtime.list_events(1).await.into_iter().last() {
        app.emit("runtime://event", record)
            .map_err(|error| error.to_string())?;
    }
    Ok(())
}

async fn emit_hardware_registry(
    app: &AppHandle,
    source: &str,
    registry: HardwareRegistrySnapshot,
) -> Result<(), String> {
    app.emit(
        "runtime://hardware",
        HardwareRegistryEvent {
            source: source.to_string(),
            registry,
        },
    )
    .map_err(|error| error.to_string())
}

async fn emit_telemetry_frame(
    app: &AppHandle,
    source: &str,
    frame: TelemetryFrame,
    snapshot: TelemetrySnapshot,
) -> Result<(), String> {
    app.emit(
        "runtime://telemetry-frame",
        TelemetryFrameEvent {
            source: source.to_string(),
            frame,
            snapshot,
        },
    )
    .map_err(|error| error.to_string())
}

async fn emit_firmware_execution(
    app: &AppHandle,
    source: &str,
    report: FirmwareExecutionReport,
) -> Result<(), String> {
    app.emit(
        "runtime://firmware",
        FirmwareExecutionEvent {
            source: source.to_string(),
            report,
        },
    )
    .map_err(|error| error.to_string())
}

async fn emit_task_profiler(
    app: &AppHandle,
    source: &str,
    tasks: RuntimeTaskProfiler,
) -> Result<(), String> {
    app.emit(
        "runtime://tasks",
        TaskProfilerEvent {
            source: source.to_string(),
            tasks,
        },
    )
    .map_err(|error| error.to_string())
}

#[tauri::command]
async fn get_simulation_state(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<SimulationState>, String> {
    let state_guard = state.state.lock().await;
    Ok(success_response(state_guard.clone()))
}

#[tauri::command]
async fn start_simulation(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<String>, String> {
    let mut state_guard = state.state.lock().await;

    if state_guard.is_running {
        return Ok(success_response("Simulation is already running".to_string()));
    }

    state_guard.is_running = true;
    state_guard.tick = 0;
    state_guard.temperature = 42.0;
    state_guard.core_load = 12.5;
    state_guard.active_nodes = 8;

    Ok(success_response("Simulation started successfully".to_string()))
}

#[tauri::command]
async fn stop_simulation(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<String>, String> {
    let mut state_guard = state.state.lock().await;
    state_guard.is_running = false;
    Ok(success_response("Simulation stopped successfully".to_string()))
}

#[tauri::command]
async fn execute_terminal_command(command: String) -> Result<IPCResponse<String>, String> {
    let security = RuntimeSecurityManager.validate_shell_command(&command);
    if !security.allowed {
        return Err(security.reason);
    }

    let output = Command::new("sh")
        .arg("-lc")
        .arg(&command)
        .output()
        .await
        .map_err(|error| error.to_string())?;

    let stdout = String::from_utf8_lossy(&output.stdout);
    let stderr = String::from_utf8_lossy(&output.stderr);
    let status = output.status.code().unwrap_or_default();
    let mut transcript = format!("$ {command}\n[exit:{status}]\n");
    if !stdout.trim().is_empty() {
        transcript.push_str(&stdout);
    }
    if !stderr.trim().is_empty() {
        if !transcript.ends_with('\n') {
            transcript.push('\n');
        }
        transcript.push_str(&stderr);
    }
    Ok(success_response(transcript))
}

#[tauri::command]
async fn load_circuit(
    circuit_def: CircuitDefinition,
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<String>, String> {
    let mut nodes = HashMap::new();
    for node_def in circuit_def.nodes {
        nodes.insert(
            node_def.id.clone(),
            Node {
                id: node_def.id,
                voltage: node_def.voltage,
                is_ground: node_def.is_ground,
                is_power: node_def.is_power,
            },
        );
    }

    let mut components = Vec::new();
    for comp_def in circuit_def.components {
        let component_type = match comp_def.component_type.as_str() {
            "resistor" => ComponentType::Resistor,
            "capacitor" => ComponentType::Capacitor,
            "inductor" => ComponentType::Inductor,
            "voltage_source" => ComponentType::VoltageSource,
            "current_source" => ComponentType::CurrentSource,
            "diode" => ComponentType::Diode,
            "transistor" => ComponentType::Transistor,
            "opamp" => ComponentType::OpAmp,
            _ => return Err(format!("Unknown component type: {}", comp_def.component_type)),
        };

        components.push(Component {
            id: comp_def.id,
            component_type,
            nodes: comp_def.nodes,
            value: comp_def.value,
            parameters: comp_def.parameters,
        });
    }

    let circuit = Circuit {
        nodes,
        components,
        ground_node: circuit_def.ground_node,
    };

    let mut circuit_guard = state.circuit.lock().await;
    *circuit_guard = Some(circuit);

    Ok(success_response("Circuit loaded successfully".to_string()))
}

#[tauri::command]
async fn run_dc_analysis(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<serde_json::Value>, String> {
    let circuit_guard = state.circuit.lock().await;
    let circuit = circuit_guard.as_ref().ok_or("No circuit loaded")?;

    let solver = CircuitSolver::new();
    let result = solver.dc_analysis(circuit).map_err(|e| e.to_string())?;

    let result_json = serde_json::to_value(result).map_err(|e| e.to_string())?;
    Ok(success_response(result_json))
}

#[tauri::command]
async fn run_transient_analysis(
    timestep: f64,
    max_time: f64,
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<serde_json::Value>, String> {
    let circuit_guard = state.circuit.lock().await;
    let circuit = circuit_guard.as_ref().ok_or("No circuit loaded")?;

    let solver = nexus_circuit_solver::TransientSolver::new(timestep, max_time);
    let results = solver.solve(circuit).map_err(|e| e.to_string())?;

    let results_json = serde_json::to_value(results).map_err(|e| e.to_string())?;
    Ok(success_response(results_json))
}

#[tauri::command]
async fn load_runtime_project(
    project: RuntimeProjectInput,
    state: tauri::State<'_, AppState>,
    app: AppHandle,
) -> Result<IPCResponse<RuntimeSnapshot>, String> {
    let snapshot = state.runtime.load_project(project).await;
    emit_runtime_snapshot(&app, "load-project", snapshot.clone()).await?;
    emit_runtime_event_log(&app, &state.runtime).await?;
    Ok(success_response(snapshot))
}

#[tauri::command]
async fn get_runtime_snapshot(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<RuntimeSnapshot>, String> {
    Ok(success_response(state.runtime.snapshot().await))
}

#[tauri::command]
async fn run_runtime_erc(
    state: tauri::State<'_, AppState>,
    app: AppHandle,
) -> Result<IPCResponse<ERCReport>, String> {
    let report = state.runtime.run_erc().await;
    let snapshot = state.runtime.snapshot().await;
    emit_runtime_report(&app, "runtime://erc", "run-erc", snapshot, report.clone()).await?;
    emit_runtime_event_log(&app, &state.runtime).await?;
    Ok(success_response(report))
}

#[tauri::command]
async fn run_runtime_drc(
    state: tauri::State<'_, AppState>,
    app: AppHandle,
) -> Result<IPCResponse<DRCReport>, String> {
    let report = state.runtime.run_drc().await;
    let snapshot = state.runtime.snapshot().await;
    emit_runtime_report(&app, "runtime://drc", "run-drc", snapshot, report.clone()).await?;
    emit_runtime_event_log(&app, &state.runtime).await?;
    Ok(success_response(report))
}

#[tauri::command]
async fn update_schematic_pin_net(
    mutation: SchematicPinMutation,
    state: tauri::State<'_, AppState>,
    app: AppHandle,
) -> Result<IPCResponse<RuntimeSnapshot>, String> {
    let snapshot = state
        .runtime
        .update_schematic_pin_net(&mutation.component_id, &mutation.pin_id, mutation.net)
        .await
        .map_err(|e| e.to_string())?;
    emit_runtime_snapshot(&app, "schematic-pin-mutation", snapshot.clone()).await?;
    emit_runtime_event_log(&app, &state.runtime).await?;
    Ok(success_response(snapshot))
}

#[tauri::command]
async fn update_pcb_trace(
    mutation: TraceMutation,
    state: tauri::State<'_, AppState>,
    app: AppHandle,
) -> Result<IPCResponse<RuntimeSnapshot>, String> {
    let snapshot = state
        .runtime
        .update_pcb_trace(&mutation.trace_id, mutation.width_mm, mutation.points)
        .await
        .map_err(|e| e.to_string())?;
    emit_runtime_snapshot(&app, "pcb-trace-mutation", snapshot.clone()).await?;
    emit_runtime_event_log(&app, &state.runtime).await?;
    Ok(success_response(snapshot))
}

#[tauri::command]
async fn export_runtime_project(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<EngineeringProjectDocument>, String> {
    Ok(success_response(state.runtime.export_project().await))
}

#[tauri::command]
async fn apply_runtime_transaction(
    transaction: RuntimeEditTransaction,
    state: tauri::State<'_, AppState>,
    app: AppHandle,
) -> Result<IPCResponse<RuntimePatchProtocol>, String> {
    let patch = state
        .runtime
        .apply_transaction(transaction)
        .await
        .map_err(|error| error.to_string())?;
    emit_runtime_patch(&app, "apply-transaction", patch.clone()).await?;
    emit_runtime_snapshot(&app, "apply-transaction", patch.snapshot.clone()).await?;
    emit_runtime_event_log(&app, &state.runtime).await?;
    Ok(success_response(patch))
}

#[tauri::command]
async fn undo_runtime_transaction(
    state: tauri::State<'_, AppState>,
    app: AppHandle,
) -> Result<IPCResponse<Option<RuntimePatchProtocol>>, String> {
    let patch = state
        .runtime
        .undo_transaction()
        .await
        .map_err(|error| error.to_string())?;
    if let Some(ref patch) = patch {
        emit_runtime_patch(&app, "undo-transaction", patch.clone()).await?;
        emit_runtime_snapshot(&app, "undo-transaction", patch.snapshot.clone()).await?;
        emit_runtime_event_log(&app, &state.runtime).await?;
    }
    Ok(success_response(patch))
}

#[tauri::command]
async fn redo_runtime_transaction(
    state: tauri::State<'_, AppState>,
    app: AppHandle,
) -> Result<IPCResponse<Option<RuntimePatchProtocol>>, String> {
    let patch = state
        .runtime
        .redo_transaction()
        .await
        .map_err(|error| error.to_string())?;
    if let Some(ref patch) = patch {
        emit_runtime_patch(&app, "redo-transaction", patch.clone()).await?;
        emit_runtime_snapshot(&app, "redo-transaction", patch.snapshot.clone()).await?;
        emit_runtime_event_log(&app, &state.runtime).await?;
    }
    Ok(success_response(patch))
}

#[tauri::command]
async fn get_runtime_selection(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<RuntimeSelectionMap>, String> {
    Ok(success_response(state.runtime.selection().await))
}

#[tauri::command]
async fn set_runtime_selection(
    domain: RuntimeEntityDomain,
    selected_ids: Vec<String>,
    state: tauri::State<'_, AppState>,
    app: AppHandle,
) -> Result<IPCResponse<RuntimePatchProtocol>, String> {
    let patch = state
        .runtime
        .set_selection(domain, selected_ids)
        .await
        .map_err(|error| error.to_string())?;
    emit_runtime_patch(&app, "set-selection", patch.clone()).await?;
    emit_runtime_snapshot(&app, "set-selection", patch.snapshot.clone()).await?;
    emit_runtime_event_log(&app, &state.runtime).await?;
    Ok(success_response(patch))
}

#[tauri::command]
async fn save_runtime_project(
    path: Option<String>,
    state: tauri::State<'_, AppState>,
    app: AppHandle,
) -> Result<IPCResponse<String>, String> {
    let project_path = normalize_runtime_path(path);
    let document = state.runtime.export_project().await;
    write_project_file(&project_path, &document)?;
    let snapshot = state.runtime.snapshot().await;
    state.runtime.mark_persisted(snapshot.revision).await;
    app.emit(
        "runtime://project-saved",
        RuntimePersistedEvent {
            path: project_path.display().to_string(),
            snapshot,
        },
    )
    .map_err(|error| error.to_string())?;
    emit_runtime_event_log(&app, &state.runtime).await?;
    Ok(success_response(project_path.display().to_string()))
}

#[tauri::command]
async fn load_runtime_project_from_file(
    path: Option<String>,
    state: tauri::State<'_, AppState>,
    app: AppHandle,
) -> Result<IPCResponse<RuntimeSnapshot>, String> {
    let project_path = normalize_runtime_path(path);
    let document = read_project_file(&project_path)?;
    let snapshot = state.runtime.import_project_document(document).await;
    emit_runtime_snapshot(&app, "load-project-from-file", snapshot.clone()).await?;
    emit_runtime_event_log(&app, &state.runtime).await?;
    Ok(success_response(snapshot))
}

#[tauri::command]
async fn list_runtime_events(
    limit: Option<usize>,
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<Vec<RuntimeEventRecord>>, String> {
    Ok(success_response(state.runtime.list_events(limit.unwrap_or(64)).await))
}

#[tauri::command]
async fn generate_bom(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<BOMReport>, String> {
    Ok(success_response(state.runtime.generate_bom().await))
}

#[tauri::command]
async fn get_local_ai_status(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<LocalInferenceStatus>, String> {
    Ok(success_response(state.runtime.local_ai_status().await))
}

#[tauri::command]
async fn write_recovery_snapshot(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<RecoverySnapshot>, String> {
    let root = default_nexus_state_root().join("recovery");
    let document = state.runtime.export_project().await;
    let snapshot = CrashRecoveryRuntime::default()
        .write_recovery_snapshot(&root, &document)
        .await?;
    Ok(success_response(snapshot))
}

#[tauri::command]
async fn inspect_recovery_snapshots() -> Result<IPCResponse<RecoveryStatus>, String> {
    let root = default_nexus_state_root().join("recovery");
    Ok(success_response(SessionRestoreEngine::default().inspect(&root).await))
}

#[tauri::command]
async fn inspect_plugin_runtime() -> Result<IPCResponse<nexus_engineering_core::PluginRuntimeStatus>, String> {
    let root = default_nexus_state_root().join("plugins");
    Ok(success_response(RuntimePluginLoader::default().scan(&root).await))
}

#[tauri::command]
async fn profile_runtime_performance(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<RuntimePerformanceSnapshot>, String> {
    let tasks = state.execution.snapshot().await;
    Ok(success_response(RuntimeProfiler.profile(&tasks)))
}

#[tauri::command]
async fn optimize_render_batches(
    request: RenderOptimizationRequest,
) -> Result<IPCResponse<RenderOptimizationReport>, String> {
    Ok(success_response(RenderBatchOptimizer.optimize(request.entity_count)))
}

#[tauri::command]
async fn validate_runtime_command(command: String) -> Result<IPCResponse<RuntimeSecurityReport>, String> {
    Ok(success_response(RuntimeSecurityManager.validate_shell_command(&command)))
}

#[tauri::command]
async fn inspect_release_builds() -> Result<IPCResponse<ReleaseBuildStatus>, String> {
    let bundle_root = PathBuf::from("/Users/kishore/Documents/Celeby/Nexus/target/debug/bundle");
    Ok(success_response(
        ReleaseBuildCoordinator.inspect(env!("CARGO_PKG_VERSION"), &bundle_root),
    ))
}

#[tauri::command]
async fn collect_runtime_diagnostics(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<RuntimeDiagnosticsReport>, String> {
    let root = default_nexus_state_root();
    let tasks = state.execution.snapshot().await;
    Ok(success_response(
        RuntimeDiagnosticsCenter::default()
            .collect(
                &root.join("recovery"),
                &root.join("plugins"),
                &PathBuf::from("/Users/kishore/Documents/Celeby/Nexus/target/debug/bundle"),
                env!("CARGO_PKG_VERSION"),
                &tasks,
            )
            .await,
    ))
}

#[tauri::command]
async fn rebalance_worker_runtime(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<HashMap<String, usize>>, String> {
    let tasks = state.execution.snapshot().await;
    Ok(success_response(
        WorkerLifecycleManager::default()
            .rebalance_plan(&tasks)
            .into_iter()
            .collect(),
    ))
}

#[tauri::command]
async fn run_engineering_copilot(
    request: EngineeringPromptRequest,
    state: tauri::State<'_, AppState>,
    app: AppHandle,
) -> Result<IPCResponse<CopilotResponse>, String> {
    let task_id = "ai-copilot".to_string();
    state
        .execution
        .task_started(&task_id, WorkerKind::Ai, Some("Engineering copilot inference".to_string()))
        .await;
    let telemetry = state.serial_runtime.telemetry_snapshot().await;
    let response = state.runtime.copilot_respond(request, &telemetry).await;
    state
        .execution
        .task_completed(&task_id, Some("Engineering copilot completed".to_string()))
        .await;
    emit_task_profiler(&app, "ai-copilot", state.execution.snapshot().await).await?;
    Ok(success_response(response))
}

#[tauri::command]
async fn analyze_telemetry_intelligence(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<TelemetryIntelligenceReport>, String> {
    let telemetry = state.serial_runtime.telemetry_snapshot().await;
    Ok(success_response(
        state.runtime.telemetry_intelligence(&telemetry).await,
    ))
}

#[tauri::command]
async fn get_engineering_knowledge_graph(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<EngineeringKnowledgeGraph>, String> {
    let telemetry = state.serial_runtime.telemetry_snapshot().await;
    Ok(success_response(state.runtime.knowledge_graph(&telemetry).await))
}

#[tauri::command]
async fn analyze_simulation_intelligence(
    duration_s: Option<f64>,
    dt_s: Option<f64>,
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<SimulationInsightReport>, String> {
    Ok(success_response(
        state
            .runtime
            .simulation_intelligence(duration_s.unwrap_or(0.25), dt_s.unwrap_or(0.005))
            .await,
    ))
}

#[tauri::command]
async fn analyze_digital_twin_intelligence(
    duration_s: Option<f64>,
    dt_s: Option<f64>,
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<DigitalTwinReport>, String> {
    let telemetry = state.serial_runtime.telemetry_snapshot().await;
    Ok(success_response(
        state
            .runtime
            .digital_twin_intelligence(&telemetry, duration_s.unwrap_or(0.25), dt_s.unwrap_or(0.005))
            .await,
    ))
}

#[tauri::command]
async fn get_ai_route_advice(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<RouteAdvice>, String> {
    Ok(success_response(state.runtime.ai_route_advice().await))
}

#[tauri::command]
async fn index_engineering_semantics(
    state: tauri::State<'_, AppState>,
    app: AppHandle,
) -> Result<IPCResponse<String>, String> {
    let task_id = "ai-index".to_string();
    state
        .execution
        .task_started(&task_id, WorkerKind::Ai, Some("Indexing engineering semantics".to_string()))
        .await;
    state.runtime.semantic_index_project(&state.semantic_index).await;
    state
        .execution
        .task_completed(&task_id, Some("Semantic index refreshed".to_string()))
        .await;
    emit_task_profiler(&app, "ai-index", state.execution.snapshot().await).await?;
    Ok(success_response("semantic-index-updated".to_string()))
}

#[tauri::command]
async fn search_engineering_semantics(
    request: SemanticSearchRequest,
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<Vec<SemanticSearchResult>>, String> {
    Ok(success_response(
        state
            .runtime
            .semantic_search(&state.semantic_index, &request.query, request.limit.unwrap_or(8))
            .await,
    ))
}

#[tauri::command]
async fn execute_engineering_agent(
    payload: AgentRuntimeRequest,
    state: tauri::State<'_, AppState>,
    app: AppHandle,
) -> Result<IPCResponse<AgentExecutionReport>, String> {
    let task_id = "ai-agent".to_string();
    state
        .execution
        .task_started(&task_id, WorkerKind::Ai, Some("Engineering agent execution".to_string()))
        .await;
    let telemetry = state.serial_runtime.telemetry_snapshot().await;
    let report = state
        .runtime
        .execute_agent(
            payload.request,
            &telemetry,
            payload.duration_s.unwrap_or(0.25),
            payload.dt_s.unwrap_or(0.005),
        )
        .await;
    state
        .execution
        .task_completed(&task_id, Some("Engineering agent completed".to_string()))
        .await;
    emit_task_profiler(&app, "ai-agent", state.execution.snapshot().await).await?;
    Ok(success_response(report))
}

#[tauri::command]
async fn generate_manufacturing_archive(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<ManufacturingArchive>, String> {
    Ok(success_response(
        state.runtime.generate_manufacturing_archive().await,
    ))
}

#[tauri::command]
async fn export_runtime_netlist(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<NetlistDocument>, String> {
    Ok(success_response(state.runtime.export_netlist().await))
}

#[tauri::command]
async fn export_runtime_edif(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<String>, String> {
    Ok(success_response(state.runtime.export_edif_netlist().await))
}

#[tauri::command]
async fn export_runtime_ipc2581_summary(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<String>, String> {
    Ok(success_response(state.runtime.export_ipc2581_summary().await))
}

#[tauri::command]
async fn analyze_runtime_constraints(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<ConstraintExecutionReport>, String> {
    Ok(success_response(state.runtime.analyze_constraints().await))
}

#[tauri::command]
async fn analyze_runtime_signal_integrity(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<SignalIntegrityReport>, String> {
    Ok(success_response(
        state.runtime.analyze_signal_integrity().await,
    ))
}

#[tauri::command]
async fn refill_runtime_copper(
    request: CopperPourRequest,
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<CopperPourResult>, String> {
    Ok(success_response(
        state.runtime.refill_copper(&request.net, &request.layer).await,
    ))
}

#[tauri::command]
async fn route_runtime_interactive(
    request: InteractiveRouteRequest,
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<Option<InteractiveRouteResponse>>, String> {
    let result = state
        .runtime
        .route_interactive(&request.net, request.start, request.end, &request.active_layer)
        .await
        .map(|(proposal, optimization)| InteractiveRouteResponse {
            proposal,
            optimization,
        });
    Ok(success_response(result))
}

#[tauri::command]
async fn route_runtime_differential_pair(
    request: DifferentialPairRouteRequest,
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<Option<DifferentialPairReport>>, String> {
    Ok(success_response(
        state
            .runtime
            .route_differential_pair(
                &request.pair_name,
                request.start_a,
                request.end_a,
                request.start_b,
                request.end_b,
                &request.active_layer,
            )
            .await,
    ))
}

#[tauri::command]
async fn get_runtime_hierarchical_graph(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<HierarchicalProjectGraph>, String> {
    Ok(success_response(state.runtime.hierarchical_project_graph().await))
}

#[tauri::command]
async fn list_hardware_devices(
    state: tauri::State<'_, AppState>,
    app: AppHandle,
) -> Result<IPCResponse<HardwareRegistrySnapshot>, String> {
    let registry = state.serial_runtime.scan_devices().await;
    emit_hardware_registry(&app, "scan", registry.clone()).await?;
    Ok(success_response(registry))
}

#[tauri::command]
async fn connect_serial_device(
    request: SerialConnectionRequest,
    state: tauri::State<'_, AppState>,
    app: AppHandle,
) -> Result<IPCResponse<DeviceDescriptor>, String> {
    let task_id = format!("serial-connect:{}", request.port_path);
    state
        .execution
        .task_started(&task_id, WorkerKind::Hardware, Some("Connecting serial device".to_string()))
        .await;

    match state
        .serial_runtime
        .connect(&request.port_path, request.baud_rate)
        .await
    {
        Ok(descriptor) => {
            state
                .execution
                .task_completed(&task_id, Some("Serial device connected".to_string()))
                .await;
            emit_hardware_registry(
                &app,
                "connect",
                state.serial_runtime.registry_snapshot().await,
            )
            .await?;
            emit_task_profiler(&app, "connect", state.execution.snapshot().await).await?;
            Ok(success_response(descriptor))
        }
        Err(error) => {
            state
                .execution
                .task_failed(&task_id, Some(error.clone()))
                .await;
            emit_task_profiler(&app, "connect", state.execution.snapshot().await).await?;
            Err(error)
        }
    }
}

#[tauri::command]
async fn disconnect_serial_device(
    port_path: String,
    state: tauri::State<'_, AppState>,
    app: AppHandle,
) -> Result<IPCResponse<String>, String> {
    state.serial_runtime.disconnect(&port_path).await;
    emit_hardware_registry(
        &app,
        "disconnect",
        state.serial_runtime.registry_snapshot().await,
    )
    .await?;
    Ok(success_response(port_path))
}

#[tauri::command]
async fn send_serial_line(
    request: SerialTransmitRequest,
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<String>, String> {
    state
        .serial_runtime
        .send_line(&request.port_path, &request.line)
        .await?;
    Ok(success_response(request.line))
}

#[tauri::command]
async fn get_telemetry_snapshot(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<TelemetrySnapshot>, String> {
    Ok(success_response(state.serial_runtime.telemetry_snapshot().await))
}

#[tauri::command]
async fn capture_oscilloscope(
    request: OscilloscopeCaptureRequest,
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<Option<OscilloscopeCapture>>, String> {
    let capture = state
        .serial_runtime
        .capture_oscilloscope(&state.oscilloscope, &request.trigger, request.sample_rate_hz)
        .await;
    Ok(success_response(capture))
}

#[tauri::command]
async fn list_firmware_toolchains(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<Vec<ToolchainDescriptor>>, String> {
    Ok(success_response(state.toolchains.list().await))
}

#[tauri::command]
async fn build_firmware(
    request: FirmwareBuildRequest,
    state: tauri::State<'_, AppState>,
    app: AppHandle,
) -> Result<IPCResponse<FirmwareExecutionReport>, String> {
    let task_id = format!("firmware-build:{}", request.target);
    state
        .execution
        .task_started(&task_id, WorkerKind::Firmware, Some("Firmware build started".to_string()))
        .await;

    let report = state.firmware_build.lock().await.build(request).await?;
    if report.success {
        state
            .execution
            .task_completed(&task_id, Some("Firmware build completed".to_string()))
            .await;
    } else {
        state
            .execution
            .task_failed(&task_id, Some("Firmware build failed".to_string()))
            .await;
    }

    emit_firmware_execution(&app, "build", report.clone()).await?;
    emit_task_profiler(&app, "build", state.execution.snapshot().await).await?;
    Ok(success_response(report))
}

#[tauri::command]
async fn flash_firmware(
    request: FirmwareFlashRequest,
    state: tauri::State<'_, AppState>,
    app: AppHandle,
) -> Result<IPCResponse<FirmwareExecutionReport>, String> {
    let task_id = format!("firmware-flash:{}:{}", request.target, request.port_path);
    state
        .execution
        .task_started(&task_id, WorkerKind::Firmware, Some("Firmware flashing started".to_string()))
        .await;

    let report = state.flash_pipeline.flash(request).await?;
    if report.success {
        state
            .execution
            .task_completed(&task_id, Some("Firmware flashing completed".to_string()))
            .await;
    } else {
        state
            .execution
            .task_failed(&task_id, Some("Firmware flashing failed".to_string()))
            .await;
    }

    emit_firmware_execution(&app, "flash", report.clone()).await?;
    emit_task_profiler(&app, "flash", state.execution.snapshot().await).await?;
    Ok(success_response(report))
}

#[tauri::command]
async fn get_runtime_tasks(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<RuntimeTaskProfiler>, String> {
    Ok(success_response(state.execution.snapshot().await))
}

#[tauri::command]
async fn get_mqtt_tooling(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<MqttToolingStatus>, String> {
    Ok(success_response(state.mqtt_runtime.tooling().await))
}

#[tauri::command]
async fn subscribe_mqtt(
    config: MQTTConnectionConfig,
    state: tauri::State<'_, AppState>,
    app: AppHandle,
) -> Result<IPCResponse<String>, String> {
    let task_id = format!("mqtt-subscribe:{}", config.topic);
    state
        .execution
        .task_started(&task_id, WorkerKind::Mqtt, Some("MQTT subscription started".to_string()))
        .await;
    state.mqtt_runtime.subscribe(config.clone()).await?;
    state
        .execution
        .task_completed(&task_id, Some("MQTT subscription active".to_string()))
        .await;
    emit_task_profiler(&app, "mqtt-subscribe", state.execution.snapshot().await).await?;
    Ok(success_response(config.topic))
}

#[tauri::command]
async fn unsubscribe_mqtt(
    config: MQTTConnectionConfig,
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<String>, String> {
    state.mqtt_runtime.unsubscribe(config.clone()).await;
    Ok(success_response(config.topic))
}

#[tauri::command]
async fn publish_mqtt(
    request: MqttPublishRequest,
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<String>, String> {
    state
        .mqtt_runtime
        .publish(request.config, request.payload.clone())
        .await?;
    Ok(success_response(request.payload))
}

#[tauri::command]
async fn list_iot_nodes(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<Vec<nexus_engineering_core::IoTNodeDescriptor>>, String> {
    Ok(success_response(state.mqtt_runtime.nodes().await))
}

#[tauri::command]
async fn get_system_snapshot(
    state: tauri::State<'_, AppState>,
) -> Result<IPCResponse<SystemSnapshot>, String> {
    let hardware = state.serial_runtime.registry_snapshot().await;
    let bridge = hardware.devices.iter().find(|device| device.connected).cloned();
    Ok(success_response(SystemSnapshot {
        platform: std::env::consts::OS.to_string(),
        runtime: "Tauri v2 / Rust computation runtime".to_string(),
        version: env!("CARGO_PKG_VERSION").to_string(),
        gpu: "Native WebKit runtime".to_string(),
        workspace_root: "/Users/kishore/Documents/Celeby/Nexus".to_string(),
        bridge: HardwareBridgeStatus {
            connected: bridge.is_some(),
            port: bridge
                .as_ref()
                .map(|device| device.port_path.clone())
                .unwrap_or_else(|| "bridge://detached".to_string()),
            device_type: bridge
                .as_ref()
                .map(|device| device.board_family.clone())
                .unwrap_or_else(|| "No hardware attached".to_string()),
            baud_rate: bridge.as_ref().map(|device| device.baud_rate).unwrap_or(115_200),
            buffer_size: 4096,
        },
        services: vec![
            ServiceStatus {
                id: "graph".to_string(),
                name: "Engineering Graph Runtime".to_string(),
                status: "online".to_string(),
            },
            ServiceStatus {
                id: "schematic".to_string(),
                name: "Schematic Computation Core".to_string(),
                status: "online".to_string(),
            },
            ServiceStatus {
                id: "pcb".to_string(),
                name: "PCB Computational Core".to_string(),
                status: "online".to_string(),
            },
            ServiceStatus {
                id: "persistence".to_string(),
                name: "Serialization Layer".to_string(),
                status: "online".to_string(),
            },
            ServiceStatus {
                id: "telemetry".to_string(),
                name: "Telemetry Acquisition Engine".to_string(),
                status: "online".to_string(),
            },
            ServiceStatus {
                id: "firmware".to_string(),
                name: "Firmware Build + Flash Pipeline".to_string(),
                status: "online".to_string(),
            },
            ServiceStatus {
                id: "mqtt".to_string(),
                name: "MQTT Execution Runtime".to_string(),
                status: "online".to_string(),
            },
        ],
    }))
}

#[tauri::command]
async fn list_workspace_templates() -> Result<IPCResponse<Vec<WorkspaceTemplate>>, String> {
    Ok(success_response(vec![
        WorkspaceTemplate {
            id: "systems-lab".to_string(),
            name: "Systems Lab".to_string(),
            description: "Cross-domain control room for firmware, telemetry, and digital twin operations.".to_string(),
            modules: vec!["telemetry", "firmware", "digitalTwin", "copilot", "iot"]
                .into_iter()
                .map(String::from)
                .collect(),
        },
        WorkspaceTemplate {
            id: "pcb-lab".to_string(),
            name: "Electronics Lab".to_string(),
            description: "Schematic capture, PCB planning, and embedded bring-up environment.".to_string(),
            modules: vec!["eda", "firmware", "telemetry", "copilot"]
                .into_iter()
                .map(String::from)
                .collect(),
        },
    ]))
}

fn main() {
    let shared_telemetry = Arc::new(Mutex::new(nexus_engineering_core::TelemetryIngestEngine::default()));
    let serial_runtime = Arc::new(SerialRuntimeManager::new(Arc::clone(&shared_telemetry)));
    let mqtt_runtime = Arc::new(MQTTExecutionRuntime::new(shared_telemetry));

    tauri::Builder::default()
        .manage(AppState {
            state: Mutex::new(SimulationState {
                tick: 0,
                temperature: 24.5,
                core_load: 0.0,
                active_nodes: 0,
                is_running: false,
            }),
            circuit: Mutex::new(None),
            runtime: Arc::new(EngineeringRuntime::new()),
            serial_runtime: Arc::clone(&serial_runtime),
            oscilloscope: Arc::new(OscilloscopeRuntime::default()),
            firmware_build: Mutex::new(FirmwareBuildRuntime::default()),
            flash_pipeline: FlashExecutionPipeline,
            toolchains: ToolchainManager,
            execution: RuntimeExecutionManager::default(),
            mqtt_runtime,
            semantic_index: ContextRetrievalPipeline::default(),
        })
        .setup(move |app| {
            let app_handle = app.handle().clone();
            let mut receiver = serial_runtime.subscribe_telemetry();
            let telemetry_runtime = Arc::clone(&serial_runtime);
            tauri::async_runtime::spawn(async move {
                while let Ok(frame) = receiver.recv().await {
                    let snapshot = telemetry_runtime.telemetry_snapshot().await;
                    let _ = emit_telemetry_frame(&app_handle, "serial-ingest", frame, snapshot).await;
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_simulation_state,
            start_simulation,
            stop_simulation,
            execute_terminal_command,
            load_circuit,
            run_dc_analysis,
            run_transient_analysis,
            load_runtime_project,
            get_runtime_snapshot,
            run_runtime_erc,
            run_runtime_drc,
            update_schematic_pin_net,
            update_pcb_trace,
            export_runtime_project,
            apply_runtime_transaction,
            undo_runtime_transaction,
            redo_runtime_transaction,
            get_runtime_selection,
            set_runtime_selection,
            save_runtime_project,
            load_runtime_project_from_file,
            list_runtime_events,
            get_local_ai_status,
            run_engineering_copilot,
            analyze_telemetry_intelligence,
            get_engineering_knowledge_graph,
            analyze_simulation_intelligence,
            analyze_digital_twin_intelligence,
            get_ai_route_advice,
            index_engineering_semantics,
            search_engineering_semantics,
            execute_engineering_agent,
            generate_bom,
            generate_manufacturing_archive,
            export_runtime_netlist,
            export_runtime_edif,
            export_runtime_ipc2581_summary,
            analyze_runtime_constraints,
            analyze_runtime_signal_integrity,
            refill_runtime_copper,
            route_runtime_interactive,
            route_runtime_differential_pair,
            get_runtime_hierarchical_graph,
            list_hardware_devices,
            write_recovery_snapshot,
            inspect_recovery_snapshots,
            inspect_plugin_runtime,
            profile_runtime_performance,
            optimize_render_batches,
            validate_runtime_command,
            inspect_release_builds,
            collect_runtime_diagnostics,
            rebalance_worker_runtime,
            connect_serial_device,
            disconnect_serial_device,
            send_serial_line,
            get_telemetry_snapshot,
            capture_oscilloscope,
            list_firmware_toolchains,
            build_firmware,
            flash_firmware,
            get_runtime_tasks,
            get_mqtt_tooling,
            subscribe_mqtt,
            unsubscribe_mqtt,
            publish_mqtt,
            list_iot_nodes,
            get_system_snapshot,
            list_workspace_templates
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
