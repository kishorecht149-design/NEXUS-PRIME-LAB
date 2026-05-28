use serde::{Deserialize, Serialize};
use std::time::Duration;
use tokio::sync::mpsc;
use rand::Rng;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SimulationState {
    pub tick: u64,
    pub temperature: f64,
    pub core_load: f64,
    pub active_nodes: usize,
    pub is_running: bool,
}

pub struct SimulationEngine {
    state: SimulationState,
    state_tx: Option<mpsc::Sender<SimulationState>>,
}

impl SimulationEngine {
    pub fn new() -> Self {
        Self {
            state: SimulationState {
                tick: 0,
                temperature: 42.0,
                core_load: 12.5,
                active_nodes: 8,
                is_running: false,
            },
            state_tx: None,
        }
    }

    pub fn set_sender(&mut self, tx: mpsc::Sender<SimulationState>) {
        self.state_tx = Some(tx);
    }

    pub fn get_state(&self) -> SimulationState {
        self.state.clone()
    }

    pub async fn run_loop(&mut self) {
        self.state.is_running = true;
        let mut rng = rand::thread_rng();

        loop {
            if !self.state.is_running {
                break;
            }

            self.state.tick += 1;
            
            // Generate some dynamic changes
            let temp_delta = rng.gen_range(-1.5..1.8);
            self.state.temperature = (self.state.temperature + temp_delta).clamp(20.0, 95.0);

            let load_delta = rng.gen_range(-5.0..6.5);
            self.state.core_load = (self.state.core_load + load_delta).clamp(5.0, 100.0);

            let node_change = rng.gen_range(-1..=1);
            let current_nodes = self.state.active_nodes as i32 + node_change;
            self.state.active_nodes = current_nodes.clamp(2, 32) as usize;

            if let Some(ref tx) = self.state_tx {
                if tx.send(self.state.clone()).await.is_err() {
                    break;
                }
            }

            tokio::time::sleep(Duration::from_millis(500)).await;
        }
    }

    pub fn stop(&mut self) {
        self.state.is_running = false;
    }
}
