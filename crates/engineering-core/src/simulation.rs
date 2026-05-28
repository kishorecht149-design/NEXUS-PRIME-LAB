use crate::signal::{SignalProcessingEngine, SpectrumAnalysisRuntime, WaveformBuffer};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SimulationNode {
    pub id: String,
    pub voltage: f64,
    pub capacitance_pf: f64,
    pub drive_strength: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SimulationNodeGraph {
    pub nodes: BTreeMap<String, SimulationNode>,
    pub edges: BTreeMap<String, Vec<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SimulationTickResult {
    pub time_s: f64,
    pub node_voltages: BTreeMap<String, f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeWaveformEngine {
    pub waveforms: BTreeMap<String, WaveformBuffer>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SimulationReport {
    pub ticks: Vec<SimulationTickResult>,
    pub spectra: BTreeMap<String, SpectrumAnalysisRuntime>,
}

#[derive(Debug, Clone, Default)]
pub struct VoltagePropagationSystem;

impl VoltagePropagationSystem {
    pub fn step(&self, graph: &SimulationNodeGraph, dt_s: f64) -> BTreeMap<String, f64> {
        let mut next = BTreeMap::new();
        for (node_id, node) in &graph.nodes {
            let neighbours = graph.edges.get(node_id).cloned().unwrap_or_default();
            let average_neighbour = if neighbours.is_empty() {
                node.voltage
            } else {
                neighbours
                    .iter()
                    .filter_map(|neighbour| graph.nodes.get(neighbour).map(|node| node.voltage))
                    .sum::<f64>()
                    / neighbours.len() as f64
            };
            let slew = node.drive_strength.max(0.01) * dt_s / (node.capacitance_pf.max(1.0) * 1e-12);
            let propagated = node.voltage + (average_neighbour - node.voltage) * slew.clamp(0.0, 1.0);
            next.insert(node_id.clone(), propagated);
        }
        next
    }
}

#[derive(Debug, Clone, Default)]
pub struct TimeStepEngine {
    propagation: VoltagePropagationSystem,
}

impl TimeStepEngine {
    pub fn run(&self, graph: &SimulationNodeGraph, duration_s: f64, dt_s: f64) -> SimulationReport {
        let mut working = graph.clone();
        let mut waveforms = RuntimeWaveformEngine::default();
        let mut ticks = Vec::new();
        let sample_rate_hz = if dt_s > 0.0 { 1.0 / dt_s } else { 0.0 };

        let mut time_s = 0.0;
        while time_s <= duration_s {
            let voltages = self.propagation.step(&working, dt_s);
            for (node_id, voltage) in &voltages {
                if let Some(node) = working.nodes.get_mut(node_id) {
                    node.voltage = *voltage;
                }
                waveforms
                    .waveforms
                    .entry(node_id.clone())
                    .or_insert_with(|| WaveformBuffer {
                        sample_rate_hz,
                        samples: Vec::new(),
                    })
                    .push(time_s, *voltage);
            }

            ticks.push(SimulationTickResult {
                time_s,
                node_voltages: voltages,
            });
            time_s += dt_s;
        }

        let analyzer = SignalProcessingEngine::default();
        let spectra = waveforms
            .waveforms
            .iter()
            .map(|(node_id, waveform)| (node_id.clone(), analyzer.analyze(waveform, 256)))
            .collect::<BTreeMap<_, _>>();

        SimulationReport { ticks, spectra }
    }
}
