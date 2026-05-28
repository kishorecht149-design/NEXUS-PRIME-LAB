use crate::telemetry::{
    OscilloscopeCapture, OscilloscopeRuntime, TelemetryFrame, TelemetryIngestEngine,
    TelemetrySnapshot, TriggerConfiguration,
};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::Path;
use std::sync::Arc;
use tokio::fs::OpenOptions;
use tokio::io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader};
use tokio::process::Command;
use tokio::sync::{broadcast, mpsc, Mutex, RwLock};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum DeviceTransport {
    Uart,
    UsbCdc,
    LineProtocol,
    BinaryFramed,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceDescriptor {
    pub id: String,
    pub port_path: String,
    pub transport: DeviceTransport,
    pub board_family: String,
    pub connected: bool,
    pub baud_rate: u32,
    pub metadata: BTreeMap<String, String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct HardwareRegistrySnapshot {
    pub devices: Vec<DeviceDescriptor>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SerialPacket {
    pub port_path: String,
    pub timestamp_unix_ms: u64,
    pub payload: Vec<u8>,
    pub line: Option<String>,
}

#[derive(Debug, Clone, Default)]
pub struct PacketDecoderPipeline;

impl PacketDecoderPipeline {
    pub fn decode_line(&self, port_path: &str, line: String) -> SerialPacket {
        SerialPacket {
            port_path: port_path.to_string(),
            timestamp_unix_ms: now_unix_ms(),
            payload: line.as_bytes().to_vec(),
            line: Some(line),
        }
    }

    pub fn decode_binary(&self, port_path: &str, payload: Vec<u8>) -> Option<SerialPacket> {
        if payload.is_empty() {
            return None;
        }
        Some(SerialPacket {
            port_path: port_path.to_string(),
            timestamp_unix_ms: now_unix_ms(),
            payload,
            line: None,
        })
    }
}

#[derive(Debug)]
struct AsyncPortRuntime {
    writer: mpsc::Sender<Vec<u8>>,
}

#[derive(Debug, Clone, Default)]
pub struct DeviceConnectionRegistry {
    ports: Arc<RwLock<BTreeMap<String, DeviceDescriptor>>>,
}

impl DeviceConnectionRegistry {
    pub async fn upsert(&self, descriptor: DeviceDescriptor) {
        self.ports
            .write()
            .await
            .insert(descriptor.port_path.clone(), descriptor);
    }

    pub async fn mark_disconnected(&self, port_path: &str) {
        if let Some(descriptor) = self.ports.write().await.get_mut(port_path) {
            descriptor.connected = false;
        }
    }

    pub async fn snapshot(&self) -> HardwareRegistrySnapshot {
        HardwareRegistrySnapshot {
            devices: self.ports.read().await.values().cloned().collect(),
        }
    }
}

#[derive(Debug, Clone)]
pub struct SerialRuntimeManager {
    registry: DeviceConnectionRegistry,
    active_ports: Arc<RwLock<BTreeMap<String, AsyncPortRuntime>>>,
    packet_decoder: PacketDecoderPipeline,
    telemetry: Arc<Mutex<TelemetryIngestEngine>>,
    telemetry_events: broadcast::Sender<TelemetryFrame>,
}

impl Default for SerialRuntimeManager {
    fn default() -> Self {
        Self::new(Arc::new(Mutex::new(TelemetryIngestEngine::default())))
    }
}

impl SerialRuntimeManager {
    pub fn new(telemetry: Arc<Mutex<TelemetryIngestEngine>>) -> Self {
        let (telemetry_events, _) = broadcast::channel(512);
        Self {
            registry: DeviceConnectionRegistry::default(),
            active_ports: Arc::new(RwLock::new(BTreeMap::new())),
            packet_decoder: PacketDecoderPipeline,
            telemetry,
            telemetry_events,
        }
    }

    pub fn subscribe_telemetry(&self) -> broadcast::Receiver<TelemetryFrame> {
        self.telemetry_events.subscribe()
    }

    pub async fn scan_devices(&self) -> HardwareRegistrySnapshot {
        let mut descriptors = Vec::new();
        for pattern in [
            "/dev/cu.",
            "/dev/tty.",
            "/dev/ttyUSB",
            "/dev/ttyACM",
            "COM",
        ] {
            descriptors.extend(scan_port_candidates(pattern));
        }

        descriptors.sort_by(|left, right| left.port_path.cmp(&right.port_path));
        descriptors.dedup_by(|left, right| left.port_path == right.port_path);
        for descriptor in descriptors {
            self.registry.upsert(descriptor).await;
        }
        self.registry.snapshot().await
    }

    pub async fn connect(
        &self,
        port_path: &str,
        baud_rate: u32,
    ) -> Result<DeviceDescriptor, String> {
        configure_serial_port(port_path, baud_rate).await?;

        let writer_file = OpenOptions::new()
            .write(true)
            .open(port_path)
            .await
            .map_err(|error| error.to_string())?;
        let reader_file = OpenOptions::new()
            .read(true)
            .open(port_path)
            .await
            .map_err(|error| error.to_string())?;

        let transport = classify_transport(port_path);
        let descriptor = DeviceDescriptor {
            id: port_path.to_string(),
            port_path: port_path.to_string(),
            transport,
            board_family: infer_board_family(port_path),
            connected: true,
            baud_rate,
            metadata: BTreeMap::from([("driver".to_string(), "native-char-device".to_string())]),
        };

        let (writer_tx, mut writer_rx) = mpsc::channel::<Vec<u8>>(128);
        let telemetry = Arc::clone(&self.telemetry);
        let packet_decoder = self.packet_decoder.clone();
        let telemetry_events = self.telemetry_events.clone();
        let port_id = port_path.to_string();

        tokio::spawn(async move {
            let mut output = writer_file;
            while let Some(payload) = writer_rx.recv().await {
                let _ = output.write_all(&payload).await;
                let _ = output.flush().await;
            }
        });

        tokio::spawn(async move {
            let mut reader = BufReader::new(reader_file);
            let mut line = String::new();
            let mut binary_buffer = [0u8; 1024];

            loop {
                line.clear();
                match reader.read_line(&mut line).await {
                    Ok(0) => break,
                    Ok(_) => {
                        let packet = packet_decoder.decode_line(&port_id, line.trim().to_string());
                        if let Some(frame) =
                            packet_to_frame(packet, &telemetry, &telemetry_events).await
                        {
                            let _ = frame;
                        }
                    }
                    Err(_) => {
                        let Ok(bytes_read) = reader.read(&mut binary_buffer).await else {
                            break;
                        };
                        if bytes_read == 0 {
                            break;
                        }
                        if let Some(packet) = packet_decoder.decode_binary(
                            &port_id,
                            binary_buffer[..bytes_read].to_vec(),
                        ) {
                            let _ =
                                packet_to_frame(packet, &telemetry, &telemetry_events).await;
                        }
                    }
                }
            }
        });

        self.registry.upsert(descriptor.clone()).await;
        self.active_ports.write().await.insert(
            port_path.to_string(),
            AsyncPortRuntime {
                writer: writer_tx,
            },
        );

        Ok(descriptor)
    }

    pub async fn disconnect(&self, port_path: &str) {
        self.active_ports.write().await.remove(port_path);
        self.registry.mark_disconnected(port_path).await;
    }

    pub async fn send_line(&self, port_path: &str, line: &str) -> Result<(), String> {
        let ports = self.active_ports.read().await;
        let Some(runtime) = ports.get(port_path) else {
            return Err(format!("Port not connected: {port_path}"));
        };
        runtime
            .writer
            .send(format!("{line}\n").into_bytes())
            .await
            .map_err(|error| error.to_string())
    }

    pub async fn registry_snapshot(&self) -> HardwareRegistrySnapshot {
        self.registry.snapshot().await
    }

    pub async fn telemetry_snapshot(&self) -> TelemetrySnapshot {
        self.telemetry.lock().await.snapshot()
    }

    pub async fn capture_oscilloscope(
        &self,
        oscilloscope: &OscilloscopeRuntime,
        trigger: &TriggerConfiguration,
        sample_rate_hz: f64,
    ) -> Option<OscilloscopeCapture> {
        let telemetry = self.telemetry.lock().await;
        oscilloscope.capture(&telemetry, trigger, sample_rate_hz)
    }
}

async fn packet_to_frame(
    packet: SerialPacket,
    telemetry: &Arc<Mutex<TelemetryIngestEngine>>,
    telemetry_events: &broadcast::Sender<TelemetryFrame>,
) -> Option<TelemetryFrame> {
    if let Some(line) = packet.line {
        let frame = telemetry
            .lock()
            .await
            .ingest_line(&line, packet.timestamp_unix_ms);
        let _ = telemetry_events.send(frame.clone());
        return Some(frame);
    }
    None
}

async fn configure_serial_port(port_path: &str, baud_rate: u32) -> Result<(), String> {
    if !Path::new(port_path).exists() {
        return Err(format!("Serial port not found: {port_path}"));
    }

    #[cfg(target_os = "macos")]
    let status = Command::new("stty")
        .args(["-f", port_path, &baud_rate.to_string(), "raw", "-echo"])
        .status()
        .await
        .map_err(|error| error.to_string())?;

    #[cfg(not(target_os = "macos"))]
    let status = Command::new("stty")
        .args(["-F", port_path, &baud_rate.to_string(), "raw", "-echo"])
        .status()
        .await
        .map_err(|error| error.to_string())?;

    if status.success() {
        Ok(())
    } else {
        Err(format!("Failed to configure serial port {port_path}"))
    }
}

fn scan_port_candidates(prefix: &str) -> Vec<DeviceDescriptor> {
    let mut descriptors = Vec::new();

    if prefix == "COM" {
        for index in 1..=32 {
            descriptors.push(DeviceDescriptor {
                id: format!("COM{index}"),
                port_path: format!("COM{index}"),
                transport: DeviceTransport::Uart,
                board_family: "generic-uart".to_string(),
                connected: false,
                baud_rate: 115_200,
                metadata: BTreeMap::new(),
            });
        }
        return descriptors;
    }

    let parent = Path::new("/dev");
    let Ok(entries) = std::fs::read_dir(parent) else {
        return descriptors;
    };

    for entry in entries.flatten() {
        let path = entry.path();
        let Some(path_str) = path.to_str() else {
            continue;
        };
        if !path_str.starts_with(prefix) {
            continue;
        }
        descriptors.push(DeviceDescriptor {
            id: path_str.to_string(),
            port_path: path_str.to_string(),
            transport: classify_transport(path_str),
            board_family: infer_board_family(path_str),
            connected: false,
            baud_rate: 115_200,
            metadata: BTreeMap::new(),
        });
    }

    descriptors
}

fn classify_transport(port_path: &str) -> DeviceTransport {
    if port_path.contains("usb") || port_path.contains("cu.") {
        DeviceTransport::UsbCdc
    } else {
        DeviceTransport::Uart
    }
}

fn infer_board_family(port_path: &str) -> String {
    let lowercase = port_path.to_ascii_lowercase();
    if lowercase.contains("usbmodem") || lowercase.contains("esp") {
        "esp32".to_string()
    } else if lowercase.contains("stm") {
        "stm32".to_string()
    } else if lowercase.contains("arduino") || lowercase.contains("wchusbserial") {
        "arduino".to_string()
    } else {
        "generic-mcu".to_string()
    }
}

fn now_unix_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_millis() as u64)
        .unwrap_or(0)
}
