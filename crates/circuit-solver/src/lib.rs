use nalgebra::{DMatrix, DVector};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use thiserror::Error;

// ============================================================================
// ERROR TYPES
// ============================================================================

#[derive(Error, Debug)]
pub enum CircuitError {
    #[error("Singular matrix encountered")]
    SingularMatrix,
    #[error("Node not found: {0}")]
    NodeNotFound(String),
    #[error("Component not found: {0}")]
    ComponentNotFound(String),
    #[error("Invalid circuit configuration: {0}")]
    InvalidConfiguration(String),
    #[error("Convergence failed")]
    ConvergenceFailed,
}

// ============================================================================
// CIRCUIT DATA STRUCTURES
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Component {
    pub id: String,
    pub component_type: ComponentType,
    pub nodes: Vec<String>,
    pub value: f64,
    pub parameters: HashMap<String, f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum ComponentType {
    Resistor,
    Capacitor,
    Inductor,
    VoltageSource,
    CurrentSource,
    Diode,
    Transistor,
    OpAmp,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Node {
    pub id: String,
    pub voltage: f64,
    pub is_ground: bool,
    pub is_power: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Circuit {
    pub nodes: HashMap<String, Node>,
    pub components: Vec<Component>,
    pub ground_node: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SimulationResult {
    pub node_voltages: HashMap<String, f64>,
    pub branch_currents: HashMap<String, f64>,
    pub power_dissipation: HashMap<String, f64>,
    pub converged: bool,
    pub iterations: usize,
}

// ============================================================================
// CIRCUIT SOLVER
// ============================================================================

pub struct CircuitSolver {
    tolerance: f64,
    max_iterations: usize,
}

impl CircuitSolver {
    pub fn new() -> Self {
        Self {
            tolerance: 1e-9,
            max_iterations: 1000,
        }
    }

    pub fn with_tolerance(mut self, tolerance: f64) -> Self {
        self.tolerance = tolerance;
        self
    }

    pub fn with_max_iterations(mut self, max_iterations: usize) -> Self {
        self.max_iterations = max_iterations;
        self
    }

    /// Perform DC analysis using Modified Nodal Analysis (MNA)
    pub fn dc_analysis(&self, circuit: &Circuit) -> Result<SimulationResult, CircuitError> {
        let n = circuit.nodes.len();
        if n < 2 {
            return Err(CircuitError::InvalidConfiguration(
                "Circuit must have at least 2 nodes".to_string(),
            ));
        }

        // Build conductance matrix and current vector
        let mut g_matrix = DMatrix::zeros(n, n);
        let mut i_vector = DVector::zeros(n);

        // Process each component
        for component in &circuit.components {
            match component.component_type {
                ComponentType::Resistor => {
                    self.add_resistor(&mut g_matrix, component, circuit)?;
                }
                ComponentType::VoltageSource => {
                    self.add_voltage_source(&mut g_matrix, &mut i_vector, component, circuit)?;
                }
                ComponentType::CurrentSource => {
                    self.add_current_source(&mut i_vector, component, circuit)?;
                }
                _ => {
                    // Nonlinear components require iterative solver
                    return self.newton_raphson_solve(circuit);
                }
            }
        }

        // Solve the linear system
        let voltages = g_matrix.lu().solve(&i_vector).ok_or(CircuitError::SingularMatrix)?;

        // Build result
        let mut node_voltages = HashMap::new();
        for (i, node_id) in circuit.nodes.keys().enumerate() {
            node_voltages.insert(node_id.clone(), voltages[i]);
        }

        // Calculate branch currents
        let mut branch_currents = HashMap::new();
        for component in &circuit.components {
            let current = self.calculate_branch_current(component, &node_voltages, circuit)?;
            branch_currents.insert(component.id.clone(), current);
        }

        // Calculate power dissipation
        let mut power_dissipation = HashMap::new();
        for component in &circuit.components {
            let power = self.calculate_power(component, &node_voltages, &branch_currents);
            power_dissipation.insert(component.id.clone(), power);
        }

        Ok(SimulationResult {
            node_voltages,
            branch_currents,
            power_dissipation,
            converged: true,
            iterations: 1,
        })
    }

    /// Newton-Raphson solver for nonlinear circuits
    fn newton_raphson_solve(&self, circuit: &Circuit) -> Result<SimulationResult, CircuitError> {
        let n = circuit.nodes.len();
        let mut voltages = DVector::zeros(n);

        for iteration in 0..self.max_iterations {
            // Build Jacobian matrix and residual vector
            let mut jacobian = DMatrix::zeros(n, n);
            let mut residual = DVector::zeros(n);

            // Add linear components
            for component in &circuit.components {
                match component.component_type {
                    ComponentType::Resistor => {
                        self.add_resistor(&mut jacobian, component, circuit)?;
                    }
                    ComponentType::VoltageSource => {
                        self.add_voltage_source(&mut jacobian, &mut residual, component, circuit)?;
                    }
                    ComponentType::CurrentSource => {
                        self.add_current_source(&mut residual, component, circuit)?;
                    }
                    _ => {
                        // Add nonlinear component contributions
                        self.add_nonlinear_component(
                            &mut jacobian,
                            &mut residual,
                            component,
                            &voltages,
                            circuit,
                        )?;
                    }
                }
            }

            // Solve for voltage update
            let delta = jacobian
                .lu()
                .solve(&residual)
                .ok_or(CircuitError::SingularMatrix)?;

            // Update voltages
            voltages -= &delta;

            // Check convergence
            if delta.norm() < self.tolerance {
                let mut node_voltages = HashMap::new();
                for (i, node_id) in circuit.nodes.keys().enumerate() {
                    node_voltages.insert(node_id.clone(), voltages[i]);
                }

                let mut branch_currents = HashMap::new();
                for component in &circuit.components {
                    let current = self.calculate_branch_current(component, &node_voltages, circuit)?;
                    branch_currents.insert(component.id.clone(), current);
                }

                let mut power_dissipation = HashMap::new();
                for component in &circuit.components {
                    let power = self.calculate_power(component, &node_voltages, &branch_currents);
                    power_dissipation.insert(component.id.clone(), power);
                }

                return Ok(SimulationResult {
                    node_voltages,
                    branch_currents,
                    power_dissipation,
                    converged: true,
                    iterations: iteration + 1,
                });
            }
        }

        Err(CircuitError::ConvergenceFailed)
    }

    fn add_resistor(
        &self,
        g_matrix: &mut DMatrix<f64>,
        component: &Component,
        circuit: &Circuit,
    ) -> Result<(), CircuitError> {
        if component.nodes.len() != 2 {
            return Err(CircuitError::InvalidConfiguration(
                "Resistor must have exactly 2 nodes".to_string(),
            ));
        }

        let conductance = 1.0 / component.value;
        let node_indices = self.get_node_indices(&component.nodes, circuit)?;

        let i = node_indices[0];
        let j = node_indices[1];

        g_matrix[(i, i)] += conductance;
        g_matrix[(j, j)] += conductance;
        g_matrix[(i, j)] -= conductance;
        g_matrix[(j, i)] -= conductance;

        Ok(())
    }

    fn add_voltage_source(
        &self,
        g_matrix: &mut DMatrix<f64>,
        i_vector: &mut DVector<f64>,
        component: &Component,
        circuit: &Circuit,
    ) -> Result<(), CircuitError> {
        if component.nodes.len() != 2 {
            return Err(CircuitError::InvalidConfiguration(
                "Voltage source must have exactly 2 nodes".to_string(),
            ));
        }

        let node_indices = self.get_node_indices(&component.nodes, circuit)?;
        let i = node_indices[0];
        let j = node_indices[1];

        // Add voltage constraint (using modified nodal analysis)
        g_matrix[(i, i)] += 1.0;
        g_matrix[(j, j)] += 1.0;
        g_matrix[(i, j)] -= 1.0;
        g_matrix[(j, i)] -= 1.0;

        i_vector[i] += component.value;
        i_vector[j] -= component.value;

        Ok(())
    }

    fn add_current_source(
        &self,
        i_vector: &mut DVector<f64>,
        component: &Component,
        circuit: &Circuit,
    ) -> Result<(), CircuitError> {
        if component.nodes.len() != 2 {
            return Err(CircuitError::InvalidConfiguration(
                "Current source must have exactly 2 nodes".to_string(),
            ));
        }

        let node_indices = self.get_node_indices(&component.nodes, circuit)?;
        let i = node_indices[0];
        let j = node_indices[1];

        i_vector[i] -= component.value;
        i_vector[j] += component.value;

        Ok(())
    }

    fn add_nonlinear_component(
        &self,
        jacobian: &mut DMatrix<f64>,
        residual: &mut DVector<f64>,
        component: &Component,
        voltages: &DVector<f64>,
        circuit: &Circuit,
    ) -> Result<(), CircuitError> {
        match component.component_type {
            ComponentType::Diode => {
                self.add_diode(jacobian, residual, component, voltages, circuit)?;
            }
            ComponentType::Transistor => {
                self.add_transistor(jacobian, residual, component, voltages, circuit)?;
            }
            ComponentType::OpAmp => {
                self.add_opamp(jacobian, residual, component, voltages, circuit)?;
            }
            _ => {}
        }
        Ok(())
    }

    fn add_diode(
        &self,
        jacobian: &mut DMatrix<f64>,
        residual: &mut DVector<f64>,
        component: &Component,
        voltages: &DVector<f64>,
        circuit: &Circuit,
    ) -> Result<(), CircuitError> {
        if component.nodes.len() != 2 {
            return Err(CircuitError::InvalidConfiguration(
                "Diode must have exactly 2 nodes".to_string(),
            ));
        }

        let node_indices = self.get_node_indices(&component.nodes, circuit)?;
        let i = node_indices[0];
        let j = node_indices[1];

        let vt = 0.02585; // Thermal voltage at room temperature
        let is = component.parameters.get("is").copied().unwrap_or(1e-12);
        let n = component.parameters.get("n").copied().unwrap_or(1.0);

        let v_diode = voltages[i] - voltages[j];
        let current = is * ((v_diode / (n * vt)).exp() - 1.0);
        let conductance = (is / (n * vt)) * (v_diode / (n * vt)).exp();

        jacobian[(i, i)] += conductance;
        jacobian[(j, j)] += conductance;
        jacobian[(i, j)] -= conductance;
        jacobian[(j, i)] -= conductance;

        residual[i] += current;
        residual[j] -= current;

        Ok(())
    }

    fn add_transistor(
        &self,
        jacobian: &mut DMatrix<f64>,
        residual: &mut DVector<f64>,
        component: &Component,
        voltages: &DVector<f64>,
        circuit: &Circuit,
    ) -> Result<(), CircuitError> {
        // Simplified Ebers-Moll model for BJT
        if component.nodes.len() != 3 {
            return Err(CircuitError::InvalidConfiguration(
                "Transistor must have exactly 3 nodes".to_string(),
            ));
        }

        let node_indices = self.get_node_indices(&component.nodes, circuit)?;
        let c = node_indices[0]; // Collector
        let b = node_indices[1]; // Base
        let e = node_indices[2]; // Emitter

        let v_be = voltages[b] - voltages[e];
        let _v_bc = voltages[b] - voltages[c];

        let is = component.parameters.get("is").copied().unwrap_or(1e-14);
        let beta_f = component.parameters.get("beta_f").copied().unwrap_or(100.0);
        let _beta_r = component.parameters.get("beta_r").copied().unwrap_or(0.1);
        let vt = 0.02585;

        // Forward active mode
        let i_c = beta_f * is * ((v_be / vt).exp() - 1.0);
        let i_b = is * ((v_be / vt).exp() - 1.0);
        let i_e = i_c + i_b;

        // Add conductances
        let g_be = (is / vt) * (v_be / vt).exp();

        jacobian[(b, b)] += g_be;
        jacobian[(e, e)] += g_be;
        jacobian[(b, e)] -= g_be;
        jacobian[(e, b)] -= g_be;

        residual[b] += i_b;
        residual[e] -= i_e;
        residual[c] += i_c;

        Ok(())
    }

    fn add_opamp(
        &self,
        jacobian: &mut DMatrix<f64>,
        residual: &mut DVector<f64>,
        component: &Component,
        voltages: &DVector<f64>,
        circuit: &Circuit,
    ) -> Result<(), CircuitError> {
        // Ideal op-amp model: V+ = V-
        if component.nodes.len() < 3 {
            return Err(CircuitError::InvalidConfiguration(
                "Op-amp must have at least 3 nodes".to_string(),
            ));
        }

        let node_indices = self.get_node_indices(&component.nodes, circuit)?;
        let inverting = node_indices[0];
        let noninverting = node_indices[1];
        let output = node_indices[2];

        let gain = component.parameters.get("gain").copied().unwrap_or(100000.0);

        // Vout = A * (V+ - V-)
        let v_diff = voltages[noninverting] - voltages[inverting];
        let v_out = voltages[output];

        jacobian[(output, output)] += 1.0;
        jacobian[(output, noninverting)] -= gain;
        jacobian[(output, inverting)] += gain;

        residual[output] += v_out - gain * v_diff;

        Ok(())
    }

    fn get_node_indices(
        &self,
        node_ids: &[String],
        circuit: &Circuit,
    ) -> Result<Vec<usize>, CircuitError> {
        let mut indices = Vec::new();
        for node_id in node_ids {
            let index = circuit
                .nodes
                .keys()
                .position(|k| k == node_id)
                .ok_or_else(|| CircuitError::NodeNotFound(node_id.clone()))?;
            indices.push(index);
        }
        Ok(indices)
    }

    fn calculate_branch_current(
        &self,
        component: &Component,
        node_voltages: &HashMap<String, f64>,
        circuit: &Circuit,
    ) -> Result<f64, CircuitError> {
        let _node_indices = self.get_node_indices(&component.nodes, circuit)?;
        let v1 = node_voltages.get(&component.nodes[0]).copied().unwrap_or(0.0);
        let v2 = node_voltages.get(&component.nodes[1]).copied().unwrap_or(0.0);

        let current = match component.component_type {
            ComponentType::Resistor => (v1 - v2) / component.value,
            ComponentType::VoltageSource => {
                // Current through voltage source depends on circuit
                0.0 // Placeholder - would need full MNA solution
            }
            ComponentType::CurrentSource => component.value,
            ComponentType::Capacitor => 0.0, // DC analysis
            ComponentType::Inductor => 0.0, // DC analysis
            _ => 0.0,
        };

        Ok(current)
    }

    fn calculate_power(
        &self,
        component: &Component,
        node_voltages: &HashMap<String, f64>,
        branch_currents: &HashMap<String, f64>,
    ) -> f64 {
        let current = branch_currents.get(&component.id).copied().unwrap_or(0.0);
        let v1 = node_voltages.get(&component.nodes[0]).copied().unwrap_or(0.0);
        let v2 = node_voltages.get(&component.nodes[1]).copied().unwrap_or(0.0);
        let voltage = v1 - v2;

        (voltage * current).abs()
    }
}

impl Default for CircuitSolver {
    fn default() -> Self {
        Self::new()
    }
}

// ============================================================================
// TRANSIENT ANALYSIS
// ============================================================================

pub struct TransientSolver {
    circuit_solver: CircuitSolver,
    timestep: f64,
    max_time: f64,
}

impl TransientSolver {
    pub fn new(timestep: f64, max_time: f64) -> Self {
        Self {
            circuit_solver: CircuitSolver::new(),
            timestep,
            max_time,
        }
    }

    pub fn solve(
        &self,
        circuit: &Circuit,
    ) -> Result<Vec<SimulationResult>, CircuitError> {
        let mut results = Vec::new();
        let mut current_time = 0.0;

        while current_time < self.max_time {
            // Perform DC analysis at each timestep
            let result = self.circuit_solver.dc_analysis(circuit)?;
            results.push(result);
            current_time += self.timestep;
        }

        Ok(results)
    }
}

// ============================================================================
// AC ANALYSIS
// ============================================================================

pub struct ACSolver {
    circuit_solver: CircuitSolver,
    start_frequency: f64,
    stop_frequency: f64,
    points_per_decade: usize,
}

impl ACSolver {
    pub fn new(start_frequency: f64, stop_frequency: f64, points_per_decade: usize) -> Self {
        Self {
            circuit_solver: CircuitSolver::new(),
            start_frequency,
            stop_frequency,
            points_per_decade,
        }
    }

    pub fn solve(&self, circuit: &Circuit) -> Result<Vec<SimulationResult>, CircuitError> {
        // Convert capacitors and inductors to complex impedances
        // Perform frequency sweep
        // This is a simplified version - full AC analysis requires complex arithmetic
        let mut results = Vec::new();

        let decades = (self.stop_frequency / self.start_frequency).log10();
        let total_points = (decades * self.points_per_decade as f64) as usize;

        for i in 0..total_points {
            let _frequency = self.start_frequency * (10.0_f64).powf(i as f64 / self.points_per_decade as f64);

            // Perform AC analysis at this frequency
            // This is a placeholder - full implementation requires complex matrix solver
            let result = self.circuit_solver.dc_analysis(circuit)?;
            results.push(result);
        }

        Ok(results)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_simple_resistor_circuit() {
        let mut nodes = HashMap::new();
        nodes.insert("n0".to_string(), Node {
            id: "n0".to_string(),
            voltage: 0.0,
            is_ground: true,
            is_power: false,
        });
        nodes.insert("n1".to_string(), Node {
            id: "n1".to_string(),
            voltage: 0.0,
            is_ground: false,
            is_power: false,
        });

        let components = vec![
            Component {
                id: "r1".to_string(),
                component_type: ComponentType::VoltageSource,
                nodes: vec!["n1".to_string(), "n0".to_string()],
                value: 5.0,
                parameters: HashMap::new(),
            },
            Component {
                id: "r2".to_string(),
                component_type: ComponentType::Resistor,
                nodes: vec!["n1".to_string(), "n0".to_string()],
                value: 1000.0,
                parameters: HashMap::new(),
            },
        ];

        let circuit = Circuit {
            nodes,
            components,
            ground_node: "n0".to_string(),
        };

        let solver = CircuitSolver::new();
        let result = solver.dc_analysis(&circuit).unwrap();

        assert!(result.converged);
        assert_eq!(result.iterations, 1);
    }
}
