use crate::ai::RouteAdvice;
use crate::constraints::ConstraintExecutionReport;
use crate::intelligence::{DigitalTwinReport, TelemetryIntelligenceReport};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum AgentTaskKind {
    DrcReview,
    TelemetryInvestigation,
    ManufacturingAudit,
    RoutingOptimization,
    DigitalTwinAnalysis,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentExecutionRequest {
    pub task: AgentTaskKind,
    pub goal: String,
    pub requires_approval: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct AgentPlanStep {
    pub title: String,
    pub destructive: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct AgentExecutionReport {
    pub summary: String,
    pub steps: Vec<AgentPlanStep>,
    pub blocked_on_approval: bool,
}

#[derive(Debug, Clone, Default)]
pub struct RuntimeWorkflowPlanner;

impl RuntimeWorkflowPlanner {
    pub fn plan(&self, request: &AgentExecutionRequest) -> Vec<AgentPlanStep> {
        let mut steps = vec![AgentPlanStep {
            title: format!("Assess task goal: {}", request.goal),
            destructive: false,
        }];
        match request.task {
            AgentTaskKind::DrcReview => steps.push(AgentPlanStep {
                title: "Review DRC and related routing constraints".to_string(),
                destructive: false,
            }),
            AgentTaskKind::TelemetryInvestigation => steps.push(AgentPlanStep {
                title: "Cluster anomalies and correlate channels".to_string(),
                destructive: false,
            }),
            AgentTaskKind::ManufacturingAudit => steps.push(AgentPlanStep {
                title: "Check BOM/manufacturing inconsistencies".to_string(),
                destructive: false,
            }),
            AgentTaskKind::RoutingOptimization => steps.push(AgentPlanStep {
                title: "Generate non-authoritative routing guidance".to_string(),
                destructive: false,
            }),
            AgentTaskKind::DigitalTwinAnalysis => steps.push(AgentPlanStep {
                title: "Compare physical telemetry with simulated behavior".to_string(),
                destructive: false,
            }),
        }
        steps
    }
}

#[derive(Debug, Clone, Default)]
pub struct AutonomousAnalysisPipeline;

impl AutonomousAnalysisPipeline {
    pub fn summarize(
        &self,
        telemetry: &TelemetryIntelligenceReport,
        constraints: &ConstraintExecutionReport,
        routing: &RouteAdvice,
        twin: &DigitalTwinReport,
    ) -> String {
        format!(
            "Telemetry anomalies: {}. Constraint violations: {}. Routing congestion risk: {:.2}. Digital twin divergence: {:.2}.",
            telemetry.anomalies.len(),
            constraints.violations.len(),
            routing.congestion_risk,
            twin.divergence_score
        )
    }
}

#[derive(Debug, Clone, Default)]
pub struct MultiStepEngineeringExecutor {
    planner: RuntimeWorkflowPlanner,
    analysis: AutonomousAnalysisPipeline,
}

impl MultiStepEngineeringExecutor {
    pub fn execute(
        &self,
        request: AgentExecutionRequest,
        telemetry: &TelemetryIntelligenceReport,
        constraints: &ConstraintExecutionReport,
        routing: &RouteAdvice,
        twin: &DigitalTwinReport,
    ) -> AgentExecutionReport {
        let steps = self.planner.plan(&request);
        let blocked_on_approval = request.requires_approval && steps.iter().any(|step| step.destructive);
        AgentExecutionReport {
            summary: self.analysis.summarize(telemetry, constraints, routing, twin),
            steps,
            blocked_on_approval,
        }
    }
}
