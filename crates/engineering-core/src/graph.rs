use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};
use std::sync::Arc;
use tokio::sync::RwLock;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, PartialOrd, Ord)]
pub enum GraphNodeKind {
    SchematicComponent,
    SchematicNet,
    PcbTrace,
    PcbVia,
    PcbZone,
    DerivedMetric,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, PartialOrd, Ord)]
pub enum DependencyKind {
    Connectivity,
    Geometry,
    Validation,
    Derived,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GraphNode {
    pub id: String,
    pub kind: GraphNodeKind,
    pub revision: u64,
    pub dirty: bool,
    pub metadata: BTreeMap<String, String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GraphEdge {
    pub id: String,
    pub from: String,
    pub to: String,
    pub kind: DependencyKind,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct DependencyGraph {
    pub revision: u64,
    pub nodes: BTreeMap<String, GraphNode>,
    pub edges: BTreeMap<String, GraphEdge>,
    pub outgoing: BTreeMap<String, BTreeSet<String>>,
    pub incoming: BTreeMap<String, BTreeSet<String>>,
}

impl DependencyGraph {
    pub fn upsert_node(&mut self, mut node: GraphNode) {
        self.revision += 1;
        node.revision = self.revision;
        self.nodes.insert(node.id.clone(), node);
    }

    pub fn add_edge(&mut self, edge: GraphEdge) {
        self.revision += 1;
        self.outgoing
            .entry(edge.from.clone())
            .or_default()
            .insert(edge.to.clone());
        self.incoming
            .entry(edge.to.clone())
            .or_default()
            .insert(edge.from.clone());
        self.edges.insert(edge.id.clone(), edge);
    }

    pub fn mark_dirty(&mut self, node_id: &str) -> Vec<String> {
        let mut dirtied = BTreeSet::new();
        if let Some(node) = self.nodes.get_mut(node_id) {
            node.dirty = true;
            dirtied.insert(node.id.clone());
        }

        let mut frontier = vec![node_id.to_string()];
        while let Some(current) = frontier.pop() {
            let dependents = self.outgoing.get(&current).cloned().unwrap_or_default();
            for dependent in dependents {
                if dirtied.insert(dependent.clone()) {
                    if let Some(node) = self.nodes.get_mut(&dependent) {
                        node.dirty = true;
                    }
                    frontier.push(dependent);
                }
            }
        }

        dirtied.into_iter().collect()
    }

    pub fn clear_dirty(&mut self, node_id: &str) {
        if let Some(node) = self.nodes.get_mut(node_id) {
            node.dirty = false;
        }
    }

    pub fn dirty_nodes(&self) -> Vec<String> {
        self.nodes
            .values()
            .filter(|node| node.dirty)
            .map(|node| node.id.clone())
            .collect()
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GraphCacheEntry {
    pub node_id: String,
    pub graph_revision: u64,
    pub computed_revision: u64,
}

#[derive(Debug, Clone)]
pub struct RuntimeGraphStore {
    graph: Arc<RwLock<DependencyGraph>>,
    cache: Arc<RwLock<BTreeMap<String, GraphCacheEntry>>>,
}

impl Default for RuntimeGraphStore {
    fn default() -> Self {
        Self::new()
    }
}

impl RuntimeGraphStore {
    pub fn new() -> Self {
        Self {
            graph: Arc::new(RwLock::new(DependencyGraph::default())),
            cache: Arc::new(RwLock::new(BTreeMap::new())),
        }
    }

    pub fn graph(&self) -> Arc<RwLock<DependencyGraph>> {
        Arc::clone(&self.graph)
    }

    pub async fn snapshot(&self) -> DependencyGraph {
        self.graph.read().await.clone()
    }

    pub async fn upsert_node(&self, node: GraphNode) {
        self.graph.write().await.upsert_node(node);
    }

    pub async fn add_edge(&self, edge: GraphEdge) {
        self.graph.write().await.add_edge(edge);
    }

    pub async fn mark_dirty(&self, node_id: &str) -> Vec<String> {
        self.graph.write().await.mark_dirty(node_id)
    }

    pub async fn update_cache(&self, node_id: &str, graph_revision: u64) {
        let entry = GraphCacheEntry {
            node_id: node_id.to_string(),
            graph_revision,
            computed_revision: graph_revision,
        };
        self.cache.write().await.insert(node_id.to_string(), entry);
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum GraphUpdate {
    UpsertNode(GraphNode),
    AddEdge(GraphEdge),
    MarkDirty { node_id: String },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IncrementalSolverResult {
    pub graph_revision: u64,
    pub recomputed_nodes: Vec<String>,
    pub dirty_nodes_remaining: Vec<String>,
}

#[derive(Debug, Clone, Default)]
pub struct DirtyPropagationEngine;

impl DirtyPropagationEngine {
    pub fn propagate(&self, graph: &DependencyGraph, seed_nodes: &[String]) -> Vec<String> {
        let mut visited = BTreeSet::new();
        let mut frontier = seed_nodes.to_vec();

        while let Some(current) = frontier.pop() {
            if !visited.insert(current.clone()) {
                continue;
            }
            for dependent in graph.outgoing.get(&current).cloned().unwrap_or_default() {
                frontier.push(dependent);
            }
        }

        visited.into_iter().collect()
    }
}

#[derive(Debug, Clone, Default)]
pub struct IncrementalRecomputeScheduler;

impl IncrementalRecomputeScheduler {
    pub fn schedule(&self, graph: &DependencyGraph, dirty_nodes: &[String]) -> Vec<String> {
        let dirty = dirty_nodes.iter().cloned().collect::<BTreeSet<_>>();
        let mut indegree = BTreeMap::<String, usize>::new();

        for node in &dirty {
            let count = graph
                .incoming
                .get(node)
                .cloned()
                .unwrap_or_default()
                .into_iter()
                .filter(|dependency| dirty.contains(dependency))
                .count();
            indegree.insert(node.clone(), count);
        }

        let mut ready = indegree
            .iter()
            .filter(|(_, count)| **count == 0)
            .map(|(node, _)| node.clone())
            .collect::<BTreeSet<_>>();
        let mut ordered = Vec::new();

        while let Some(node) = ready.pop_first() {
            ordered.push(node.clone());
            for dependent in graph.outgoing.get(&node).cloned().unwrap_or_default() {
                if let Some(count) = indegree.get_mut(&dependent) {
                    *count = count.saturating_sub(1);
                    if *count == 0 {
                        ready.insert(dependent);
                    }
                }
            }
        }

        if ordered.len() != dirty.len() {
            for node in dirty {
                if !ordered.contains(&node) {
                    ordered.push(node);
                }
            }
        }

        ordered
    }
}

#[derive(Debug, Clone, Default)]
pub struct RuntimeComputationPipeline {
    propagation: DirtyPropagationEngine,
    scheduler: IncrementalRecomputeScheduler,
}

impl RuntimeComputationPipeline {
    pub fn compute_order(&self, graph: &DependencyGraph, seed_nodes: &[String]) -> Vec<String> {
        let dirty = self.propagation.propagate(graph, seed_nodes);
        self.scheduler.schedule(graph, &dirty)
    }
}

#[derive(Debug, Clone, Default)]
pub struct IncrementalSolver;

impl IncrementalSolver {
    pub async fn apply_updates(
        &self,
        store: &RuntimeGraphStore,
        updates: Vec<GraphUpdate>,
    ) -> IncrementalSolverResult {
        let mut marked = BTreeSet::new();

        for update in updates {
            match update {
                GraphUpdate::UpsertNode(node) => {
                    store.upsert_node(node).await;
                }
                GraphUpdate::AddEdge(edge) => {
                    store.add_edge(edge).await;
                }
                GraphUpdate::MarkDirty { node_id } => {
                    for node in store.mark_dirty(&node_id).await {
                        marked.insert(node);
                    }
                }
            }
        }

        let mut snapshot = store.graph.write().await;
        let revision = snapshot.revision;
        let seed_nodes = marked.into_iter().collect::<Vec<_>>();
        let pipeline = RuntimeComputationPipeline::default();
        let recomputed_nodes = pipeline.compute_order(&snapshot, &seed_nodes);
        for node_id in &recomputed_nodes {
            snapshot.clear_dirty(node_id);
        }
        let dirty_nodes_remaining = snapshot.dirty_nodes();
        drop(snapshot);

        for node_id in &recomputed_nodes {
            store.update_cache(node_id, revision).await;
        }

        IncrementalSolverResult {
            graph_revision: revision,
            recomputed_nodes,
            dirty_nodes_remaining,
        }
    }
}
