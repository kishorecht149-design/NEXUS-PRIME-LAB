use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, PartialOrd, Ord)]
pub enum RuleSeverity {
    Info,
    Warning,
    Error,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuleViolation {
    pub code: String,
    pub severity: RuleSeverity,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PinBinding {
    pub pin_id: String,
    pub pin_name: String,
    pub pin_type: String,
    pub net: Option<String>,
    #[serde(default)]
    pub voltage_domain: Option<String>,
    #[serde(default)]
    pub bus: Option<String>,
    #[serde(default)]
    pub bus_index: Option<u32>,
    #[serde(default)]
    pub differential_pair: Option<String>,
    #[serde(default)]
    pub aliases: Vec<String>,
    #[serde(default)]
    pub local_label: Option<String>,
    #[serde(default)]
    pub global_label: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SchematicComponentInstance {
    pub id: String,
    pub symbol_id: String,
    pub sheet_path: String,
    pub attributes: BTreeMap<String, String>,
    pub pins: Vec<PinBinding>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SymbolDefinition {
    pub id: String,
    pub name: String,
    pub pin_names: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct SymbolRegistry {
    pub symbols: BTreeMap<String, SymbolDefinition>,
}

impl SymbolRegistry {
    pub fn register(&mut self, symbol: SymbolDefinition) {
        self.symbols.insert(symbol.id.clone(), symbol);
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct DesignBlockDefinition {
    pub id: String,
    pub title: String,
    pub sheet_path: String,
    pub component_ids: Vec<String>,
    pub parameters: BTreeMap<String, String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct DesignBlockRegistry {
    pub blocks: BTreeMap<String, DesignBlockDefinition>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SymbolVariant {
    pub symbol_id: String,
    pub variant_name: String,
    pub overrides: BTreeMap<String, String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SymbolVariantEngine {
    pub variants: BTreeMap<String, Vec<SymbolVariant>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HierarchicalSheet {
    pub path: String,
    pub title: String,
    pub components: Vec<String>,
    pub children: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SchematicWire {
    pub id: String,
    pub net: Option<String>,
    pub points: Vec<crate::pcb::PcbPoint>,
    pub sheet_path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct SchematicGraph {
    pub components: BTreeMap<String, SchematicComponentInstance>,
    pub sheets: BTreeMap<String, HierarchicalSheet>,
    pub wires: BTreeMap<String, SchematicWire>,
    #[serde(default)]
    pub design_blocks: DesignBlockRegistry,
    #[serde(default)]
    pub symbol_variants: SymbolVariantEngine,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SchematicPinRef {
    pub component_id: String,
    pub pin_id: String,
    pub pin_name: String,
    pub pin_type: String,
    pub sheet_path: String,
    pub voltage_domain: Option<String>,
    pub differential_pair: Option<String>,
    pub bus: Option<String>,
    pub bus_index: Option<u32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ElectricalNode {
    pub net: String,
    pub sheet_path: String,
    pub pin_count: usize,
    pub aliases: Vec<String>,
    pub voltage_domains: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct NetGraph {
    pub nodes: BTreeMap<String, ElectricalNode>,
    pub adjacency: BTreeMap<String, BTreeSet<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct NetResolution {
    pub nets: BTreeMap<String, Vec<SchematicPinRef>>,
    pub floating_pins: Vec<SchematicPinRef>,
    pub net_graph: NetGraph,
    pub aliases: BTreeMap<String, String>,
    pub bus_members: BTreeMap<String, BTreeSet<u32>>,
    pub differential_pairs: BTreeMap<String, Vec<String>>,
    pub voltage_domains: BTreeMap<String, BTreeSet<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ERCReport {
    pub component_count: usize,
    pub net_count: usize,
    pub violations: Vec<RuleViolation>,
}

#[derive(Debug, Clone, Default)]
pub struct NetResolver;

impl NetResolver {
    pub fn resolve(&self, schematic: &SchematicGraph) -> NetResolution {
        let mut resolution = NetResolution::default();
        let mut groups = AliasUnionFind::default();
        let sheet_resolver = HierarchicalSheetResolver;
        let flattened_sheets = sheet_resolver.flatten(schematic);

        for component in schematic.components.values() {
            for pin in &component.pins {
                if let Some(label) = pin_label(pin, &component.sheet_path) {
                    groups.ensure(&label);
                    for alias in pin.aliases.iter().cloned() {
                        groups.union(&label, &alias);
                    }
                    if let Some(global) = &pin.global_label {
                        groups.union(&label, global);
                    }
                }
            }
        }

        for wire in schematic.wires.values() {
            if let Some(net) = &wire.net {
                groups.ensure(net);
            }
        }

        for component in schematic.components.values() {
            for pin in &component.pins {
                let pin_ref = SchematicPinRef {
                    component_id: component.id.clone(),
                    pin_id: pin.pin_id.clone(),
                    pin_name: pin.pin_name.clone(),
                    pin_type: pin.pin_type.clone(),
                    sheet_path: component.sheet_path.clone(),
                    voltage_domain: pin.voltage_domain.clone(),
                    differential_pair: pin.differential_pair.clone(),
                    bus: pin.bus.clone(),
                    bus_index: pin.bus_index,
                };

                match pin_label(pin, &component.sheet_path) {
                    Some(label) => {
                        let canonical = groups.canonical(&label);
                        resolution
                            .aliases
                            .insert(label.clone(), canonical.clone());
                        resolution
                            .nets
                            .entry(canonical.clone())
                            .or_default()
                            .push(pin_ref.clone());
                        resolution
                            .net_graph
                            .adjacency
                            .entry(canonical.clone())
                            .or_default()
                            .insert(format!("{}.{}", pin_ref.component_id, pin_ref.pin_name));
                        resolution
                            .voltage_domains
                            .entry(canonical.clone())
                            .or_default()
                            .extend(pin_ref.voltage_domain.iter().cloned());
                        if let (Some(bus), Some(index)) = (&pin_ref.bus, pin_ref.bus_index) {
                            resolution
                                .bus_members
                                .entry(bus.clone())
                                .or_default()
                                .insert(index);
                        }
                        if let Some(pair) = &pin_ref.differential_pair {
                            resolution
                                .differential_pairs
                                .entry(pair_root(pair))
                                .or_default()
                                .push(canonical);
                        }
                    }
                    None => resolution.floating_pins.push(pin_ref),
                }
            }
        }

        for (net, pins) in &resolution.nets {
            let sheet_path = pins
                .first()
                .map(|pin| pin.sheet_path.clone())
                .unwrap_or_else(|| "/".to_string());
            let aliases = resolution
                .aliases
                .iter()
                .filter(|(_, canonical)| *canonical == net)
                .map(|(label, _)| label.clone())
                .collect::<Vec<_>>();
            let voltage_domains = resolution
                .voltage_domains
                .get(net)
                .cloned()
                .unwrap_or_default()
                .into_iter()
                .collect::<Vec<_>>();
            resolution.net_graph.nodes.insert(
                net.clone(),
                ElectricalNode {
                    net: net.clone(),
                    sheet_path,
                    pin_count: pins.len(),
                    aliases,
                    voltage_domains,
                },
            );
        }

        for sheet in flattened_sheets.windows(2) {
            if let [left, right] = sheet {
                resolution
                    .net_graph
                    .adjacency
                    .entry(left.clone())
                    .or_default()
                    .insert(right.clone());
            }
        }

        for values in resolution.differential_pairs.values_mut() {
            values.sort();
            values.dedup();
        }

        resolution
    }
}

#[derive(Debug, Clone, Default)]
pub struct PinConnectivityEngine;

impl PinConnectivityEngine {
    pub fn net_pin_counts(&self, resolved: &NetResolution) -> BTreeMap<String, usize> {
        resolved
            .nets
            .iter()
            .map(|(net, pins)| (net.clone(), pins.len()))
            .collect()
    }
}

#[derive(Debug, Clone, Default)]
pub struct HierarchicalSheetResolver;

impl HierarchicalSheetResolver {
    pub fn flatten(&self, schematic: &SchematicGraph) -> Vec<String> {
        let mut paths = schematic.sheets.keys().cloned().collect::<Vec<_>>();
        paths.sort();
        paths
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct HierarchicalProjectGraph {
    pub sheets: Vec<String>,
    pub block_dependencies: BTreeMap<String, Vec<String>>,
}

#[derive(Debug, Clone, Default)]
pub struct ReusableSheetSystem;

impl ReusableSheetSystem {
    pub fn project_graph(&self, schematic: &SchematicGraph) -> HierarchicalProjectGraph {
        let mut sheets = schematic.sheets.keys().cloned().collect::<Vec<_>>();
        sheets.sort();
        let mut block_dependencies = BTreeMap::<String, Vec<String>>::new();
        for (block_id, block) in &schematic.design_blocks.blocks {
            let mut dependencies = vec![block.sheet_path.clone()];
            dependencies.extend(
                schematic
                    .sheets
                    .get(&block.sheet_path)
                    .map(|sheet| sheet.children.clone())
                    .unwrap_or_default(),
            );
            dependencies.sort();
            dependencies.dedup();
            block_dependencies.insert(block_id.clone(), dependencies);
        }
        HierarchicalProjectGraph {
            sheets,
            block_dependencies,
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct GraphPropagationEngine;

impl GraphPropagationEngine {
    pub fn propagate(&self, graph: &NetGraph, seed_net: &str) -> Vec<String> {
        let mut visited = BTreeSet::new();
        let mut frontier = vec![seed_net.to_string()];

        while let Some(current) = frontier.pop() {
            if !visited.insert(current.clone()) {
                continue;
            }
            for adjacent in graph.adjacency.get(&current).cloned().unwrap_or_default() {
                frontier.push(adjacent);
            }
        }

        visited.into_iter().collect()
    }
}

#[derive(Debug, Clone, Default)]
pub struct ElectricalRuleEngine;

impl ElectricalRuleEngine {
    pub fn run(&self, schematic: &SchematicGraph, resolved: &NetResolution) -> ERCReport {
        let mut violations = Vec::new();

        for pin in &resolved.floating_pins {
            violations.push(RuleViolation {
                code: "ERC-001".to_string(),
                severity: RuleSeverity::Warning,
                message: format!("{}.{} is unconnected", pin.component_id, pin.pin_name),
            });
        }

        for (net, pins) in &resolved.nets {
            let mut power = 0usize;
            let mut ground = 0usize;
            let mut outputs = BTreeSet::new();

            for pin in pins {
                let kind = pin.pin_type.to_ascii_lowercase();
                if kind == "power" {
                    power += 1;
                }
                if kind == "ground" {
                    ground += 1;
                }
                if kind == "output" {
                    outputs.insert(format!("{}.{}", pin.component_id, pin.pin_name));
                }
            }

            if power > 0 && ground > 0 {
                violations.push(RuleViolation {
                    code: "ERC-010".to_string(),
                    severity: RuleSeverity::Error,
                    message: format!("{net} contains both power and ground references"),
                });
            }

            if outputs.len() > 1 {
                violations.push(RuleViolation {
                    code: "ERC-020".to_string(),
                    severity: RuleSeverity::Error,
                    message: format!(
                        "{net} is driven by multiple outputs ({})",
                        outputs.into_iter().collect::<Vec<_>>().join(", ")
                    ),
                });
            }

            if pins.len() <= 1 {
                violations.push(RuleViolation {
                    code: "ERC-030".to_string(),
                    severity: RuleSeverity::Warning,
                    message: format!("{net} is floating with only one connection"),
                });
            }

            if let Some(domains) = resolved.voltage_domains.get(net) {
                if domains.len() > 1 {
                    violations.push(RuleViolation {
                        code: "ERC-040".to_string(),
                        severity: RuleSeverity::Error,
                        message: format!(
                            "{net} crosses voltage domains ({})",
                            domains.iter().cloned().collect::<Vec<_>>().join(", ")
                        ),
                    });
                }
            }
        }

        for (pair, members) in &resolved.differential_pairs {
            if members.len() != 2 {
                violations.push(RuleViolation {
                    code: "ERC-050".to_string(),
                    severity: RuleSeverity::Warning,
                    message: format!(
                        "Differential pair {pair} resolves to {} members instead of 2",
                        members.len()
                    ),
                });
            }
        }

        for (bus, members) in &resolved.bus_members {
            if let (Some(min), Some(max)) = (members.iter().next(), members.iter().next_back()) {
                let expected = (*max - *min + 1) as usize;
                if expected != members.len() {
                    violations.push(RuleViolation {
                        code: "ERC-060".to_string(),
                        severity: RuleSeverity::Warning,
                        message: format!(
                            "Bus {bus} has sparse membership [{}]",
                            members
                                .iter()
                                .map(u32::to_string)
                                .collect::<Vec<_>>()
                                .join(", ")
                        ),
                    });
                }
            }
        }

        for component in schematic.components.values() {
            for pin in &component.pins {
                if pin.pin_type.eq_ignore_ascii_case("input")
                    && pin.net.is_none()
                    && pin.global_label.is_none()
                    && pin.local_label.is_none()
                {
                    violations.push(RuleViolation {
                        code: "ERC-070".to_string(),
                        severity: RuleSeverity::Warning,
                        message: format!(
                            "{}.{} has no resolved driver or label assignment",
                            component.id, pin.pin_name
                        ),
                    });
                }
            }
        }

        ERCReport {
            component_count: schematic.components.len(),
            net_count: resolved.nets.len(),
            violations,
        }
    }
}

#[derive(Debug, Clone, Default)]
struct AliasUnionFind {
    parents: BTreeMap<String, String>,
}

impl AliasUnionFind {
    fn ensure(&mut self, value: &str) {
        self.parents
            .entry(value.to_string())
            .or_insert_with(|| value.to_string());
    }

    fn canonical(&self, value: &str) -> String {
        let mut current = value.to_string();
        while let Some(parent) = self.parents.get(&current) {
            if parent == &current {
                break;
            }
            current = parent.clone();
        }
        current
    }

    fn union(&mut self, left: &str, right: &str) {
        self.ensure(left);
        self.ensure(right);
        let left_root = self.canonical(left);
        let right_root = self.canonical(right);
        if left_root == right_root {
            return;
        }
        let canonical = left_root.clone().min(right_root.clone());
        let non_canonical = left_root.max(right_root);
        self.parents.insert(non_canonical, canonical.clone());
        self.parents.insert(canonical.clone(), canonical);
    }
}

fn pair_root(value: &str) -> String {
    value
        .trim_end_matches("_P")
        .trim_end_matches("_N")
        .trim_end_matches('+')
        .trim_end_matches('-')
        .to_string()
}

fn pin_label(pin: &PinBinding, sheet_path: &str) -> Option<String> {
    pin.net
        .clone()
        .or_else(|| pin.global_label.clone())
        .or_else(|| pin.local_label.as_ref().map(|label| format!("{sheet_path}::{label}")))
        .or_else(|| {
            match (&pin.bus, pin.bus_index) {
                (Some(bus), Some(index)) => Some(format!("{bus}[{index}]")),
                _ => None,
            }
        })
        .or_else(|| pin.aliases.first().cloned())
}
