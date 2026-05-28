use crate::execution::{RuntimeTaskProfiler, WorkerKind};
use crate::persistence::{EngineeringProjectDocument, ProjectSerializer};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};
use std::path::{Path, PathBuf};
use tokio::fs;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct RecoverySnapshot {
    pub revision: u64,
    pub created_at_unix_ms: u64,
    pub project_path: String,
    pub valid: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct RecoveryStatus {
    pub snapshots: Vec<RecoverySnapshot>,
    pub latest_valid_snapshot: Option<RecoverySnapshot>,
}

#[derive(Debug, Clone, Default)]
pub struct SnapshotIntegrityValidator;

impl SnapshotIntegrityValidator {
    pub fn validate_payload(&self, payload: &str) -> bool {
        ProjectSerializer::deserialize(payload).is_ok()
    }

    pub fn validate_document(&self, document: &EngineeringProjectDocument) -> bool {
        !document.schematic.sheets.is_empty() && document.version > 0
    }
}

#[derive(Debug, Clone, Default)]
pub struct AtomicProjectWrites;

impl AtomicProjectWrites {
    pub async fn write_atomic(&self, path: &Path, payload: &str) -> Result<(), String> {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).await.map_err(|error| error.to_string())?;
        }
        let temp_path = path.with_extension("tmp");
        fs::write(&temp_path, payload)
            .await
            .map_err(|error| error.to_string())?;
        fs::rename(&temp_path, path)
            .await
            .map_err(|error| error.to_string())
    }
}

#[derive(Debug, Clone, Default)]
pub struct TransactionSafePersistence {
    writer: AtomicProjectWrites,
    validator: SnapshotIntegrityValidator,
}

impl TransactionSafePersistence {
    pub async fn save_project(
        &self,
        path: &Path,
        document: &EngineeringProjectDocument,
    ) -> Result<RecoverySnapshot, String> {
        if !self.validator.validate_document(document) {
            return Err("Project failed integrity validation".to_string());
        }
        let payload = ProjectSerializer::serialize(document).map_err(|error| error.to_string())?;
        self.writer.write_atomic(path, &payload).await?;
        Ok(RecoverySnapshot {
            revision: document.graph.revision,
            created_at_unix_ms: now_unix_ms(),
            project_path: path.display().to_string(),
            valid: true,
        })
    }
}

#[derive(Debug, Clone, Default)]
pub struct CrashRecoveryRuntime {
    persistence: TransactionSafePersistence,
}

impl CrashRecoveryRuntime {
    pub async fn write_recovery_snapshot(
        &self,
        directory: &Path,
        document: &EngineeringProjectDocument,
    ) -> Result<RecoverySnapshot, String> {
        fs::create_dir_all(directory)
            .await
            .map_err(|error| error.to_string())?;
        let path = directory.join(format!("recovery-r{}.nexus.json", document.graph.revision));
        self.persistence.save_project(&path, document).await
    }
}

#[derive(Debug, Clone, Default)]
pub struct SessionRestoreEngine {
    validator: SnapshotIntegrityValidator,
}

