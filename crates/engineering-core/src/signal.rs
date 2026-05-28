use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WaveformSample {
    pub time: f64,
    pub value: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct WaveformBuffer {
    pub sample_rate_hz: f64,
    pub samples: Vec<WaveformSample>,
}

impl WaveformBuffer {
    pub fn push(&mut self, time: f64, value: f64) {
        self.samples.push(WaveformSample { time, value });
    }

    pub fn window(&self, max_samples: usize) -> &[WaveformSample] {
        let start = self.samples.len().saturating_sub(max_samples);
        &self.samples[start..]
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FrequencyBin {
    pub frequency_hz: f64,
    pub magnitude: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SpectrumAnalysisRuntime {
    pub dominant_frequency_hz: f64,
    pub rms: f64,
    pub bins: Vec<FrequencyBin>,
}

#[derive(Debug, Clone, Default)]
pub struct FFTComputationPipeline;

impl FFTComputationPipeline {
    pub fn compute(&self, waveform: &WaveformBuffer, max_bins: usize) -> SpectrumAnalysisRuntime {
        let samples = waveform.window(max_bins.max(2));
        if samples.is_empty() {
            return SpectrumAnalysisRuntime::default();
        }

        let values = samples.iter().map(|sample| sample.value).collect::<Vec<_>>();
        let n = values.len();
        let mut bins = Vec::new();

        for k in 0..(n / 2).max(1) {
            let mut real = 0.0;
            let mut imag = 0.0;
            for (index, value) in values.iter().enumerate() {
                let angle = 2.0 * std::f64::consts::PI * k as f64 * index as f64 / n as f64;
                real += *value * angle.cos();
                imag -= *value * angle.sin();
            }
            let magnitude = (real * real + imag * imag).sqrt() / n as f64;
            bins.push(FrequencyBin {
                frequency_hz: k as f64 * waveform.sample_rate_hz / n as f64,
                magnitude,
            });
        }

        let dominant = bins
            .iter()
            .max_by(|left, right| {
                left.magnitude
                    .partial_cmp(&right.magnitude)
                    .unwrap_or(std::cmp::Ordering::Equal)
            })
            .cloned()
            .unwrap_or(FrequencyBin {
                frequency_hz: 0.0,
                magnitude: 0.0,
            });

        let rms = (values.iter().map(|value| value * value).sum::<f64>() / n as f64).sqrt();

        SpectrumAnalysisRuntime {
            dominant_frequency_hz: dominant.frequency_hz,
            rms,
            bins,
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct SignalProcessingEngine {
    fft: FFTComputationPipeline,
}

impl SignalProcessingEngine {
    pub fn analyze(&self, waveform: &WaveformBuffer, max_bins: usize) -> SpectrumAnalysisRuntime {
        self.fft.compute(waveform, max_bins)
    }
}
