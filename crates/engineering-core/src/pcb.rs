use crate::constraints::{BoardConstraintSet, DifferentialPairConstraint, LengthMatchingEngine};
use crate::geometry::{
    CopperPolygon, GeometryBounds, GeometryKernel, KeepoutGeometry, SpatialAccelerationStructure,
};
use serde::{Deserialize, Serialize};
use std::cmp::Ordering;
use std::collections::{BTreeMap, BTreeSet, BinaryHeap};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, PartialOrd, Ord)]
pub enum LayerKind {
    CopperTop,
    CopperBottom,
    SilkscreenTop,
    Outline,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LayerInfo {
    pub id: String,
    pub name: String,
    pub kind: LayerKind,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, Default, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PcbPoint {
    pub x: f64,
    pub y: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TraceSegment {
    pub id: String,
    pub net: String,
    pub layer: String,
    pub width_mm: f64,
    pub points: Vec<PcbPoint>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Via {
    pub id: String,
    pub net: String,
    pub x: f64,
    pub y: f64,
    pub drill_mm: f64,
    #[serde(default = "default_via_diameter")]
    pub diameter_mm: f64,
    #[serde(default = "default_via_layers")]
    pub layers: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KeepoutRegion {
    pub id: String,
    pub layer: String,
    pub polygon: Vec<PcbPoint>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CopperRegion {
    pub id: String,
    pub net: String,
    pub layer: String,
    pub polygon: Vec<PcbPoint>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct CopperGeometryStore {
    pub traces: BTreeMap<String, TraceSegment>,
    pub vias: BTreeMap<String, Via>,
    #[serde(default)]
    pub keepouts: BTreeMap<String, KeepoutRegion>,
    #[serde(default)]
    pub copper_regions: BTreeMap<String, CopperRegion>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct LayerStackManager {
    pub layers: Vec<LayerInfo>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PCBProject {
    pub width_mm: f64,
    pub height_mm: f64,
    pub min_trace_width_mm: f64,
    pub min_clearance_mm: f64,
    pub min_edge_clearance_mm: f64,
    #[serde(default = "default_min_drill_mm")]
    pub min_drill_mm: f64,
    pub layer_stack: LayerStackManager,
    pub geometry: CopperGeometryStore,
    #[serde(default)]
    pub constraints: BoardConstraintSet,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct PCBTopologyGraph {
    pub nets: BTreeMap<String, BTreeSet<String>>,
    pub vias_by_net: BTreeMap<String, BTreeSet<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct RoutingNode {
    pub id: String,
    pub point: PcbPoint,
    pub layer: String,
    pub net: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct RoutingEdge {
    pub from: String,
    pub to: String,
    pub cost: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct RoutingGraph {
    pub nodes: BTreeMap<String, RoutingNode>,
    pub adjacency: BTreeMap<String, Vec<RoutingEdge>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DRCViolation {
    pub code: String,
    pub severity: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DRCReport {
    pub violation_count: usize,
    pub unrouted_nets: Vec<String>,
    pub minimum_clearance_mm: Option<f64>,
    pub total_trace_length_mm: f64,
    pub violations: Vec<DRCViolation>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RouteProposal {
    pub net: String,
    pub layer: String,
    pub points: Vec<PcbPoint>,
    pub estimated_cost: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct RouteOptimizationReport {
    pub point_count_reduction: usize,
    pub optimized_length_mm: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct CopperPourResult {
    pub regions: Vec<CopperRegion>,
    pub isolated_islands: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct DifferentialPairReport {
    pub pair_name: String,
    pub route_a_length_mm: f64,
    pub route_b_length_mm: f64,
    pub skew_mm: f64,
    pub coupled: bool,
}

#[derive(Debug, Clone, Default)]
pub struct ViaConnectivitySolver;

impl ViaConnectivitySolver {
    pub fn resolve(&self, geometry: &CopperGeometryStore) -> BTreeMap<String, usize> {
        let mut counts = BTreeMap::new();
        for via in geometry.vias.values() {
            *counts.entry(via.net.clone()).or_insert(0) += 1;
        }
        counts
    }
}

#[derive(Debug, Clone, Default)]
pub struct ClearanceEngine {
    kernel: GeometryKernel,
}

impl ClearanceEngine {
    pub fn minimum_clearance_mm(&self, traces: &[TraceSegment]) -> Option<f64> {
        let mut minimum: Option<f64> = None;
        for i in 0..traces.len() {
            for j in i + 1..traces.len() {
                if traces[i].layer != traces[j].layer || traces[i].net == traces[j].net {
                    continue;
                }
                let clearance = self
                    .kernel
                    .minimum_polyline_distance(&traces[i].points, &traces[j].points);
                minimum = Some(match minimum {
                    Some(existing) => existing.min(clearance),
                    None => clearance,
                });
            }
        }
        minimum
    }
}

#[derive(Debug, Clone, Default)]
pub struct LayerConstraintValidator;

impl LayerConstraintValidator {
    pub fn validate(&self, project: &PCBProject) -> Vec<DRCViolation> {
        let mut violations = Vec::new();
        let allowed_layers = project
            .layer_stack
            .layers
            .iter()
            .map(|layer| layer.id.clone())
            .collect::<BTreeSet<_>>();

        for trace in project.geometry.traces.values() {
            if !allowed_layers.contains(&trace.layer) {
                violations.push(DRCViolation {
                    code: "DRC-101".to_string(),
                    severity: "error".to_string(),
                    message: format!("{} references unknown layer {}", trace.id, trace.layer),
                });
            }
        }

        for via in project.geometry.vias.values() {
            if via.drill_mm < project.min_drill_mm {
                violations.push(DRCViolation {
                    code: "DRC-102".to_string(),
                    severity: "error".to_string(),
                    message: format!(
                        "{} drill {:.3} mm below {:.3} mm minimum",
                        via.id, via.drill_mm, project.min_drill_mm
                    ),
                });
            }
        }

        violations
    }
}

#[derive(Debug, Clone, Default)]
pub struct CopperConstraintSystem {
    kernel: GeometryKernel,
}

impl CopperConstraintSystem {
    pub fn validate(
        &self,
        project: &PCBProject,
        acceleration: &SpatialAccelerationStructure,
    ) -> Vec<DRCViolation> {
        let mut violations = Vec::new();
        let trace_bounds = project
            .geometry
            .traces
            .values()
            .filter_map(|trace| {
                self.kernel
                    .trace_bounds(&trace.points, trace.width_mm)
                    .map(|bounds| (trace.id.clone(), bounds))
            })
            .collect::<BTreeMap<_, _>>();

        for trace in project.geometry.traces.values() {
            let Some(bounds) = trace_bounds.get(&trace.id) else {
                continue;
            };

            let hits = acceleration.query_bounds(bounds);
            for hit in hits {
                if let Some(keepout) = project.geometry.keepouts.get(&hit) {
                    if keepout.layer == trace.layer
                        && self
                            .kernel
                            .trace_intersects_polygon(&trace.points, &keepout.polygon)
                    {
                        violations.push(DRCViolation {
                            code: "DRC-201".to_string(),
                            severity: "error".to_string(),
                            message: format!("{} intersects keepout {}", trace.id, keepout.id),
                        });
                    }
                }
                if let Some(region) = project.geometry.copper_regions.get(&hit) {
                    if region.layer == trace.layer
                        && region.net != trace.net
                        && self
                            .kernel
                            .trace_intersects_polygon(&trace.points, &region.polygon)
                    {
                        violations.push(DRCViolation {
                            code: "DRC-202".to_string(),
                            severity: "error".to_string(),
                            message: format!(
                                "{} overlaps copper region {} on different net",
                                trace.id, region.id
                            ),
                        });
                    }
                }
            }
        }

        violations
    }
}

#[derive(Debug, Clone, Default)]
pub struct TraceTopologyEngine {
    kernel: GeometryKernel,
}

impl TraceTopologyEngine {
    pub fn build_topology(&self, project: &PCBProject) -> PCBTopologyGraph {
        let mut nets = BTreeMap::new();
        let mut vias_by_net = BTreeMap::new();
        let _ = &self.kernel;

        for trace in project.geometry.traces.values() {
            nets.entry(trace.net.clone())
                .or_insert_with(BTreeSet::new)
                .insert(trace.id.clone());
        }

        for via in project.geometry.vias.values() {
            vias_by_net
                .entry(via.net.clone())
                .or_insert_with(BTreeSet::new)
                .insert(via.id.clone());
        }

        PCBTopologyGraph { nets, vias_by_net }
    }

    pub fn build_routing_graph(&self, project: &PCBProject) -> RoutingGraph {
        let mut graph = RoutingGraph::default();

        for trace in project.geometry.traces.values() {
            for (index, point) in trace.points.iter().enumerate() {
                let node_id = format!("{}:{index}", trace.id);
                graph.nodes.insert(
                    node_id.clone(),
                    RoutingNode {
                        id: node_id.clone(),
                        point: *point,
                        layer: trace.layer.clone(),
                        net: Some(trace.net.clone()),
                    },
                );
            }
            for index in 1..trace.points.len() {
                let from = format!("{}:{}", trace.id, index - 1);
                let to = format!("{}:{index}", trace.id);
                let a = trace.points[index - 1];
                let b = trace.points[index];
                let cost = ((b.x - a.x).powi(2) + (b.y - a.y).powi(2)).sqrt();
                graph
                    .adjacency
                    .entry(from.clone())
                    .or_default()
                    .push(RoutingEdge {
                        from: from.clone(),
                        to: to.clone(),
                        cost,
                    });
                graph
                    .adjacency
                    .entry(to.clone())
                    .or_default()
                    .push(RoutingEdge {
                        from: to,
                        to: from,
                        cost,
                    });
            }
        }

        for via in project.geometry.vias.values() {
            let top = format!("{}:top", via.id);
            let bottom = format!("{}:bottom", via.id);
            let point = PcbPoint { x: via.x, y: via.y };
            graph.nodes.insert(
                top.clone(),
                RoutingNode {
                    id: top.clone(),
                    point,
                    layer: "top-copper".to_string(),
                    net: Some(via.net.clone()),
                },
            );
            graph.nodes.insert(
                bottom.clone(),
                RoutingNode {
                    id: bottom.clone(),
                    point,
                    layer: "bottom-copper".to_string(),
                    net: Some(via.net.clone()),
                },
            );
            graph
                .adjacency
                .entry(top.clone())
                .or_default()
                .push(RoutingEdge {
                    from: top.clone(),
                    to: bottom.clone(),
                    cost: via.drill_mm + via.diameter_mm,
                });
            graph
                .adjacency
                .entry(bottom.clone())
                .or_default()
                .push(RoutingEdge {
                    from: bottom,
                    to: top,
                    cost: via.drill_mm + via.diameter_mm,
                });
        }

        graph
    }
}

#[derive(Debug, Clone, Default)]
pub struct PathConstraintSolver {
    kernel: GeometryKernel,
}

impl PathConstraintSolver {
    pub fn find_path(
        &self,
        graph: &RoutingGraph,
        start: &str,
        goal: &str,
        active_layer: &str,
    ) -> Option<(Vec<String>, f64)> {
        let mut distances = BTreeMap::from([(start.to_string(), 0.0)]);
        let mut previous = BTreeMap::<String, String>::new();
        let mut frontier = BinaryHeap::new();
        frontier.push(RouteState {
            cost: 0.0,
            node: start.to_string(),
        });

        while let Some(RouteState { cost, node }) = frontier.pop() {
            if node == goal {
                break;
            }

            if cost > *distances.get(&node).unwrap_or(&f64::MAX) {
                continue;
            }

            for edge in graph.adjacency.get(&node).cloned().unwrap_or_default() {
                let Some(target_node) = graph.nodes.get(&edge.to) else {
                    continue;
                };
                let layer_penalty = if target_node.layer == active_layer { 0.0 } else { 0.75 };
                let next_cost = cost + edge.cost + layer_penalty;
                let best = distances.get(&edge.to).copied().unwrap_or(f64::MAX);
                if next_cost < best {
                    distances.insert(edge.to.clone(), next_cost);
                    previous.insert(edge.to.clone(), node.clone());
                    frontier.push(RouteState {
                        cost: next_cost,
                        node: edge.to.clone(),
                    });
                }
            }
        }

        let total_cost = distances.get(goal).copied()?;
        let mut nodes = vec![goal.to_string()];
        let mut current = goal.to_string();
        while let Some(previous_node) = previous.get(&current) {
            nodes.push(previous_node.clone());
            current = previous_node.clone();
        }
        nodes.reverse();
        let _ = &self.kernel;
        Some((nodes, total_cost))
    }
}

#[derive(Debug, Clone, Default)]
pub struct AutorouteFoundation {
    topology: TraceTopologyEngine,
    solver: PathConstraintSolver,
}

impl AutorouteFoundation {
    pub fn propose_route(
        &self,
        project: &PCBProject,
        net: &str,
        start: PcbPoint,
        end: PcbPoint,
        active_layer: &str,
    ) -> Option<RouteProposal> {
        let mut graph = self.topology.build_routing_graph(project);
        let start_id = format!("route-start:{net}");
        let end_id = format!("route-end:{net}");
        graph.nodes.insert(
            start_id.clone(),
            RoutingNode {
                id: start_id.clone(),
                point: start,
                layer: active_layer.to_string(),
                net: Some(net.to_string()),
            },
        );
        graph.nodes.insert(
            end_id.clone(),
            RoutingNode {
                id: end_id.clone(),
                point: end,
                layer: active_layer.to_string(),
                net: Some(net.to_string()),
            },
        );

        for (node_id, node) in graph.nodes.clone() {
            if node_id == start_id || node_id == end_id {
                continue;
            }
            let start_cost = ((node.point.x - start.x).powi(2) + (node.point.y - start.y).powi(2)).sqrt();
            let end_cost = ((node.point.x - end.x).powi(2) + (node.point.y - end.y).powi(2)).sqrt();
            graph
                .adjacency
                .entry(start_id.clone())
                .or_default()
                .push(RoutingEdge {
                    from: start_id.clone(),
                    to: node_id.clone(),
                    cost: start_cost,
                });
            graph
                .adjacency
                .entry(node_id.clone())
                .or_default()
                .push(RoutingEdge {
                    from: node_id.clone(),
                    to: end_id.clone(),
                    cost: end_cost,
                });
        }

        let (route_nodes, estimated_cost) = self.solver.find_path(&graph, &start_id, &end_id, active_layer)?;
        let points = route_nodes
            .iter()
            .filter_map(|node_id| graph.nodes.get(node_id).map(|node| node.point))
            .collect::<Vec<_>>();

        Some(RouteProposal {
            net: net.to_string(),
            layer: active_layer.to_string(),
            points,
            estimated_cost,
        })
    }
}

#[derive(Debug, Clone, Default)]
pub struct ObstacleAvoidanceSystem {
    kernel: GeometryKernel,
}

impl ObstacleAvoidanceSystem {
    pub fn detour_points(
        &self,
        start: PcbPoint,
        end: PcbPoint,
        keepouts: &BTreeMap<String, KeepoutRegion>,
    ) -> Vec<PcbPoint> {
        let mut points = vec![start];
        for keepout in keepouts.values() {
            if self
                .kernel
                .trace_intersects_polygon(&[start, end], &keepout.polygon)
            {
                if let Some(bounds) = GeometryBounds::from_points(&keepout.polygon) {
                    points.push(PcbPoint {
                        x: bounds.max_x + 0.5,
                        y: bounds.max_y + 0.5,
                    });
                }
            }
        }
        points.push(end);
        points
    }
}

#[derive(Debug, Clone, Default)]
pub struct PushShoveEngine {
    kernel: GeometryKernel,
}

impl PushShoveEngine {
    pub fn reflow_trace(&self, candidate: &[PcbPoint], project: &PCBProject) -> Vec<PcbPoint> {
        let mut adjusted = candidate.to_vec();
        for trace in project.geometry.traces.values() {
            if self.kernel.minimum_polyline_distance(&adjusted, &trace.points) < project.min_clearance_mm
            {
                for point in &mut adjusted {
                    point.x += project.min_clearance_mm;
                    point.y += project.min_clearance_mm;
                }
            }
        }
        adjusted
    }
}

#[derive(Debug, Clone, Default)]
pub struct RouteOptimizationPipeline;

impl RouteOptimizationPipeline {
    pub fn optimize(&self, points: &[PcbPoint]) -> (Vec<PcbPoint>, RouteOptimizationReport) {
        let mut optimized = Vec::new();
        for point in points {
            if optimized.last().copied() != Some(*point) {
                optimized.push(*point);
            }
        }
        let optimized_length_mm = optimized
            .windows(2)
            .map(|window| ((window[1].x - window[0].x).powi(2) + (window[1].y - window[0].y).powi(2)).sqrt())
            .sum();
        (
            optimized.clone(),
            RouteOptimizationReport {
                point_count_reduction: points.len().saturating_sub(optimized.len()),
                optimized_length_mm,
            },
        )
    }
}

#[derive(Debug, Clone, Default)]
pub struct InteractiveRouter {
    autoroute: AutorouteFoundation,
    avoid: ObstacleAvoidanceSystem,
    shove: PushShoveEngine,
    optimize: RouteOptimizationPipeline,
}

impl InteractiveRouter {
    pub fn route(
        &self,
        project: &PCBProject,
        net: &str,
        start: PcbPoint,
        end: PcbPoint,
        active_layer: &str,
    ) -> Option<(RouteProposal, RouteOptimizationReport)> {
        let seed = self
            .autoroute
            .propose_route(project, net, start, end, active_layer)?;
        let detoured = self
            .avoid
            .detour_points(start, end, &project.geometry.keepouts);
        let shoved = self.shove.reflow_trace(&detoured, project);
        let merged = if shoved.len() > seed.points.len() { shoved } else { seed.points.clone() };
        let (points, report) = self.optimize.optimize(&merged);
        Some((
            RouteProposal {
                net: net.to_string(),
                layer: active_layer.to_string(),
                points,
                estimated_cost: seed.estimated_cost,
            },
            report,
        ))
    }
}

#[derive(Debug, Clone, Default)]
pub struct PolygonBooleanKernel {
    kernel: GeometryKernel,
}

impl PolygonBooleanKernel {
    pub fn subtract_keepouts(
        &self,
        polygon: &[PcbPoint],
        keepouts: &BTreeMap<String, KeepoutRegion>,
        layer: &str,
    ) -> Vec<PcbPoint> {
        let mut filtered = polygon.to_vec();
        filtered.retain(|point| {
            !keepouts.values().any(|keepout| {
                keepout.layer == layer && self.kernel.point_in_polygon(*point, &keepout.polygon)
            })
        });
        if filtered.len() < 3 {
            polygon.to_vec()
        } else {
            filtered
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct ThermalReliefGenerator;

impl ThermalReliefGenerator {
    pub fn spokes(&self, via: &Via) -> Vec<PcbPoint> {
        vec![
            PcbPoint { x: via.x - via.diameter_mm, y: via.y },
            PcbPoint { x: via.x + via.diameter_mm, y: via.y },
            PcbPoint { x: via.x, y: via.y - via.diameter_mm },
            PcbPoint { x: via.x, y: via.y + via.diameter_mm },
        ]
    }
}

#[derive(Debug, Clone, Default)]
pub struct CopperIslandResolver;

impl CopperIslandResolver {
    pub fn isolated_islands(&self, regions: &[CopperRegion], topology: &PCBTopologyGraph) -> Vec<String> {
        regions
            .iter()
            .filter(|region| !topology.nets.contains_key(&region.net))
            .map(|region| region.id.clone())
            .collect()
    }
}

#[derive(Debug, Clone, Default)]
pub struct CopperPourEngine {
    booleans: PolygonBooleanKernel,
    thermal: ThermalReliefGenerator,
    islands: CopperIslandResolver,
    topology: TraceTopologyEngine,
}

impl CopperPourEngine {
    pub fn refill(&self, project: &PCBProject, net: &str, layer: &str) -> CopperPourResult {
        let outline = vec![
            PcbPoint { x: 0.0, y: 0.0 },
            PcbPoint { x: project.width_mm, y: 0.0 },
            PcbPoint { x: project.width_mm, y: project.height_mm },
            PcbPoint { x: 0.0, y: project.height_mm },
        ];
        let mut polygon = self
            .booleans
            .subtract_keepouts(&outline, &project.geometry.keepouts, layer);

        for via in project.geometry.vias.values().filter(|via| via.net == net) {
            polygon.extend(self.thermal.spokes(via));
        }

        let region = CopperRegion {
            id: format!("pour-{}-{}", layer, net),
            net: net.to_string(),
            layer: layer.to_string(),
            polygon,
        };
        let topology = self.topology.build_topology(project);
        let regions = vec![region];
        let isolated_islands = self.islands.isolated_islands(&regions, &topology);
        CopperPourResult {
            regions,
            isolated_islands,
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct DifferentialPairRouter {
    router: InteractiveRouter,
    matching: LengthMatchingEngine,
}

impl DifferentialPairRouter {
    pub fn route_pair(
        &self,
        project: &PCBProject,
        pair: &DifferentialPairConstraint,
        start_a: PcbPoint,
        end_a: PcbPoint,
        start_b: PcbPoint,
        end_b: PcbPoint,
        active_layer: &str,
    ) -> Option<DifferentialPairReport> {
        let (route_a, _) = self
            .router
            .route(project, &pair.positive_net, start_a, end_a, active_layer)?;
        let (route_b, _) = self
            .router
            .route(project, &pair.negative_net, start_b, end_b, active_layer)?;
        let trace_a = TraceSegment {
            id: "pair-a".to_string(),
            net: pair.positive_net.clone(),
            layer: active_layer.to_string(),
            width_mm: project.min_trace_width_mm.max(0.15),
            points: route_a.points.clone(),
        };
        let trace_b = TraceSegment {
            id: "pair-b".to_string(),
            net: pair.negative_net.clone(),
            layer: active_layer.to_string(),
            width_mm: project.min_trace_width_mm.max(0.15),
            points: route_b.points.clone(),
        };
        let mut trial = project.clone();
        trial.geometry.traces.insert(trace_a.id.clone(), trace_a);
        trial.geometry.traces.insert(trace_b.id.clone(), trace_b);
        let skew_mm = self.matching.pair_skew_mm(&trial, pair).unwrap_or(0.0);
        Some(DifferentialPairReport {
            pair_name: pair.pair_name.clone(),
            route_a_length_mm: route_a.estimated_cost,
            route_b_length_mm: route_b.estimated_cost,
            skew_mm,
            coupled: skew_mm <= pair.max_skew_mm,
        })
    }
}

#[derive(Debug, Clone, Default)]
pub struct DRCComputationEngine {
    topology: TraceTopologyEngine,
    clearance: ClearanceEngine,
    copper_rules: CopperConstraintSystem,
    layer_rules: LayerConstraintValidator,
    kernel: GeometryKernel,
}

impl DRCComputationEngine {
    pub fn topology(&self, project: &PCBProject) -> PCBTopologyGraph {
        self.topology.build_topology(project)
    }

    pub fn routing_graph(&self, project: &PCBProject) -> RoutingGraph {
        self.topology.build_routing_graph(project)
    }

    pub fn acceleration(&self, project: &PCBProject) -> SpatialAccelerationStructure {
        let mut acceleration = SpatialAccelerationStructure::new(5.0);

        for trace in project.geometry.traces.values() {
            if let Some(bounds) = self.kernel.trace_bounds(&trace.points, trace.width_mm) {
                acceleration.insert_bounds(&trace.id, &bounds);
            }
        }

        for keepout in project.geometry.keepouts.values() {
            if let Some(bounds) = GeometryBounds::from_points(&keepout.polygon) {
                acceleration.insert_bounds(&keepout.id, &bounds);
            }
        }

        for region in project.geometry.copper_regions.values() {
            if let Some(bounds) = GeometryBounds::from_points(&region.polygon) {
                acceleration.insert_bounds(&region.id, &bounds);
            }
        }

        acceleration
    }

    pub fn run(&self, project: &PCBProject, required_nets: &[String]) -> DRCReport {
        let traces = project.geometry.traces.values().cloned().collect::<Vec<_>>();
        let minimum_clearance = self.clearance.minimum_clearance_mm(&traces);
        let mut violations = Vec::new();
        let acceleration = self.acceleration(project);

        for trace in &traces {
            if trace.width_mm < project.min_trace_width_mm {
                violations.push(DRCViolation {
                    code: "DRC-001".to_string(),
                    severity: "error".to_string(),
                    message: format!(
                        "{} width {:.3} mm below {:.3} mm minimum",
                        trace.id, trace.width_mm, project.min_trace_width_mm
                    ),
                });
            }
            for point in &trace.points {
                let edge_clearance = point
                    .x
                    .min(point.y)
                    .min(project.width_mm - point.x)
                    .min(project.height_mm - point.y);
                if edge_clearance < project.min_edge_clearance_mm {
                    violations.push(DRCViolation {
                        code: "DRC-002".to_string(),
                        severity: "error".to_string(),
                        message: format!(
                            "{} edge clearance {:.3} mm below {:.3} mm minimum",
                            trace.id, edge_clearance, project.min_edge_clearance_mm
                        ),
                    });
                    break;
                }
            }
        }

        for i in 0..traces.len() {
            for j in i + 1..traces.len() {
                let left = &traces[i];
                let right = &traces[j];
                if left.layer != right.layer || left.net == right.net {
                    continue;
                }
                let clearance = self
                    .kernel
                    .minimum_polyline_distance(&left.points, &right.points);
                if clearance < project.min_clearance_mm {
                    violations.push(DRCViolation {
                        code: "DRC-003".to_string(),
                        severity: "error".to_string(),
                        message: format!(
                            "{} to {} clearance {:.3} mm below {:.3} mm",
                            left.id, right.id, clearance, project.min_clearance_mm
                        ),
                    });
                }
            }
        }

        violations.extend(self.layer_rules.validate(project));
        violations.extend(self.copper_rules.validate(project, &acceleration));

        let routed_nets = traces.iter().map(|trace| trace.net.clone()).collect::<BTreeSet<_>>();
        let mut unrouted_nets = required_nets
            .iter()
            .filter(|net| !routed_nets.contains(*net) && net.as_str() != "GND")
            .cloned()
            .collect::<Vec<_>>();
        unrouted_nets.sort();
        unrouted_nets.dedup();

        DRCReport {
            violation_count: violations.len(),
            unrouted_nets,
            minimum_clearance_mm: minimum_clearance,
            total_trace_length_mm: traces.iter().map(trace_length).sum(),
            violations,
        }
    }
}

fn trace_length(trace: &TraceSegment) -> f64 {
    trace
        .points
        .windows(2)
        .map(|window| {
            let a = window[0];
            let b = window[1];
            ((b.x - a.x).powi(2) + (b.y - a.y).powi(2)).sqrt()
        })
        .sum()
}

fn default_via_diameter() -> f64 {
    0.6
}

fn default_via_layers() -> Vec<String> {
    vec!["top-copper".to_string(), "bottom-copper".to_string()]
}

fn default_min_drill_mm() -> f64 {
    0.2
}

#[derive(Debug, Clone)]
struct RouteState {
    cost: f64,
    node: String,
}

impl PartialEq for RouteState {
    fn eq(&self, other: &Self) -> bool {
        self.cost == other.cost && self.node == other.node
    }
}

impl Eq for RouteState {}

impl PartialOrd for RouteState {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

impl Ord for RouteState {
    fn cmp(&self, other: &Self) -> Ordering {
        other
            .cost
            .partial_cmp(&self.cost)
            .unwrap_or(Ordering::Equal)
            .then_with(|| self.node.cmp(&other.node))
    }
}

impl From<CopperRegion> for CopperPolygon {
    fn from(value: CopperRegion) -> Self {
        Self {
            id: value.id,
            net: value.net,
            layer: value.layer,
            polygon: value.polygon,
        }
    }
}

impl From<KeepoutRegion> for KeepoutGeometry {
    fn from(value: KeepoutRegion) -> Self {
        Self {
            id: value.id,
            layer: value.layer,
            polygon: value.polygon,
        }
    }
}
