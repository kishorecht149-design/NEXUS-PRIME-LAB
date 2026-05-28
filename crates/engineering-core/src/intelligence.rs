use crate::constraints::ConstraintExecutionReport;
use crate::manufacturing::ManufacturingArchive;
use crate::signal::{FrequencyBin, WaveformBuffer};
use crate::signal_integrity::SignalIntegrityReport;
use crate::simulation::SimulationReport;
use crate::telemetry::TelemetrySnapshot;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct TelemetryAnomaly {
    pub channel_id: String,
    pub score: f64,
    pub reason: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct TelemetryIntelligenceReport {
    pub anomalies: Vec<TelemetryAnomaly>,
    pub drift_channels: Vec<String>,
    pub predicted_instability: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SimulationInsightReport {
    pub unstable_nets: Vec<String>,
    pub timing_warnings: Vec<String>,
    pub power_warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct DigitalTwinReport {
    pub divergence_score: f64,
    pub mismatched_channels: Vec<String>,
    pub predicted_failures: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct EngineeringKnowledgeNode {
    pub id: String,
    pub kind: String,
    pub label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct EngineeringKnowledgeEdge {
    pub from: String,
    pub to: String,
    pub relation: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct EngineeringKnowledgeGraph {
    pub nodes: Vec<EngineeringKnowledgeNode>,
    pub edges: Vec<EngineeringKnowledgeEdge>,
}

#[derive(Debug, Clone, Default)]
pub struct TelemetryAnomalyEngine;

impl TelemetryAnomalyEngine {
    pub fn analyze(&self, snapshot: &TelemetrySnapshot) -> TelemetryIntelligenceReport {
        let mut anomalies = Vec::new();
        let mut drift_channels = Vec::new();
        let mut predicted_instability = Vec::new();
        for channel in snapshot.channels.values() {
            if channel.latest_value.abs() > 5000.0 {
                anomalies.push(TelemetryAnomaly {
                    channel_id: channel.id.clone(),
                    score: 0.95,
                    reason: "value magnitude exceeds engineering threshold".to_string(),
                });
            }
            if channel.sample_rate_hz > 5_000.0 {
                drift_channels.push(channel.id.clone());
            }
            if channel.unit == "C" && channel.latest_value > 85.0 {
                predicted_instability.push(channel.id.clone());
            }
        }
        TelemetryIntelligenceReport {
            anomalies,
            drift_channels,
            predicted_instability,
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct SignalPatternDetector;

impl SignalPatternDetector {
    pub fn classify(&self, waveform: &WaveformBuffer, spectrum: &[FrequencyBin]) -> String {
        let average = if waveform.samples.is_empty() {
            0.0
        } else {
            waveform.samples.iter().map(|sample| sample.value).sum::<f64>() / waveform.samples.len() as f64
        };
        let dominant = spectrum
            .iter()
            .max_by(|left, right| left.magnitude.partial_cmp(&right.magnitude).unwrap_or(std::cmp::Ordering::Equal))
            .map(|bin| bin.frequency_hz)
            .unwrap_or(0.0);
        if dominant > 1000.0 {
            format!("high-frequency activity around {:.1} Hz", dominant)
        } else if average.abs() < 0.05 {
            "near-idle channel".to_string()
        } else {
            format!("steady-state signal average {:.3}", average)
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct SimulationInsightRuntime;

impl SimulationInsightRuntime {
    pub fn analyze(
        &self,
        simulation: &SimulationReport,
        constraints: &ConstraintExecutionReport,
        signal_integrity: &SignalIntegrityReport,
    ) -> SimulationInsightReport {
        let unstable_nets = simulation
            .ticks
            .iter()
            .flat_map(|tick| tick.node_voltages.iter())
            .filter(|(_, value)| value.is_nan())
            .map(|(net, _)| net.clone())
            .collect::<std::collections::BTreeSet<_>>()
            .into_iter()
            .collect::<Vec<_>>();
        let timing_warnings = signal_integrity
            .nets
            .iter()
            .filter(|net| net.estimated_delay_ps > 1000.0)
            .map(|net| format!("{} delay {:.1} ps exceeds timing comfort zone", net.net, net.estimated_delay_ps))
            .collect::<Vec<_>>();
        let power_warnings = constraints
            .violations
            .iter()
            .filter(|violation| violation.message.to_ascii_lowercase().contains("impedance"))
            .map(|violation| violation.message.clone())
            .collect::<Vec<_>>();
        SimulationInsightReport {
            unstable_nets,
            timing_warnings,
            power_warnings,
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct DigitalTwinAI;

impl DigitalTwinAI {
    pub fn compare(
        &self,
        telemetry: &TelemetrySnapshot,
        simulation: &SimulationReport,
        manufacturing: &ManufacturingArchive,
    ) -> DigitalTwinReport {
        let simulated = simulation
            .spectra
            .keys()
            .cloned()
            .collect::<Vec<_>>();
        let mut mismatched_channels = Vec::new();
        for channel in telemetry.channels.keys() {
            if !simulated.iter().any(|id| id == channel) {
                mismatched_channels.push(channel.clone());
            }
        }
        let divergence_score = ((mismatched_channels.len() + manufacturing.bom.missing_footprints.len()) as f64 / 10.0).min(1.0);
        let predicted_failures = telemetry
            .channels
            .values()
            .filter(|channel| channel.unit == "C" && channel.latest_value > 90.0)
            .map(|channel| format!("{} thermal excursion risk", channel.id))
            .collect();
        DigitalTwinReport {
            divergence_score,
            mismatched_channels,
            predicted_failures,
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct EngineeringKnowledgeGraphBuilder;

impl EngineeringKnowledgeGraphBuilder {
    pub fn build(
        &self,
        telemetry: &TelemetrySnapshot,
        constraints: &ConstraintExecutionReport,
        manufacturing: &ManufacturingArchive,
    ) -> EngineeringKnowledgeGraph {
        let mut nodes = Vec::new();
        let mut edges = Vec::new();

        for channel in telemetry.channels.values() {
            nodes.push(EngineeringKnowledgeNode {
                id: channel.id.clone(),
                kind: "telemetryChannel".to_string(),
                label: format!("{} ({})", channel.name, channel.unit),
            });
        }
        for (index, violation) in constraints.violations.iter().enumerate() {
            let id = format!("constraint:{index}");
            nodes.push(EngineeringKnowledgeNode {
                id: id.clone(),
                kind: "constraintViolation".to_string(),
                label: violation.message.clone(),
            });
            for channel in telemetry.channels.keys() {
                edges.push(EngineeringKnowledgeEdge {
                    from: id.clone(),
                    to: channel.clone(),
                    relation: "mayImpact".to_string(),
                });
            }
        }
        for item in &manufacturing.bom.items {
            let id = format!("bom:{}", item.symbol_id);
            nodes.push(EngineeringKnowledgeNode {
                id: id.clone(),
                kind: "bomItem".to_string(),
                label: format!("{} x{}", item.symbol_name, item.quantity),
            });
            for reference in &item.references {
                edges.push(EngineeringKnowledgeEdge {
                    from: id.clone(),
                    to: reference.clone(),
                    relation: "describes".to_string(),
                });
            }
        }

        EngineeringKnowledgeGraph { nodes, edges }
    }
}
