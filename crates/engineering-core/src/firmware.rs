use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::PathBuf;
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum FirmwareToolchain {
    PlatformIo,
    Cargo,
    CargoEmbed,
    ArduinoCli,
    EspIdf,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolchainDescriptor {
    pub toolchain: FirmwareToolchain,
    pub executable: String,
    pub available: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FirmwareBuildRequest {
    pub workspace_root: String,
    pub target: String,
    pub profile: String,
    pub toolchain: FirmwareToolchain,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FirmwareFlashRequest {
    pub workspace_root: String,
    pub target: String,
    pub port_path: String,
    pub toolchain: FirmwareToolchain,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct FirmwareExecutionReport {
    pub success: bool,
    pub command: Vec<String>,
    pub logs: Vec<String>,
    pub artifact_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct BuildArtifactRegistry {
    pub artifacts: BTreeMap<String, String>,
}

#[derive(Debug, Clone, Default)]
pub struct ToolchainManager;

impl ToolchainManager {
    pub async fn list(&self) -> Vec<ToolchainDescriptor> {
        let candidates = [
            (FirmwareToolchain::PlatformIo, "platformio"),
            (FirmwareToolchain::Cargo, "cargo"),
            (FirmwareToolchain::CargoEmbed, "cargo-embed"),
            (FirmwareToolchain::ArduinoCli, "arduino-cli"),
            (FirmwareToolchain::EspIdf, "idf.py"),
        ];

        let mut descriptors = Vec::new();
        for (toolchain, executable) in candidates {
            let available = command_exists(executable).await;
            descriptors.push(ToolchainDescriptor {
                toolchain,
                executable: executable.to_string(),
                available,
            });
        }
        descriptors
    }
}

#[derive(Debug, Clone, Default)]
pub struct FirmwareBuildRuntime {
    artifacts: BuildArtifactRegistry,
}

impl FirmwareBuildRuntime {
    pub async fn build(
        &mut self,
        request: FirmwareBuildRequest,
    ) -> Result<FirmwareExecutionReport, String> {
        let command = build_command(&request);
        let report = run_command(&request.workspace_root, &command).await?;
        if report.success {
            let artifact = infer_artifact_path(&request);
            self.artifacts
                .artifacts
                .insert(request.target.clone(), artifact.clone());
            return Ok(FirmwareExecutionReport {
                artifact_path: Some(artifact),
                ..report
            });
        }
        Ok(report)
    }

    pub fn artifacts(&self) -> BuildArtifactRegistry {
        self.artifacts.clone()
    }
}

#[derive(Debug, Clone, Default)]
pub struct FlashExecutionPipeline;

impl FlashExecutionPipeline {
    pub async fn flash(
        &self,
        request: FirmwareFlashRequest,
    ) -> Result<FirmwareExecutionReport, String> {
        let command = flash_command(&request);
        run_command(&request.workspace_root, &command).await
    }
}

async fn run_command(workspace_root: &str, command: &[String]) -> Result<FirmwareExecutionReport, String> {
    let Some(program) = command.first() else {
        return Err("No command specified".to_string());
    };

    let mut child = Command::new(program)
        .args(command.iter().skip(1))
        .current_dir(workspace_root)
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped())
        .spawn()
        .map_err(|error| error.to_string())?;

    let stdout = child.stdout.take();
    let stderr = child.stderr.take();
    let mut logs = Vec::new();

    if let Some(stdout) = stdout {
        let mut reader = BufReader::new(stdout).lines();
        while let Ok(Some(line)) = reader.next_line().await {
            logs.push(line);
        }
    }

    if let Some(stderr) = stderr {
        let mut reader = BufReader::new(stderr).lines();
        while let Ok(Some(line)) = reader.next_line().await {
            logs.push(line);
        }
    }

    let status = child.wait().await.map_err(|error| error.to_string())?;
    Ok(FirmwareExecutionReport {
        success: status.success(),
        command: command.to_vec(),
        logs,
        artifact_path: None,
    })
}

fn build_command(request: &FirmwareBuildRequest) -> Vec<String> {
    match request.toolchain {
        FirmwareToolchain::PlatformIo => vec![
            "platformio".to_string(),
            "run".to_string(),
            "-e".to_string(),
            request.target.clone(),
        ],
        FirmwareToolchain::Cargo => vec![
            "cargo".to_string(),
            "build".to_string(),
            format!("--profile={}", request.profile),
        ],
        FirmwareToolchain::CargoEmbed => vec![
            "cargo".to_string(),
            "build".to_string(),
            format!("--profile={}", request.profile),
        ],
        FirmwareToolchain::ArduinoCli => vec![
            "arduino-cli".to_string(),
            "compile".to_string(),
            "--fqbn".to_string(),
            request.target.clone(),
            ".".to_string(),
        ],
        FirmwareToolchain::EspIdf => vec!["idf.py".to_string(), "build".to_string()],
    }
}

fn flash_command(request: &FirmwareFlashRequest) -> Vec<String> {
    match request.toolchain {
        FirmwareToolchain::PlatformIo => vec![
            "platformio".to_string(),
            "run".to_string(),
            "-e".to_string(),
            request.target.clone(),
            "-t".to_string(),
            "upload".to_string(),
            "--upload-port".to_string(),
            request.port_path.clone(),
        ],
        FirmwareToolchain::Cargo => vec![
            "cargo".to_string(),
            "run".to_string(),
            "--release".to_string(),
        ],
        FirmwareToolchain::CargoEmbed => vec![
            "cargo-embed".to_string(),
            "--chip".to_string(),
            request.target.clone(),
            "--port".to_string(),
            request.port_path.clone(),
        ],
        FirmwareToolchain::ArduinoCli => vec![
            "arduino-cli".to_string(),
            "upload".to_string(),
            "-p".to_string(),
            request.port_path.clone(),
            "--fqbn".to_string(),
            request.target.clone(),
            ".".to_string(),
        ],
        FirmwareToolchain::EspIdf => vec![
            "idf.py".to_string(),
            "-p".to_string(),
            request.port_path.clone(),
            "flash".to_string(),
        ],
    }
}

fn infer_artifact_path(request: &FirmwareBuildRequest) -> String {
    match request.toolchain {
        FirmwareToolchain::PlatformIo => PathBuf::from(&request.workspace_root)
            .join(".pio")
            .join("build")
            .join(&request.target)
            .join("firmware.bin")
            .display()
            .to_string(),
        FirmwareToolchain::Cargo | FirmwareToolchain::CargoEmbed => PathBuf::from(&request.workspace_root)
            .join("target")
            .join(&request.profile)
            .join(&request.target)
            .display()
            .to_string(),
        FirmwareToolchain::ArduinoCli => PathBuf::from(&request.workspace_root)
            .join("build")
            .join("firmware.hex")
            .display()
            .to_string(),
        FirmwareToolchain::EspIdf => PathBuf::from(&request.workspace_root)
            .join("build")
            .join("firmware.bin")
            .display()
            .to_string(),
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
