use crate::components::{BOMGenerationEngine, BOMReport, ComponentRegistry};
use crate::pcb::{CopperRegion, PCBProject, TraceSegment, Via};
use crate::schematic::SchematicGraph;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GerberLayerFile {
    pub layer_id: String,
    pub file_name: String,
    pub content: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct DrillHit {
    pub x_mm: f64,
    pub y_mm: f64,
    pub drill_mm: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct DrillFileExport {
    pub file_name: String,
    pub content: String,
    pub hit_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct PickPlaceEntry {
    pub reference: String,
    pub package_name: String,
    pub x_mm: f64,
    pub y_mm: f64,
    pub rotation_deg: f64,
    pub side: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct PickPlaceFile {
    pub file_name: String,
    pub entries: Vec<PickPlaceEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ManufacturingArchive {
    pub gerbers: Vec<GerberLayerFile>,
    pub drill: DrillFileExport,
    pub pick_place: PickPlaceFile,
    pub bom: BOMReport,
    pub manifest: BTreeMap<String, String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct NetlistDocument {
    pub nets: BTreeMap<String, Vec<String>>,
}

#[derive(Debug, Clone, Default)]
pub struct GerberGenerationPipeline;

impl GerberGenerationPipeline {
    pub fn generate(&self, pcb: &PCBProject) -> Vec<GerberLayerFile> {
        let mut layers = Vec::new();
        for layer in &pcb.layer_stack.layers {
            let mut content = String::from("G04 NEXUS LAB RS-274X*\n%FSLAX24Y24*%\n%MOMM*%\n");
            content.push_str(&format!("G04 Layer:{}*\n", layer.id));

            for trace in pcb.geometry.traces.values().filter(|trace| trace.layer == layer.id) {
                content.push_str(&trace_to_gerber(trace));
            }
            for region in pcb
                .geometry
                .copper_regions
                .values()
                .filter(|region| region.layer == layer.id)
            {
                content.push_str(&region_to_gerber(region));
            }

            content.push_str("M02*\n");
            layers.push(GerberLayerFile {
                layer_id: layer.id.clone(),
                file_name: format!("{}.gbr", layer.id),
                content,
            });
        }
        layers
    }
}

#[derive(Debug, Clone, Default)]
pub struct DrillFileExporter;

impl DrillFileExporter {
    pub fn export(&self, pcb: &PCBProject) -> DrillFileExport {
        let mut hits = pcb.geometry.vias.values().cloned().collect::<Vec<Via>>();
        hits.sort_by(|left, right| {
            left.drill_mm
                .partial_cmp(&right.drill_mm)
                .unwrap_or(std::cmp::Ordering::Equal)
                .then_with(|| left.id.cmp(&right.id))
        });

        let mut content = String::from("M48\nMETRIC,TZ\n");
        let mut tool_index = 1usize;
        let mut tool_map = BTreeMap::<String, usize>::new();
        for via in &hits {
            let key = format!("{:.3}", via.drill_mm);
            tool_map.entry(key).or_insert_with(|| {
                let current = tool_index;
                tool_index += 1;
                current
            });
        }
        for (drill, tool) in &tool_map {
            content.push_str(&format!("T{tool:02}C{drill}\n"));
        }
        content.push_str("%\n");
        for via in &hits {
            let key = format!("{:.3}", via.drill_mm);
            if let Some(tool) = tool_map.get(&key) {
                content.push_str(&format!("T{tool:02}\nX{:.3}Y{:.3}\n", via.x, via.y));
            }
        }
        content.push_str("M30\n");

        DrillFileExport {
            file_name: "drill.drl".to_string(),
            content,
            hit_count: hits.len(),
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct PickPlaceExporter;

impl PickPlaceExporter {
    pub fn export(
        &self,
        schematic: &SchematicGraph,
        registry: Option<&ComponentRegistry>,
    ) -> PickPlaceFile {
        let mut entries = Vec::new();
        for component in schematic.components.values() {
            let x = component
                .attributes
                .get("xMm")
                .and_then(|value| value.parse::<f64>().ok())
                .unwrap_or(0.0);
            let y = component
                .attributes
                .get("yMm")
                .and_then(|value| value.parse::<f64>().ok())
                .unwrap_or(0.0);
            let rotation = component
                .attributes
                .get("rotationDeg")
                .and_then(|value| value.parse::<f64>().ok())
                .unwrap_or(0.0);
            let package_name = registry
                .and_then(|registry| registry.entries.get(&component.symbol_id))
                .and_then(|entry| entry.footprint.as_ref())
                .map(|footprint| footprint.package_name.clone())
                .unwrap_or_else(|| "UNASSIGNED".to_string());
            entries.push(PickPlaceEntry {
                reference: component.id.clone(),
                package_name,
                x_mm: x,
                y_mm: y,
                rotation_deg: rotation,
                side: "Top".to_string(),
            });
        }
        PickPlaceFile {
            file_name: "pick-place.csv".to_string(),
            entries,
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct ManufacturingArchiveBuilder {
    gerber: GerberGenerationPipeline,
    drill: DrillFileExporter,
    pick_place: PickPlaceExporter,
    bom: BOMGenerationEngine,
}

impl ManufacturingArchiveBuilder {
    pub fn build(
        &self,
        schematic: &SchematicGraph,
        pcb: &PCBProject,
        registry: Option<&ComponentRegistry>,
    ) -> ManufacturingArchive {
        ManufacturingArchive {
            gerbers: self.gerber.generate(pcb),
            drill: self.drill.export(pcb),
            pick_place: self.pick_place.export(schematic, registry),
            bom: self.bom.generate(schematic, pcb, registry),
            manifest: BTreeMap::from([
                ("format".to_string(), "nexus-manufacturing-v1".to_string()),
                ("boardWidthMm".to_string(), format!("{:.3}", pcb.width_mm)),
                ("boardHeightMm".to_string(), format!("{:.3}", pcb.height_mm)),
            ]),
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct NetlistImportPipeline;

impl NetlistImportPipeline {
    pub fn export_netlist(&self, schematic: &SchematicGraph) -> NetlistDocument {
        let mut nets = BTreeMap::<String, Vec<String>>::new();
        for component in schematic.components.values() {
            for pin in &component.pins {
                if let Some(net) = &pin.net {
                    nets.entry(net.clone())
                        .or_default()
                        .push(format!("{}.{}", component.id, pin.pin_name));
                }
            }
        }
        for members in nets.values_mut() {
            members.sort();
            members.dedup();
        }
        NetlistDocument { nets }
    }
}

#[derive(Debug, Clone, Default)]
pub struct KiCadImportFoundation;

impl KiCadImportFoundation {
    pub fn parse_netlist(&self, payload: &str) -> NetlistDocument {
        let mut nets = BTreeMap::<String, Vec<String>>::new();
        for line in payload.lines() {
            let Some((net, rest)) = line.split_once(':') else {
                continue;
            };
            nets.insert(
                net.trim().to_string(),
                rest.split(',')
                    .map(str::trim)
                    .filter(|value| !value.is_empty())
                    .map(str::to_string)
                    .collect(),
            );
        }
        NetlistDocument { nets }
    }
}

#[derive(Debug, Clone, Default)]
pub struct IPC2581Foundation;

impl IPC2581Foundation {
    pub fn export_summary(&self, archive: &ManufacturingArchive) -> String {
        format!(
            "<IPC2581><Layers>{}</Layers><Drills>{}</Drills><Placements>{}</Placements></IPC2581>",
            archive.gerbers.len(),
            archive.drill.hit_count,
            archive.pick_place.entries.len()
        )
    }
}

#[derive(Debug, Clone, Default)]
pub struct EDIFFoundation;

impl EDIFFoundation {
    pub fn export_netlist(&self, netlist: &NetlistDocument) -> String {
        let mut output = String::from("(edif NEXUS_NETLIST\n");
        for (net, members) in &netlist.nets {
            output.push_str(&format!("  (net {net} (joined {}))\n", members.join(" ")));
        }
        output.push_str(")\n");
        output
    }
}

fn trace_to_gerber(trace: &TraceSegment) -> String {
    let mut output = format!("G04 Trace:{} net:{}*\n", trace.id, trace.net);
    for point in &trace.points {
        output.push_str(&format!("X{:.4}Y{:.4}D01*\n", point.x, point.y));
    }
    output
}

fn region_to_gerber(region: &CopperRegion) -> String {
    let mut output = format!("G36*\nG04 Copper:{} net:{}*\n", region.id, region.net);
    for point in &region.polygon {
        output.push_str(&format!("X{:.4}Y{:.4}D01*\n", point.x, point.y));
    }
    output.push_str("G37*\n");
    output
}
