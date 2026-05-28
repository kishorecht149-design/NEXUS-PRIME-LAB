use serde::{Deserialize, Serialize};
use std::collections::VecDeque;
use std::sync::Arc;
use tokio::sync::{broadcast, Mutex, RwLock};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum RuntimeEvent {
    GraphUpdated { revision: u64, recomputed_nodes: Vec<String> },
    SchematicResolved { net_count: usize, violation_count: usize },
    PcbValidated { violation_count: usize, unrouted_net_count: usize },
    SnapshotPersisted { revision: u64 },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeEventRecord {
    pub sequence: u64,
    pub event: RuntimeEvent,
}

#[derive(Debug, Clone)]
pub struct GraphEventBus {
    sender: broadcast::Sender<RuntimeEventRecord>,
}

impl Default for GraphEventBus {
    fn default() -> Self {
        let (sender, _) = broadcast::channel(256);
        Self { sender }
    }
}

impl GraphEventBus {
    pub fn emit(&self, record: RuntimeEventRecord) {
        let _ = self.sender.send(record);
    }
}

pub type RuntimeEventBus = GraphEventBus;

#[derive(Debug, Clone, Default)]
pub struct EventScheduler {
    queue: Arc<Mutex<VecDeque<String>>>,
}

impl EventScheduler {
    pub async fn enqueue(&self, item: String) {
        self.queue.lock().await.push_back(item);
    }

    pub async fn drain_batch(&self, max: usize) -> Vec<String> {
        let mut queue = self.queue.lock().await;
        let mut batch = Vec::new();
        while batch.len() < max {
            match queue.pop_front() {
                Some(item) => batch.push(item),
                None => break,
            }
        }
        batch
    }
}

#[derive(Debug, Clone, Default)]
pub struct IncrementalUpdateQueue {
    queue: Arc<Mutex<VecDeque<String>>>,
}

impl IncrementalUpdateQueue {
    pub async fn push_many(&self, items: Vec<String>) {
        let mut queue = self.queue.lock().await;
        for item in items {
            queue.push_back(item);
        }
    }

    pub async fn pop_all(&self) -> Vec<String> {
        let mut queue = self.queue.lock().await;
        queue.drain(..).collect()
    }
}

#[derive(Debug, Clone, Default)]
pub struct RuntimeStateManager {
    sequence: Arc<RwLock<u64>>,
}

impl RuntimeStateManager {
    pub async fn next_sequence(&self) -> u64 {
        let mut sequence = self.sequence.write().await;
        *sequence += 1;
        *sequence
    }
}

#[derive(Debug, Clone, Default)]
pub struct AsyncComputationPipeline {
    pub scheduler: EventScheduler,
    pub queue: IncrementalUpdateQueue,
}

impl AsyncComputationPipeline {
    pub async fn stage_dirty_nodes(&self, nodes: Vec<String>) {
        self.queue.push_many(nodes).await;
    }
}
