use crate::pcb::{PcbPoint, TraceSegment, Via};
use crate::persistence::RuntimeSnapshot;
use crate::runtime::{RuntimeSchematicComponentInput, RuntimeTraceInput};
use crate::schematic::{PinBinding, SchematicComponentInstance, SchematicWire};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum RuntimeEntityDomain {
    Schematic,
    Pcb,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeSelectionMap {
    pub schematic: Vec<String>,
    pub pcb: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeWireInput {
    pub id: String,
    pub net: Option<String>,
    pub points: Vec<PcbPoint>,
    pub sheet_path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeViaInput {
    pub id: String,
    pub net: String,
    pub x: f64,
    pub y: f64,
    pub drill_mm: f64,
    pub diameter_mm: f64,
    pub layers: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", tag = "kind")]
pub enum EngineeringMutation {
    SchematicPlaceSymbol {
        component: RuntimeSchematicComponentInput,
    },
    SchematicCreateWire {
        wire: RuntimeWireInput,
    },
    SchematicUpdatePinNet {
        component_id: String,
        pin_id: String,
        net: Option<String>,
    },
    SchematicDeleteEntity {
        entity_id: String,
    },
    SchematicRenameNet {
        from_net: String,
        to_net: String,
    },
    SchematicRotateSymbol {
        component_id: String,
        rotation_deg: i32,
    },
    SchematicTransformSymbol {
        component_id: String,
        x: f64,
        y: f64,
        rotation_deg: i32,
    },
    PcbCreateTrace {
        trace: RuntimeTraceInput,
    },
    PcbPlaceVia {
        via: RuntimeViaInput,
    },
    PcbUpdateTrace {
        trace_id: String,
        width_mm: Option<f64>,
        points: Option<Vec<PcbPoint>>,
    },
    PcbDeleteEntity {
        entity_id: String,
    },
    SelectionSet {
        domain: RuntimeEntityDomain,
        selected_ids: Vec<String>,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeEditTransaction {
    pub transaction_id: String,
    pub label: String,
    pub mutations: Vec<EngineeringMutation>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", tag = "kind")]
pub enum RuntimePatch {
    SchematicComponentUpserted {
        component: SchematicComponentInstance,
    },
    SchematicWireUpserted {
        wire: SchematicWire,
    },
    SchematicPinNetUpdated {
        component_id: String,
        pin_id: String,
        net: Option<String>,
    },
    PcbTraceUpserted {
        trace: TraceSegment,
    },
    PcbViaUpserted {
        via: Via,
    },
    EntityDeleted {
        domain: RuntimeEntityDomain,
        entity_id: String,
    },
    SelectionUpdated {
        domain: RuntimeEntityDomain,
        selected_ids: Vec<String>,
    },
    ViewportInvalidated {
        domain: RuntimeEntityDomain,
        entity_ids: Vec<String>,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimePatchProtocol {
    pub transaction_id: String,
    pub revision: u64,
    pub patches: Vec<RuntimePatch>,
    pub dirty_entities: Vec<String>,
    pub snapshot: RuntimeSnapshot,
}

#[derive(Debug, Clone)]
pub struct HistoryRecord {
    pub forward: RuntimeEditTransaction,
    pub inverse: RuntimeEditTransaction,
}

#[derive(Debug, Clone, Default)]
pub struct RuntimeHistoryEngine {
    undo_stack: Vec<HistoryRecord>,
    redo_stack: Vec<HistoryRecord>,
}

impl RuntimeHistoryEngine {
    pub fn push(&mut self, record: HistoryRecord) {
        self.undo_stack.push(record);
        self.redo_stack.clear();
    }

    pub fn pop_undo(&mut self) -> Option<HistoryRecord> {
        let record = self.undo_stack.pop()?;
        self.redo_stack.push(record.clone());
        Some(record)
    }

    pub fn pop_redo(&mut self) -> Option<HistoryRecord> {
        let record = self.redo_stack.pop()?;
        self.undo_stack.push(record.clone());
        Some(record)
    }

    pub fn clear(&mut self) {
        self.undo_stack.clear();
        self.redo_stack.clear();
    }
}

impl RuntimeSchematicComponentInput {
    pub fn to_instance(&self) -> SchematicComponentInstance {
        SchematicComponentInstance {
            id: self.id.clone(),
            symbol_id: self.symbol_id.clone(),
            sheet_path: self.sheet_path.clone(),
            attributes: Default::default(),
            pins: self
                .pins
                .iter()
                .map(|pin| PinBinding {
                    pin_id: pin.id.clone(),
                    pin_name: pin.name.clone(),
                    pin_type: pin.pin_type.clone(),
                    net: pin.net.clone(),
                    voltage_domain: pin.voltage_domain.clone(),
                    bus: pin.bus.clone(),
                    bus_index: pin.bus_index,
                    differential_pair: pin.differential_pair.clone(),
                    aliases: pin.aliases.clone(),
                    local_label: pin.local_label.clone(),
                    global_label: pin.global_label.clone(),
                })
                .collect(),
        }
    }
}

impl RuntimeTraceInput {
    pub fn to_trace_segment(&self) -> TraceSegment {
        TraceSegment {
            id: self.id.clone(),
            net: self.net.clone(),
            layer: self.layer.clone(),
            width_mm: self.width_mm,
            points: self.points.clone(),
        }
    }
}

impl RuntimeWireInput {
    pub fn to_wire(&self) -> SchematicWire {
        SchematicWire {
            id: self.id.clone(),
            net: self.net.clone(),
            points: self.points.clone(),
            sheet_path: self.sheet_path.clone(),
        }
    }
}

impl RuntimeViaInput {
    pub fn to_via(&self) -> Via {
        Via {
            id: self.id.clone(),
            net: self.net.clone(),
            x: self.x,
            y: self.y,
            drill_mm: self.drill_mm,
            diameter_mm: self.diameter_mm,
            layers: self.layers.clone(),
        }
    }

    pub fn radius_mm(&self) -> f64 {
        self.diameter_mm / 2.0
    }
}
