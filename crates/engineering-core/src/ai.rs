use crate::components::BOMReport;
use crate::constraints::ConstraintExecutionReport;
use crate::manufacturing::ManufacturingArchive;
use crate::pcb::{DRCReport, PCBProject};
use crate::schematic::{ERCReport, SchematicGraph};
use crate::signal_integrity::SignalIntegrityReport;
use crate::telemetry::TelemetrySnapshot;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use tokio::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum LocalModelProvider {
    Ollama,
    LlamaCpp,
    OnnxRuntime,
    Candle,
    BurnRs,
    Tract,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalModelDescriptor {
    pub id: String,
    pub provider: LocalModelProvider,
    pub loaded: bool,
    pub parameter_hint: Option<String>,
    pub quantization: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GPUCapabilitySnapshot {
    pub metal_available: bool,
    pub cuda_available: bool,
    pub cpu_fallback: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct LocalInferenceStatus {
    pub ollama_available: bool,
    pub llama_cpp_available: bool,
    pub onnx_runtime_available: bool,
    pub detected_models: Vec<LocalModelDescriptor>,
    pub gpu: GPUCapabilitySnapshot,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EngineeringContextSnapshot {
    pub project_name: String,
    pub net_count: usize,
    pub erc_violation_count: usize,
    pub drc_violation_count: usize,
    pub telemetry_channel_count: usize,
    pub manufacturing_risk_count: usize,
    pub signals_analyzed: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EngineeringPromptRequest {
    pub prompt: String,
    pub preferred_model: Option<String>,
    pub provider: Option<LocalModelProvider>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct CopilotResponse {
    pub provider: String,
    pub model: String,
    pub response: String,
    pub used_fallback: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct RouteAdvice {
    pub summary: String,
    pub congestion_risk: f64,
    pub manufacturability_risk: f64,
    pub recommended_layer: Option<String>,
}

#[derive(Debug, Clone, Default)]
pub struct GPUCapabilityDetector;

impl GPUCapabilityDetector {
    pub async fn detect(&self) -> GPUCapabilitySnapshot {
        GPUCapabilitySnapshot {
            metal_available: command_exists("system_profiler").await,
            cuda_available: command_exists("nvidia-smi").await,
            cpu_fallback: true,
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct OllamaRuntimeBridge;

impl OllamaRuntimeBridge {
    pub async fn list_models(&self) -> Vec<LocalModelDescriptor> {
        let output = Command::new("sh")
            .arg("-lc")
            .arg("ollama list 2>/dev/null")
            .output()
            .await;
        let Ok(output) = output else {
            return Vec::new();
        };
        if !output.status.success() {
            return Vec::new();
        }
        let stdout = String::from_utf8_lossy(&output.stdout);
        stdout
            .lines()
            .skip(1)
            .filter_map(|line| {
                let id = line.split_whitespace().next()?.trim().to_string();
                if id.is_empty() {
                    return None;
                }
                Some(LocalModelDescriptor {
                    id,
                    provider: LocalModelProvider::Ollama,
                    loaded: true,
                    parameter_hint: None,
                    quantization: None,
                })
            })
            .collect()
    }

    pub async fn generate(&self, model: &str, prompt: &str) -> Result<String, String> {
        let output = Command::new("ollama")
            .args(["run", model, prompt])
            .output()
            .await
            .map_err(|error| error.to_string())?;
        if output.status.success() {
            Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
        } else {
            Err(String::from_utf8_lossy(&output.stderr).trim().to_string())
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct ModelLifecycleRuntime;

impl ModelLifecycleRuntime {
    pub async fn status(&self) -> LocalInferenceStatus {
        let detector = GPUCapabilityDetector;
        let ollama = OllamaRuntimeBridge;
        LocalInferenceStatus {
            ollama_available: command_exists("ollama").await,
            llama_cpp_available: command_exists("llama-cli").await || command_exists("main").await,
            onnx_runtime_available: command_exists("onnxruntime_perf_test").await,
            detected_models: ollama.list_models().await,
            gpu: detector.detect().await,
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct RuntimeContextAssembler;

impl RuntimeContextAssembler {
    pub fn assemble(
        &self,
        project_name: &str,
        schematic: &SchematicGraph,
        pcb: &PCBProject,
        erc: &ERCReport,
        drc: &DRCReport,
        telemetry: &TelemetrySnapshot,
        manufacturing: &ManufacturingArchive,
        signal_integrity: &SignalIntegrityReport,
    ) -> EngineeringContextSnapshot {
        EngineeringContextSnapshot {
            project_name: project_name.to_string(),
            net_count: schematic
                .components
                .values()
                .flat_map(|component| component.pins.iter().filter_map(|pin| pin.net.clone()))
                .collect::<std::collections::BTreeSet<_>>()
                .len(),
            erc_violation_count: erc.violations.len(),
            drc_violation_count: drc.violations.len(),
            telemetry_channel_count: telemetry.channels.len(),
            manufacturing_risk_count: manufacturing.bom.missing_footprints_or_zero()
                + manufacturing.bom.unlinked_symbols_or_zero()
                + pcb.geometry.keepouts.len(),
            signals_analyzed: signal_integrity.nets.len(),
        }
    }
}

trait BomMetrics {
    fn missing_footprints_or_zero(&self) -> usize;
    fn unlinked_symbols_or_zero(&self) -> usize;
}

impl BomMetrics for BOMReport {
    fn missing_footprints_or_zero(&self) -> usize {
        self.missing_footprints.len()
    }

    fn unlinked_symbols_or_zero(&self) -> usize {
        self.unlinked_symbols.len()
    }
}

#[derive(Debug, Clone, Default)]
pub struct ProjectSemanticExtractor;

impl ProjectSemanticExtractor {
    pub fn extract_keywords(
        &self,
        schematic: &SchematicGraph,
        pcb: &PCBProject,
        telemetry: &TelemetrySnapshot,
    ) -> Vec<String> {
        let mut keywords = BTreeMap::<String, usize>::new();
        for component in schematic.components.values() {
            *keywords.entry(component.symbol_id.clone()).or_insert(0) += 1;
        }
        for trace in pcb.geometry.traces.values() {
            *keywords.entry(trace.net.clone()).or_insert(0) += 1;
        }
        for channel in telemetry.channels.keys() {
            *keywords.entry(channel.clone()).or_insert(0) += 1;
        }
        keywords.into_keys().collect()
    }
}

#[derive(Debug, Clone, Default)]
pub struct EngineeringPromptCompiler;

impl EngineeringPromptCompiler {
    pub fn compile(
        &self,
        request: &EngineeringPromptRequest,
        context: &EngineeringContextSnapshot,
        keywords: &[String],
    ) -> String {
        format!(
            "Project: {}\nNets: {}\nERC: {}\nDRC: {}\nTelemetry channels: {}\nManufacturing risks: {}\nSignals analyzed: {}\nKeywords: {}\nUser request: {}",
            context.project_name,
            context.net_count,
            context.erc_violation_count,
            context.drc_violation_count,
            context.telemetry_channel_count,
            context.manufacturing_risk_count,
            context.signals_analyzed,
            keywords.join(", "),
            request.prompt
        )
    }
}

#[derive(Debug, Clone, Default)]
pub struct LocalInferenceManager {
    ollama: OllamaRuntimeBridge,
    lifecycle: ModelLifecycleRuntime,
}

impl LocalInferenceManager {
    pub async fn status(&self) -> LocalInferenceStatus {
        self.lifecycle.status().await
    }

    pub async fn infer(
        &self,
        request: &EngineeringPromptRequest,
        compiled_prompt: &str,
    ) -> CopilotResponse {
        let status = self.status().await;
        if status.ollama_available {
            let model = request
                .preferred_model
                .clone()
                .or_else(|| status.detected_models.first().map(|model| model.id.clone()))
                .unwrap_or_else(|| "qwen2.5:7b".to_string());
            match self.ollama.generate(&model, compiled_prompt).await {
                Ok(response) => {
                    return CopilotResponse {
                        provider: "ollama".to_string(),
                        model,
                        response,
                        used_fallback: false,
                    }
                }
                Err(_) => {}
            }
        }

        CopilotResponse {
            provider: "deterministic-local".to_string(),
            model: "engineering-rule-runtime".to_string(),
            response: compiled_prompt.lines().take(8).collect::<Vec<_>>().join("\n"),
            used_fallback: true,
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct AIRoutingAdvisor;

impl AIRoutingAdvisor {
    pub fn advise(
        &self,
        drc: &DRCReport,
        constraints: &ConstraintExecutionReport,
        pcb: &PCBProject,
    ) -> RouteAdvice {
        let congestion_risk = (pcb.geometry.traces.len() as f64 / 1000.0).min(1.0);
        let manufacturability_risk = ((drc.violations.len() + constraints.violations.len()) as f64 / 20.0).min(1.0);
        let recommended_layer = pcb
            .layer_stack
            .layers
            .iter()
            .find(|layer| layer.name.to_ascii_lowercase().contains("top"))
            .map(|layer| layer.id.clone());
        RouteAdvice {
            summary: format!(
                "Detected {} DRC issues and {} constraint issues. Route on the lowest-congestion copper layer and prioritize nets with unresolved violations first.",
                drc.violations.len(),
                constraints.violations.len()
            ),
            congestion_risk,
            manufacturability_risk,
            recommended_layer,
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct EngineeringCopilotRuntime {
    context: RuntimeContextAssembler,
    semantics: ProjectSemanticExtractor,
    compiler: EngineeringPromptCompiler,
    inference: LocalInferenceManager,
}

impl EngineeringCopilotRuntime {
    pub async fn respond(
        &self,
        request: EngineeringPromptRequest,
        project_name: &str,
        schematic: &SchematicGraph,
        pcb: &PCBProject,
        erc: &ERCReport,
        drc: &DRCReport,
        telemetry: &TelemetrySnapshot,
        manufacturing: &ManufacturingArchive,
        signal_integrity: &SignalIntegrityReport,
    ) -> CopilotResponse {
        let context = self.context.assemble(
            project_name,
            schematic,
            pcb,
            erc,
            drc,
            telemetry,
            manufacturing,
            signal_integrity,
        );
        let keywords = self.semantics.extract_keywords(schematic, pcb, telemetry);
        let compiled = self.compiler.compile(&request, &context, &keywords);
        self.inference.infer(&request, &compiled).await
    }
}

async fn command_exists(program: &str) -> bool {
    let status = Command::new("sh")
        .arg("-lc")
        .arg(format!("command -v {program} >/dev/null 2>&1"))
        .status()
        .await;
    matches!(status, Ok(status) if status.success())
}
