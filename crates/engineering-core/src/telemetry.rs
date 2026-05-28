use crate::signal::{SignalProcessingEngine, SpectrumAnalysisRuntime, WaveformBuffer};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, VecDeque};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TelemetrySample {
    pub channel_id: String,
    pub timestamp_unix_ms: u64,
    pub value: f64,
    pub unit: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeSignalChannel {
    pub id: String,
    pub name: String,
    pub unit: String,
    pub sample_rate_hz: f64,
    pub latest_value: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TelemetryFrame {
    pub samples: Vec<TelemetrySample>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct TelemetrySnapshot {
    pub channels: BTreeMap<String, RuntimeSignalChannel>,
    pub waveform_lengths: BTreeMap<String, usize>,
}

#[derive(Debug, Clone)]
pub struct StreamingSampleBuffer {
    capacity: usize,
    samples: VecDeque<TelemetrySample>,
}

impl StreamingSampleBuffer {
    pub fn new(capacity: usize) -> Self {
        Self {
            capacity,
            samples: VecDeque::with_capacity(capacity),
        }
    }

    pub fn push(&mut self, sample: TelemetrySample) {
        if self.samples.len() == self.capacity {
            self.samples.pop_front();
        }
        self.samples.push_back(sample);
    }

    pub fn iter(&self) -> impl Iterator<Item = &TelemetrySample> {
        self.samples.iter()
    }
}

#[derive(Debug, Clone, Default)]
pub struct PacketNormalizationPipeline;

impl PacketNormalizationPipeline {
    pub fn decode_line(&self, line: &str, timestamp_unix_ms: u64) -> Vec<TelemetrySample> {
        if let Ok(json) = serde_json::from_str::<serde_json::Value>(line) {
            if let Some(object) = json.as_object() {
                return object
                    .iter()
                    .filter_map(|(key, value)| {
                        value.as_f64().map(|number| TelemetrySample {
                            channel_id: key.clone(),
                            timestamp_unix_ms,
                            value: number,
                            unit: infer_unit(key),
                        })
                    })
                    .collect();
            }
        }

        line.split(',')
            .filter_map(|token| {
                let (key, raw_value) = token.split_once('=')?;
                let value = raw_value.trim().parse::<f64>().ok()?;
                Some(TelemetrySample {
                    channel_id: key.trim().to_string(),
                    timestamp_unix_ms,
                    value,
                    unit: infer_unit(key),
                })
            })
            .collect()
    }
}

#[derive(Debug, Clone, Default)]
pub struct TelemetryIngestEngine {
    normalizer: PacketNormalizationPipeline,
    channels: BTreeMap<String, RuntimeSignalChannel>,
    buffers: BTreeMap<String, StreamingSampleBuffer>,
}

impl TelemetryIngestEngine {
    pub fn ingest_line(&mut self, line: &str, timestamp_unix_ms: u64) -> TelemetryFrame {
        let samples = self.normalizer.decode_line(line, timestamp_unix_ms);
        for sample in &samples {
            self.channels
                .entry(sample.channel_id.clone())
                .and_modify(|channel| channel.latest_value = sample.value)
                .or_insert_with(|| RuntimeSignalChannel {
                    id: sample.channel_id.clone(),
                    name: sample.channel_id.clone(),
                    unit: sample.unit.clone(),
                    sample_rate_hz: 0.0,
                    latest_value: sample.value,
                });
            self.buffers
                .entry(sample.channel_id.clone())
                .or_insert_with(|| StreamingSampleBuffer::new(4096))
                .push(sample.clone());
        }
        TelemetryFrame { samples }
    }

    pub fn snapshot(&self) -> TelemetrySnapshot {
        TelemetrySnapshot {
            channels: self.channels.clone(),
            waveform_lengths: self
                .buffers
                .iter()
                .map(|(channel, buffer)| (channel.clone(), buffer.samples.len()))
                .collect(),
        }
    }

    pub fn waveform(&self, channel_id: &str, sample_rate_hz: f64) -> Option<WaveformBuffer> {
        let buffer = self.buffers.get(channel_id)?;
        let mut waveform = WaveformBuffer {
            sample_rate_hz,
            samples: Vec::new(),
        };
        for sample in buffer.iter() {
            waveform.push(sample.timestamp_unix_ms as f64 / 1000.0, sample.value);
        }
        Some(waveform)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum TriggerMode {
    Auto,
    RisingEdge,
    FallingEdge,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TriggerConfiguration {
    pub channel_id: String,
    pub level: f64,
    pub mode: TriggerMode,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct OscilloscopeCapture {
    pub waveform: Option<WaveformBuffer>,
    pub spectrum: Option<SpectrumAnalysisRuntime>,
}

#[derive(Debug, Clone, Default)]
pub struct TriggerEngine;

impl TriggerEngine {
    pub fn should_capture(&self, waveform: &WaveformBuffer, trigger: &TriggerConfiguration) -> bool {
        let samples = waveform.window(2);
        if samples.len() < 2 {
            return matches!(trigger.mode, TriggerMode::Auto);
        }
        let previous = samples[samples.len() - 2].value;
        let current = samples[samples.len() - 1].value;
        match trigger.mode {
            TriggerMode::Auto => true,
            TriggerMode::RisingEdge => previous < trigger.level && current >= trigger.level,
            TriggerMode::FallingEdge => previous > trigger.level && current <= trigger.level,
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct OscilloscopeRuntime {
    trigger_engine: TriggerEngine,
    signal_engine: SignalProcessingEngine,
}

impl OscilloscopeRuntime {
    pub fn capture(
        &self,
        ingest: &TelemetryIngestEngine,
        trigger: &TriggerConfiguration,
        sample_rate_hz: f64,
    ) -> Option<OscilloscopeCapture> {
        let waveform = ingest.waveform(&trigger.channel_id, sample_rate_hz)?;
        if !self.trigger_engine.should_capture(&waveform, trigger) {
            return None;
        }
        let spectrum = self.signal_engine.analyze(&waveform, 256);
        Some(OscilloscopeCapture {
            waveform: Some(waveform),
            spectrum: Some(spectrum),
        })
    }
}

fn infer_unit(channel: &str) -> String {
    let normalized = channel.to_ascii_lowercase();
    if normalized.contains("temp") {
        "C".to_string()
    } else if normalized.contains("volt") || normalized.contains("vcc") {
        "V".to_string()
    } else if normalized.contains("curr") {
        "A".to_string()
    } else if normalized.contains("rpm") {
        "RPM".to_string()
    } else {
        "raw".to_string()
    }
}
