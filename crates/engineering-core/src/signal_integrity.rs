use crate::constraints::{BoardConstraintSet, LengthMatchingEngine};
use crate::pcb::{PCBProject, TraceSegment};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SignalNetReport {
    pub net: String,
    pub length_mm: f64,
    pub estimated_delay_ps: f64,
    pub reflection_risk: f64,
    pub crosstalk_risk: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SignalIntegrityReport {
    pub nets: Vec<SignalNetReport>,
    pub max_skew_mm: Option<f64>,
}

#[derive(Debug, Clone, Default)]
pub struct ReflectionAnalysisFoundation;

impl ReflectionAnalysisFoundation {
    pub fn estimate_risk(&self, trace: &TraceSegment) -> f64 {
        let bend_penalty = trace.points.len().saturating_sub(2) as f64 * 0.1;
        let width_penalty = if trace.width_mm < 0.15 { 0.25 } else { 0.0 };
        (bend_penalty + width_penalty).min(1.0)
    }
}

#[derive(Debug, Clone, Default)]
pub struct CrosstalkAnalysisFoundation;

impl CrosstalkAnalysisFoundation {
    pub fn estimate_risk(&self, net: &str, nets_by_length: &BTreeMap<String, f64>) -> f64 {
        let reference = nets_by_length.get(net).copied().unwrap_or(0.0);
        let near_peers = nets_by_length
            .iter()
            .filter(|(other, length)| other.as_str() != net && (**length - reference).abs() < 5.0)
            .count();
        (near_peers as f64 * 0.08).min(1.0)
    }
}

#[derive(Debug, Clone, Default)]
pub struct TimingConstraintRuntime {
    matching: LengthMatchingEngine,
}

impl TimingConstraintRuntime {
    pub fn max_skew_mm(&self, pcb: &PCBProject, constraints: &BoardConstraintSet) -> Option<f64> {
        constraints
            .differential_pairs
            .iter()
            .filter_map(|pair| self.matching.pair_skew_mm(pcb, pair))
            .max_by(|left, right| left.partial_cmp(right).unwrap_or(std::cmp::Ordering::Equal))
    }
}

#[derive(Debug, Clone, Default)]
pub struct SignalIntegrityRuntime {
    reflection: ReflectionAnalysisFoundation,
    crosstalk: CrosstalkAnalysisFoundation,
    timing: TimingConstraintRuntime,
    matching: LengthMatchingEngine,
}

impl SignalIntegrityRuntime {
    pub fn analyze(&self, pcb: &PCBProject, constraints: &BoardConstraintSet) -> SignalIntegrityReport {
        let lengths = self.matching.net_lengths(pcb);
        let mut reports = Vec::new();
        let velocity_mm_per_ps = 0.18;

        for (net, length_mm) in &lengths {
            let representative = pcb.geometry.traces.values().find(|trace| &trace.net == net);
            let reflection_risk = representative
                .map(|trace| self.reflection.estimate_risk(trace))
                .unwrap_or(0.0);
            reports.push(SignalNetReport {
                net: net.clone(),
                length_mm: *length_mm,
                estimated_delay_ps: *length_mm / velocity_mm_per_ps,
                reflection_risk,
                crosstalk_risk: self.crosstalk.estimate_risk(net, &lengths),
            });
        }
        reports.sort_by(|left, right| left.net.cmp(&right.net));

        SignalIntegrityReport {
            nets: reports,
            max_skew_mm: self.timing.max_skew_mm(pcb, constraints),
        }
    }
}
