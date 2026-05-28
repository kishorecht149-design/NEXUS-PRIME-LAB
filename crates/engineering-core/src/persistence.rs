use crate::graph::DependencyGraph;
use crate::pcb::PCBProject;
use crate::schematic::SchematicGraph;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum EngineeringFileFormat {
    JsonV1,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeSnapshot {
    pub revision: u64,
    pub graph_revision: u64,
    pub dirty_node_count: usize,
    pub schematic_net_count: usize,
    pub erc_violation_count: usize,
    pub drc_violation_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EngineeringProjectDocument {
    pub version: u32,
    pub format: EngineeringFileFormat,
    pub metadata: BTreeMap<String, String>,
    pub graph: DependencyGraph,
    pub schematic: SchematicGraph,
    pub pcb: PCBProject,
}

#[derive(Debug, Clone, Default)]
pub struct ProjectSerializer;

impl ProjectSerializer {
    pub fn serialize(document: &EngineeringProjectDocument) -> Result<String, serde_json::Error> {
        serde_json::to_string_pretty(document)
    }

    pub fn deserialize(payload: &str) -> Result<EngineeringProjectDocument, serde_json::Error> {
        serde_json::from_str(payload)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeStateSnapshot {
    pub revision: u64,
    pub saved_at_unix_ms: u64,
    pub system_metadata: BTreeMap<String, String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VersionedEngineeringArchive {
    pub schema_version: u32,
    pub project: EngineeringProjectDocument,
    pub runtime: RuntimeStateSnapshot,
}

#[derive(Debug, Clone, Default)]
pub struct RuntimeProjectSerializer;

impl RuntimeProjectSerializer {
    pub fn serialize_archive(
        archive: &VersionedEngineeringArchive,
    ) -> Result<String, serde_json::Error> {
        serde_json::to_string(archive)
    }

    pub fn deserialize_archive(
        payload: &str,
    ) -> Result<VersionedEngineeringArchive, serde_json::Error> {
        serde_json::from_str(payload)
    }
}

#[derive(Debug, Clone, Default)]
pub struct SnapshotCompressor;

impl SnapshotCompressor {
    pub fn compress(payload: &str) -> String {
        payload.chars().filter(|character| !character.is_whitespace()).collect()
    }

    pub fn decompress(payload: &str) -> String {
        payload.to_string()
    }
}

#[derive(Debug, Clone, Default)]
pub struct IncrementalPersistenceLayer {
    last_saved_revision: std::sync::Arc<tokio::sync::RwLock<u64>>,
}

impl IncrementalPersistenceLayer {
    pub async fn should_persist(&self, revision: u64) -> bool {
        *self.last_saved_revision.read().await != revision
    }

    pub async fn mark_persisted(&self, revision: u64) {
        *self.last_saved_revision.write().await = revision;
    }
}

#[derive(Debug, Clone, Default)]
pub struct IncrementalSaveSystem {
    compressor: SnapshotCompressor,
}

impl IncrementalSaveSystem {
    pub fn persist_archive(
        &self,
        archive: &VersionedEngineeringArchive,
    ) -> Result<String, serde_json::Error> {
        let payload = RuntimeProjectSerializer::serialize_archive(archive)?;
        let _ = &self.compressor;
        Ok(SnapshotCompressor::compress(&payload))
    }
}
