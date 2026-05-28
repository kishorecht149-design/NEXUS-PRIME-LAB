use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::sync::Arc;
use tokio::sync::RwLock;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum WorkerKind {
    Simulation,
    Fft,
    Telemetry,
    Geometry,
    Firmware,
    Mqtt,
    Hardware,
    Ai,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum RuntimeTaskStatus {
    Idle,
    Running,
    Completed,
    Failed,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeTaskProfile {
    pub id: String,
    pub worker: WorkerKind,
    pub status: RuntimeTaskStatus,
    pub started_at_unix_ms: u64,
    pub finished_at_unix_ms: Option<u64>,
    pub last_message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeTaskProfiler {
    pub tasks: Vec<RuntimeTaskProfile>,
}

#[derive(Debug, Clone, Default)]
pub struct WorkerExecutionGraph {
    tasks: Arc<RwLock<BTreeMap<String, RuntimeTaskProfile>>>,
}

impl WorkerExecutionGraph {
    pub async fn upsert(&self, profile: RuntimeTaskProfile) {
        self.tasks.write().await.insert(profile.id.clone(), profile);
    }

    pub async fn snapshot(&self) -> RuntimeTaskProfiler {
        RuntimeTaskProfiler {
            tasks: self.tasks.read().await.values().cloned().collect(),
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct BackgroundRuntimePool {
    graph: WorkerExecutionGraph,
}

impl BackgroundRuntimePool {
    pub async fn mark_started(&self, id: &str, worker: WorkerKind, message: Option<String>) {
        self.graph
            .upsert(RuntimeTaskProfile {
                id: id.to_string(),
                worker,
                status: RuntimeTaskStatus::Running,
                started_at_unix_ms: now_unix_ms(),
                finished_at_unix_ms: None,
                last_message: message,
            })
            .await;
    }

    pub async fn mark_finished(&self, id: &str, status: RuntimeTaskStatus, message: Option<String>) {
        let mut tasks = self.graph.tasks.write().await;
        if let Some(existing) = tasks.get_mut(id) {
            existing.status = status;
            existing.finished_at_unix_ms = Some(now_unix_ms());
            existing.last_message = message;
        }
    }

    pub async fn snapshot(&self) -> RuntimeTaskProfiler {
        self.graph.snapshot().await
    }
}

#[derive(Debug, Clone, Default)]
pub struct WorkerTaskScheduler {
    pool: BackgroundRuntimePool,
}

impl WorkerTaskScheduler {
    pub async fn start_task(&self, id: &str, worker: WorkerKind, message: Option<String>) {
        self.pool.mark_started(id, worker, message).await;
    }

    pub async fn finish_task(&self, id: &str, status: RuntimeTaskStatus, message: Option<String>) {
        self.pool.mark_finished(id, status, message).await;
    }

    pub async fn snapshot(&self) -> RuntimeTaskProfiler {
        self.pool.snapshot().await
    }
}

#[derive(Debug, Clone, Default)]
pub struct AsyncPipelineCoordinator {
    scheduler: WorkerTaskScheduler,
}

impl AsyncPipelineCoordinator {
    pub async fn begin(&self, id: &str, worker: WorkerKind, message: Option<String>) {
        self.scheduler.start_task(id, worker, message).await;
    }

    pub async fn complete(&self, id: &str, message: Option<String>) {
        self.scheduler
            .finish_task(id, RuntimeTaskStatus::Completed, message)
            .await;
    }

    pub async fn fail(&self, id: &str, message: Option<String>) {
        self.scheduler
            .finish_task(id, RuntimeTaskStatus::Failed, message)
            .await;
    }

    pub async fn snapshot(&self) -> RuntimeTaskProfiler {
        self.scheduler.snapshot().await
    }
}

#[derive(Debug, Clone, Default)]
pub struct RuntimeLifecycleCoordinator {
    coordinator: AsyncPipelineCoordinator,
}

impl RuntimeLifecycleCoordinator {
    pub async fn activate(&self, id: &str, worker: WorkerKind, message: Option<String>) {
        self.coordinator.begin(id, worker, message).await;
    }

    pub async fn complete(&self, id: &str, message: Option<String>) {
        self.coordinator.complete(id, message).await;
    }

    pub async fn fail(&self, id: &str, message: Option<String>) {
        self.coordinator.fail(id, message).await;
    }

    pub async fn snapshot(&self) -> RuntimeTaskProfiler {
        self.coordinator.snapshot().await
    }
}

#[derive(Debug, Clone, Default)]
pub struct RuntimeExecutionManager {
    lifecycle: RuntimeLifecycleCoordinator,
}

impl RuntimeExecutionManager {
    pub async fn task_started(&self, id: &str, worker: WorkerKind, message: Option<String>) {
        self.lifecycle.activate(id, worker, message).await;
    }

    pub async fn task_completed(&self, id: &str, message: Option<String>) {
        self.lifecycle.complete(id, message).await;
    }

    pub async fn task_failed(&self, id: &str, message: Option<String>) {
        self.lifecycle.fail(id, message).await;
    }

    pub async fn snapshot(&self) -> RuntimeTaskProfiler {
        self.lifecycle.snapshot().await
    }
}

fn now_unix_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_millis() as u64)
        .unwrap_or(0)
}
