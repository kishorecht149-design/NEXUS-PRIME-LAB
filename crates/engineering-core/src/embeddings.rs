use serde::{Deserialize, Serialize};
use std::cmp::Ordering;
use std::collections::BTreeMap;
use std::sync::Arc;
use tokio::sync::RwLock;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EmbeddingRecord {
    pub id: String,
    pub text: String,
    pub embedding: Vec<f32>,
    pub metadata: BTreeMap<String, String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SemanticSearchResult {
    pub id: String,
    pub score: f32,
    pub text: String,
    pub metadata: BTreeMap<String, String>,
}

#[derive(Debug, Clone, Default)]
pub struct LocalEmbeddingRuntime;

impl LocalEmbeddingRuntime {
    pub fn embed(&self, text: &str) -> Vec<f32> {
        let mut vector = vec![0.0f32; 128];
        for token in text.split_whitespace() {
            let index = stable_hash(token) % vector.len();
            vector[index] += 1.0;
        }
        normalize(vector)
    }
}

#[derive(Debug, Clone, Default)]
pub struct EngineeringVectorStore {
    entries: Arc<RwLock<BTreeMap<String, EmbeddingRecord>>>,
}

impl EngineeringVectorStore {
    pub async fn upsert(&self, record: EmbeddingRecord) {
        self.entries.write().await.insert(record.id.clone(), record);
    }

    pub async fn search(&self, query: &[f32], limit: usize) -> Vec<SemanticSearchResult> {
        let entries = self.entries.read().await;
        let mut results = entries
            .values()
            .map(|entry| SemanticSearchResult {
                id: entry.id.clone(),
                score: cosine_similarity(query, &entry.embedding),
                text: entry.text.clone(),
                metadata: entry.metadata.clone(),
            })
            .collect::<Vec<_>>();
        results.sort_by(|left, right| right.score.partial_cmp(&left.score).unwrap_or(Ordering::Equal));
        results.truncate(limit);
        results
    }
}

#[derive(Debug, Clone, Default)]
pub struct ContextRetrievalPipeline {
    embedder: LocalEmbeddingRuntime,
    store: EngineeringVectorStore,
}

impl ContextRetrievalPipeline {
    pub async fn index_text(
        &self,
        id: String,
        text: String,
        metadata: BTreeMap<String, String>,
    ) {
        let embedding = self.embedder.embed(&text);
        self.store
            .upsert(EmbeddingRecord {
                id,
                text,
                embedding,
                metadata,
            })
            .await;
    }

    pub async fn search(&self, query: &str, limit: usize) -> Vec<SemanticSearchResult> {
        let embedding = self.embedder.embed(query);
        self.store.search(&embedding, limit).await
    }
}

fn stable_hash(value: &str) -> usize {
    value
        .bytes()
        .fold(0usize, |acc, byte| acc.wrapping_mul(16777619) ^ byte as usize)
}

fn normalize(mut vector: Vec<f32>) -> Vec<f32> {
    let norm = vector.iter().map(|value| value * value).sum::<f32>().sqrt();
    if norm > 0.0 {
        for value in &mut vector {
            *value /= norm;
        }
    }
    vector
}

fn cosine_similarity(left: &[f32], right: &[f32]) -> f32 {
    left.iter()
        .zip(right.iter())
        .map(|(a, b)| a * b)
        .sum::<f32>()
}
