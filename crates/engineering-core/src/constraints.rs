use crate::pcb::{PCBProject, PcbPoint, TraceSegment};
use crate::schematic::NetResolution;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct NetConstraint {
    pub net: String,
    pub min_width_mm: Option<f64>,
    pub max_length_mm: Option<f64>,
    pub impedance_ohms: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct DifferentialPairConstraint {
    pub pair_name: String,
    pub positive_net: String,
    pub negative_net: String,
    pub target_gap_mm: f64,
    pub max_skew_mm: f64,
    pub target_impedance_ohms: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct BoardConstraintSet {
    pub min_trace_width_mm: Option<f64>,
    pub min_clearance_mm: Option<f64>,
    pub max_drill_mm: Option<f64>,
    pub differential_pairs: Vec<DifferentialPairConstraint>,
    pub net_constraints: Vec<NetConstraint>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ConstraintViolation {
    pub code: String,
    pub severity: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ConstraintExecutionReport {
    pub violations: Vec<ConstraintViolation>,
    pub affected_nets: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct RuleDependencyGraph {
    pub by_net: BTreeMap<String, Vec<String>>,
}

#[derive(Debug, Clone, Default)]
pub struct ConstraintPropagationEngine;

impl ConstraintPropagationEngine {
    pub fn build_graph(&self, constraints: &BoardConstraintSet) -> RuleDependencyGraph {
        let mut by_net = BTreeMap::<String, Vec<String>>::new();
        for rule in &constraints.net_constraints {
            by_net
                .entry(rule.net.clone())
                .or_default()
                .push(format!("net:{}", rule.net));
        }
        for pair in &constraints.differential_pairs {
            by_net
                .entry(pair.positive_net.clone())
                .or_default()
                .push(format!("pair:{}", pair.pair_name));
            by_net
                .entry(pair.negative_net.clone())
                .or_default()
                .push(format!("pair:{}", pair.pair_name));
        }
        RuleDependencyGraph { by_net }
    }
}

#[derive(Debug, Clone, Default)]
pub struct LengthMatchingEngine;

impl LengthMatchingEngine {
    pub fn net_lengths(&self, pcb: &PCBProject) -> BTreeMap<String, f64> {
        let mut lengths = BTreeMap::<String, f64>::new();
        for trace in pcb.geometry.traces.values() {
            *lengths.entry(trace.net.clone()).or_insert(0.0) += trace_length(trace);
        }
        lengths
    }

    pub fn pair_skew_mm(&self, pcb: &PCBProject, pair: &DifferentialPairConstraint) -> Option<f64> {
        let lengths = self.net_lengths(pcb);
        let a = lengths.get(&pair.positive_net)?;
        let b = lengths.get(&pair.negative_net)?;
        Some((a - b).abs())
    }
}

#[derive(Debug, Clone, Default)]
pub struct ImpedanceConstraintFoundation;

impl ImpedanceConstraintFoundation {
    pub fn estimate_impedance_ohms(
        &self,
        trace: &TraceSegment,
        board_thickness_mm: f64,
        dielectric_constant: f64,
    ) -> f64 {
        let width = trace.width_mm.max(0.01);
        let height = board_thickness_mm.max(0.01);
        let er = dielectric_constant.max(1.0);
        (87.0 / (er + 1.41).sqrt()) * ((5.98 * height) / (0.8 * width)).ln().abs()
    }
}

#[derive(Debug, Clone, Default)]
pub struct ConstraintExecutionRuntime {
    propagation: ConstraintPropagationEngine,
    matching: LengthMatchingEngine,
    impedance: ImpedanceConstraintFoundation,
}

impl ConstraintExecutionRuntime {
    pub fn analyze(
        &self,
        pcb: &PCBProject,
        resolved: &NetResolution,
        constraints: &BoardConstraintSet,
    ) -> ConstraintExecutionReport {
        let mut violations = Vec::new();
        let mut affected_nets = BTreeSet::new();
        let graph = self.propagation.build_graph(constraints);
        let lengths = self.matching.net_lengths(pcb);

        if let Some(min_width) = constraints.min_trace_width_mm {
            for trace in pcb.geometry.traces.values() {
                if trace.width_mm < min_width {
                    violations.push(ConstraintViolation {
                        code: "CON-001".to_string(),
                        severity: "error".to_string(),
                        message: format!("{} width {:.3} mm below constrained {:.3} mm", trace.id, trace.width_mm, min_width),
                    });
                    affected_nets.insert(trace.net.clone());
                }
            }
        }

        for net_rule in &constraints.net_constraints {
            if let Some(max_length) = net_rule.max_length_mm {
                let actual = lengths.get(&net_rule.net).copied().unwrap_or(0.0);
                if actual > max_length {
                    violations.push(ConstraintViolation {
                        code: "CON-010".to_string(),
                        severity: "error".to_string(),
                        message: format!("{} length {:.3} mm exceeds {:.3} mm", net_rule.net, actual, max_length),
                    });
                    affected_nets.insert(net_rule.net.clone());
                }
            }

            if let Some(required_width) = net_rule.min_width_mm {
                for trace in pcb.geometry.traces.values().filter(|trace| trace.net == net_rule.net) {
                    if trace.width_mm < required_width {
                        violations.push(ConstraintViolation {
                            code: "CON-011".to_string(),
                            severity: "error".to_string(),
                            message: format!("{} width {:.3} mm below net rule {:.3} mm", trace.id, trace.width_mm, required_width),
                        });
                        affected_nets.insert(net_rule.net.clone());
                    }
                }
            }
        }

        for pair in &constraints.differential_pairs {
            if let Some(skew) = self.matching.pair_skew_mm(pcb, pair) {
                if skew > pair.max_skew_mm {
                    violations.push(ConstraintViolation {
                        code: "CON-020".to_string(),
                        severity: "error".to_string(),
                        message: format!("{} skew {:.3} mm exceeds {:.3} mm", pair.pair_name, skew, pair.max_skew_mm),
                    });
                    affected_nets.insert(pair.positive_net.clone());
                    affected_nets.insert(pair.negative_net.clone());
                }
            }

            if !resolved.nets.contains_key(&pair.positive_net) || !resolved.nets.contains_key(&pair.negative_net) {
                violations.push(ConstraintViolation {
                    code: "CON-021".to_string(),
                    severity: "warning".to_string(),
                    message: format!("{} references unresolved differential members", pair.pair_name),
                });
            }
        }

        for (net, rules) in graph.by_net {
            if !rules.is_empty() && !resolved.nets.contains_key(&net) {
                violations.push(ConstraintViolation {
                    code: "CON-030".to_string(),
                    severity: "warning".to_string(),
                    message: format!("{net} has constraints but no resolved schematic connectivity"),
                });
                affected_nets.insert(net);
            }
        }

        let board_thickness_mm = 1.6;
        let dielectric_constant = 4.2;
        for net_rule in &constraints.net_constraints {
            if let Some(target_impedance) = net_rule.impedance_ohms {
                for trace in pcb.geometry.traces.values().filter(|trace| trace.net == net_rule.net) {
                    let estimated = self
                        .impedance
                        .estimate_impedance_ohms(trace, board_thickness_mm, dielectric_constant);
                    if (estimated - target_impedance).abs() > target_impedance * 0.15 {
                        violations.push(ConstraintViolation {
                            code: "CON-040".to_string(),
                            severity: "warning".to_string(),
                            message: format!(
                                "{} estimated impedance {:.1} ohm deviates from {:.1} ohm",
                                trace.id, estimated, target_impedance
                            ),
                        });
                        affected_nets.insert(net_rule.net.clone());
                    }
                }
            }
        }

        ConstraintExecutionReport {
            violations,
            affected_nets: affected_nets.into_iter().collect(),
        }
    }
}

fn trace_length(trace: &TraceSegment) -> f64 {
    trace
        .points
        .windows(2)
        .map(|segment| point_distance(segment[0], segment[1]))
        .sum()
}

fn point_distance(a: PcbPoint, b: PcbPoint) -> f64 {
    ((b.x - a.x).powi(2) + (b.y - a.y).powi(2)).sqrt()
}