impl SessionRestoreEngine {
    pub async fn inspect(&self, directory: &Path) -> RecoveryStatus {
        let mut snapshots = Vec::new();
        let Ok(mut entries) = fs::read_dir(directory).await else {
            return RecoveryStatus::default();
        };
        while let Ok(Some(entry)) = entries.next_entry().await {
            let path = entry.path();
            if path.extension().and_then(|value| value.to_str()) != Some("json") {
                continue;
            }
            let payload = fs::read_to_string(&path).await.unwrap_or_default();
            let valid = self.validator.validate_payload(&payload);
            let revision = ProjectSerializer::deserialize(&payload)
                .map(|document| document.graph.revision)
                .unwrap_or_default();
            snapshots.push(RecoverySnapshot {
                revision,
                created_at_unix_ms: 0,
                project_path: path.display().to_string(),
                valid,
            });
        }
        snapshots.sort_by_key(|snapshot| snapshot.revision);
        let latest_valid_snapshot = snapshots.iter().rev().find(|snapshot| snapshot.valid).cloned();
        RecoveryStatus {
            snapshots,
            latest_valid_snapshot,
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct IncrementalAutosavePipeline {
    recovery: CrashRecoveryRuntime,
}

impl IncrementalAutosavePipeline {
    pub async fn autosave(
        &self,
        directory: &Path,
        document: &EngineeringProjectDocument,
    ) -> Result<RecoverySnapshot, String> {
        self.recovery.write_recovery_snapshot(directory, document).await
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PluginManifest {
    pub id: String,
    pub name: String,
    pub version: String,
    pub entry: String,
    pub capabilities: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct PluginRuntimeStatus {
    pub plugins: Vec<PluginManifest>,
    pub rejected: Vec<String>,
}

#[derive(Debug, Clone, Default)]
pub struct PluginCapabilityRegistry {
    allowed: BTreeSet<String>,
}

impl PluginCapabilityRegistry {
    pub fn engineering_default() -> Self {
        Self {
            allowed: [
                "readProject",
                "readTelemetry",
                "runAnalysis",
                "renderPanel",
                "requestMutation",
            ]
            .into_iter()
            .map(String::from)
            .collect(),
        }
    }

    pub fn allows(&self, capability: &str) -> bool {
        self.allowed.contains(capability)
    }
}

#[derive(Debug, Clone, Default)]
pub struct ExtensionSandbox {
    capabilities: PluginCapabilityRegistry,
}

impl ExtensionSandbox {
    pub fn new() -> Self {
        Self {
            capabilities: PluginCapabilityRegistry::engineering_default(),
        }
    }

    pub fn validate(&self, manifest: &PluginManifest) -> Result<(), String> {
        for capability in &manifest.capabilities {
            if !self.capabilities.allows(capability) {
                return Err(format!("{} requests forbidden capability {}", manifest.id, capability));
            }
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Default)]
pub struct RuntimePluginLoader {
    sandbox: ExtensionSandbox,
}

impl RuntimePluginLoader {
    pub async fn scan(&self, directory: &Path) -> PluginRuntimeStatus {
        let mut plugins = Vec::new();
        let mut rejected = Vec::new();
        let Ok(mut entries) = fs::read_dir(directory).await else {
            return PluginRuntimeStatus::default();
        };
        while let Ok(Some(entry)) = entries.next_entry().await {
            let path = entry.path().join("plugin.json");
            let Ok(payload) = fs::read_to_string(&path).await else {
                continue;
            };
            match serde_json::from_str::<PluginManifest>(&payload) {
                Ok(manifest) => match self.sandbox.validate(&manifest) {
                    Ok(()) => plugins.push(manifest),
                    Err(error) => rejected.push(error),
                },
                Err(error) => rejected.push(format!("{}: {}", path.display(), error)),
            }
        }
        PluginRuntimeStatus { plugins, rejected }
    }
}

#[derive(Debug, Clone, Default)]
pub struct NexusPluginRuntime {
    loader: RuntimePluginLoader,
}

impl NexusPluginRuntime {
    pub async fn status(&self, directory: &Path) -> PluginRuntimeStatus {
        self.loader.scan(directory).await
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct RuntimePerformanceSnapshot {
    pub active_tasks: usize,
    pub failed_tasks: usize,
    pub estimated_memory_pressure: f64,
    pub worker_utilization: BTreeMap<String, usize>,
}

#[derive(Debug, Clone, Default)]
pub struct RuntimeProfiler;

impl RuntimeProfiler {
    pub fn profile(&self, tasks: &RuntimeTaskProfiler) -> RuntimePerformanceSnapshot {
        let mut worker_utilization = BTreeMap::<String, usize>::new();
        let mut active_tasks = 0usize;
        let mut failed_tasks = 0usize;
        for task in &tasks.tasks {
            *worker_utilization
                .entry(format!("{:?}", task.worker))
                .or_insert(0) += 1;
            match task.status {
                crate::execution::RuntimeTaskStatus::Running => active_tasks += 1,
                crate::execution::RuntimeTaskStatus::Failed => failed_tasks += 1,
                _ => {}
            }
        }
        RuntimePerformanceSnapshot {
            active_tasks,
            failed_tasks,
            estimated_memory_pressure: (tasks.tasks.len() as f64 / 1024.0).min(1.0),
            worker_utilization,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct RenderOptimizationReport {
    pub batch_count: usize,
    pub virtualized_entities: usize,
    pub streaming_chunks: usize,
}

#[derive(Debug, Clone, Default)]
pub struct RenderBatchOptimizer;

impl RenderBatchOptimizer {
    pub fn optimize(&self, entity_count: usize) -> RenderOptimizationReport {
        RenderOptimizationReport {
            batch_count: entity_count.div_ceil(512),
            virtualized_entities: entity_count.saturating_sub(2_000),
            streaming_chunks: entity_count.div_ceil(2048),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeSecurityReport {
    pub allowed: bool,
    pub reason: String,
}

#[derive(Debug, Clone, Default)]
pub struct RuntimeSecurityManager;

impl RuntimeSecurityManager {
    pub fn validate_shell_command(&self, command: &str) -> RuntimeSecurityReport {
        let blocked = ["rm -rf", "mkfs", "shutdown", "reboot", "dd if=", ":(){", "chmod -R 777"];
        if blocked.iter().any(|needle| command.contains(needle)) {
            return RuntimeSecurityReport {
                allowed: false,
                reason: "Command violates workstation safety policy".to_string(),
            };
        }
        RuntimeSecurityReport {
            allowed: true,
            reason: "Command accepted by runtime policy".to_string(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ReleaseBuildStatus {
    pub version: String,
    pub macos_dmg: bool,
    pub windows_msi: bool,
    pub linux_app_image: bool,
    pub updater_ready: bool,
}

#[derive(Debug, Clone, Default)]
pub struct ReleaseBuildCoordinator;

impl ReleaseBuildCoordinator {
    pub fn inspect(&self, version: &str, bundle_root: &Path) -> ReleaseBuildStatus {
        ReleaseBuildStatus {
            version: version.to_string(),
            macos_dmg: bundle_root.join("dmg").exists(),
            windows_msi: bundle_root.join("msi").exists() || bundle_root.join("nsis").exists(),
            linux_app_image: bundle_root.join("appimage").exists(),
            updater_ready: bundle_root.join("latest.json").exists(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeDiagnosticsReport {
    pub generated_at_unix_ms: u64,
    pub recovery: RecoveryStatus,
    pub plugins: PluginRuntimeStatus,
    pub performance: RuntimePerformanceSnapshot,
    pub release: ReleaseBuildStatus,
}

#[derive(Debug, Clone, Default)]
pub struct RuntimeDiagnosticsCenter;

impl RuntimeDiagnosticsCenter {
    pub async fn collect(
        &self,
        recovery_dir: &Path,
        plugin_dir: &Path,
        bundle_root: &Path,
        version: &str,
        tasks: &RuntimeTaskProfiler,
    ) -> RuntimeDiagnosticsReport {
        RuntimeDiagnosticsReport {
            generated_at_unix_ms: now_unix_ms(),
            recovery: SessionRestoreEngine::default().inspect(recovery_dir).await,
            plugins: NexusPluginRuntime::default().status(plugin_dir).await,
            performance: RuntimeProfiler.profile(tasks),
            release: ReleaseBuildCoordinator.inspect(version, bundle_root),
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct WorkerLifecycleManager;

impl WorkerLifecycleManager {
    pub fn rebalance_plan(&self, tasks: &RuntimeTaskProfiler) -> BTreeMap<String, usize> {
        let mut plan = BTreeMap::new();
        for worker in [
            WorkerKind::Simulation,
            WorkerKind::Fft,
            WorkerKind::Telemetry,
            WorkerKind::Geometry,
            WorkerKind::Firmware,
            WorkerKind::Mqtt,
            WorkerKind::Hardware,
            WorkerKind::Ai,
        ] {
            plan.insert(format!("{worker:?}"), 0);
        }
        for task in &tasks.tasks {
            *plan.entry(format!("{:?}", task.worker)).or_insert(0) += 1;
        }
        plan
    }
}

pub fn default_nexus_state_root() -> PathBuf {
    PathBuf::from("/Users/kishore/Documents/Celeby/Nexus/.nexus")
}

fn now_unix_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_millis() as u64)
        .unwrap_or(0)
}
