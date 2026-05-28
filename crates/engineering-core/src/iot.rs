use crate::telemetry::{TelemetryFrame, TelemetryIngestEngine, TelemetrySnapshot};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::sync::Arc;
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;
use tokio::sync::{Mutex, RwLock};
use tokio::task::JoinHandle;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MQTTConnectionConfig {
    pub broker_host: String,
    pub broker_port: u16,
    pub topic: String,
    pub client_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IoTNodeDescriptor {
    pub id: String,
    pub topic: String,
    pub online: bool,
    pub last_seen_unix_ms: u64,
    pub metadata: BTreeMap<String, String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct MqttToolingStatus {
    pub mosquitto_pub: bool,
    pub mosquitto_sub: bool,
}

#[derive(Debug, Clone, Default)]
pub struct IoTNodeRegistry {
    nodes: Arc<RwLock<BTreeMap<String, IoTNodeDescriptor>>>,
}

impl IoTNodeRegistry {
    pub async fn upsert(&self, descriptor: IoTNodeDescriptor) {
        self.nodes.write().await.insert(descriptor.id.clone(), descriptor);
    }

    pub async fn list(&self) -> Vec<IoTNodeDescriptor> {
        self.nodes.read().await.values().cloned().collect()
    }
}

#[derive(Debug, Clone, Default)]
pub struct DistributedTelemetryPipeline {
    telemetry: Arc<Mutex<TelemetryIngestEngine>>,
    nodes: IoTNodeRegistry,
}

impl DistributedTelemetryPipeline {
    pub fn new(telemetry: Arc<Mutex<TelemetryIngestEngine>>) -> Self {
        Self {
            telemetry,
            nodes: IoTNodeRegistry::default(),
        }
    }

    pub async fn ingest_message(&self, topic: &str, payload: &str) -> TelemetryFrame {
        self.nodes
            .upsert(IoTNodeDescriptor {
                id: topic.to_string(),
                topic: topic.to_string(),
                online: true,
                last_seen_unix_ms: now_unix_ms(),
                metadata: BTreeMap::from([("transport".to_string(), "mqtt".to_string())]),
            })
            .await;
        self.telemetry
            .lock()
            .await
            .ingest_line(payload, now_unix_ms())
    }

    pub async fn snapshot(&self) -> TelemetrySnapshot {
        self.telemetry.lock().await.snapshot()
    }

    pub async fn nodes(&self) -> Vec<IoTNodeDescriptor> {
        self.nodes.list().await
    }
}

#[derive(Debug, Default)]
pub struct MQTTExecutionRuntime {
    pipeline: DistributedTelemetryPipeline,
    subscribers: Arc<Mutex<BTreeMap<String, JoinHandle<()>>>>,
}

impl MQTTExecutionRuntime {
    pub fn new(telemetry: Arc<Mutex<TelemetryIngestEngine>>) -> Self {
        Self {
            pipeline: DistributedTelemetryPipeline::new(telemetry),
            subscribers: Arc::new(Mutex::new(BTreeMap::new())),
        }
    }

    pub async fn tooling(&self) -> MqttToolingStatus {
        MqttToolingStatus {
            mosquitto_pub: command_exists("mosquitto_pub").await,
            mosquitto_sub: command_exists("mosquitto_sub").await,
        }
    }

    pub async fn subscribe(&self, config: MQTTConnectionConfig) -> Result<(), String> {
        let key = format!("{}:{}:{}", config.broker_host, config.broker_port, config.topic);
        if self.subscribers.lock().await.contains_key(&key) {
            return Ok(());
        }

        let pipeline = self.pipeline.clone();
        let handle = tokio::spawn(async move {
            let mut child = match Command::new("mosquitto_sub")
                .args([
                    "-h",
                    &config.broker_host,
                    "-p",
                    &config.broker_port.to_string(),
                    "-t",
                    &config.topic,
                    "-i",
                    &config.client_id,
                    "-v",
                ])
                .stdout(std::process::Stdio::piped())
                .spawn()
            {
                Ok(child) => child,
                Err(_) => return,
            };

            let Some(stdout) = child.stdout.take() else {
                let _ = child.wait().await;
                return;
            };

            let mut lines = BufReader::new(stdout).lines();
            while let Ok(Some(line)) = lines.next_line().await {
                let (topic, payload) = match line.split_once(' ') {
                    Some(pair) => pair,
                    None => continue,
                };
                let _ = pipeline.ingest_message(topic, payload).await;
            }
            let _ = child.wait().await;
        });

        self.subscribers.lock().await.insert(key, handle);
        Ok(())
    }

    pub async fn unsubscribe(&self, config: MQTTConnectionConfig) {
        let key = format!("{}:{}:{}", config.broker_host, config.broker_port, config.topic);
        if let Some(handle) = self.subscribers.lock().await.remove(&key) {
            handle.abort();
        }
    }

    pub async fn publish(&self, config: MQTTConnectionConfig, payload: String) -> Result<(), String> {
        let status = Command::new("mosquitto_pub")
            .args([
                "-h",
                &config.broker_host,
                "-p",
                &config.broker_port.to_string(),
                "-t",
                &config.topic,
                "-i",
                &config.client_id,
                "-m",
                &payload,
            ])
            .status()
            .await
            .map_err(|error| error.to_string())?;

        if status.success() {
            Ok(())
        } else {
            Err(format!("MQTT publish failed for topic {}", config.topic))
        }
    }

    pub async fn telemetry_snapshot(&self) -> TelemetrySnapshot {
        self.pipeline.snapshot().await
    }

    pub async fn nodes(&self) -> Vec<IoTNodeDescriptor> {
        self.pipeline.nodes().await
    }
}

async fn command_exists(program: &str) -> bool {
    let status = Command::new("sh")
        .arg("-lc")
        .arg(format!("command -v {program} >/dev/null 2>&1"))
        .status()
        .await;
    matches!(status, Ok(status) if status.success())
}

fn now_unix_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_millis() as u64)
        .unwrap_or(0)
}
