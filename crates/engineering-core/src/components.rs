use crate::pcb::PCBProject;
use crate::schematic::SchematicGraph;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SupplierPart {
    pub supplier: String,
    pub sku: String,
    pub manufacturer: String,
    pub manufacturer_part_number: String,
    pub unit_price_usd: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct FootprintLink {
    pub symbol_id: String,
    pub footprint_id: String,
    pub package_name: String,
    pub pin_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ComponentRegistryEntry {
    pub symbol_id: String,
    pub symbol_name: String,
    pub default_value: Option<String>,
    pub footprint: Option<FootprintLink>,
    pub suppliers: Vec<SupplierPart>,
    pub attributes: BTreeMap<String, String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ComponentRegistry {
    pub entries: BTreeMap<String, ComponentRegistryEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct BOMLineItem {
    pub symbol_id: String,
    pub symbol_name: String,
    pub references: Vec<String>,
    pub quantity: usize,
    pub footprint_id: Option<String>,
    pub package_name: Option<String>,
    pub manufacturer_part_number: Option<String>,
    pub supplier: Option<String>,
    pub supplier_sku: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct BOMReport {
    pub items: Vec<BOMLineItem>,
    pub missing_footprints: Vec<String>,
    pub unlinked_symbols: Vec<String>,
}

#[derive(Debug, Clone, Default)]
pub struct FootprintLinker;

impl FootprintLinker {
    pub fn validate(&self, schematic: &SchematicGraph, registry: &ComponentRegistry) -> BOMReport {
        let mut missing_footprints = Vec::new();
        let mut unlinked_symbols = Vec::new();
        let mut groups: BTreeMap<String, BOMLineItem> = BTreeMap::new();

        for component in schematic.components.values() {
            let Some(entry) = registry.entries.get(&component.symbol_id) else {
                unlinked_symbols.push(component.id.clone());
                continue;
            };

            let key = component.symbol_id.clone();
            let item = groups.entry(key).or_insert_with(|| BOMLineItem {
                symbol_id: entry.symbol_id.clone(),
                symbol_name: entry.symbol_name.clone(),
                references: Vec::new(),
                quantity: 0,
                footprint_id: entry.footprint.as_ref().map(|value| value.footprint_id.clone()),
                package_name: entry.footprint.as_ref().map(|value| value.package_name.clone()),
                manufacturer_part_number: entry
                    .suppliers
                    .first()
                    .map(|supplier| supplier.manufacturer_part_number.clone()),
                supplier: entry.suppliers.first().map(|supplier| supplier.supplier.clone()),
                supplier_sku: entry.suppliers.first().map(|supplier| supplier.sku.clone()),
            });

            item.quantity += 1;
            item.references.push(component.id.clone());

            if entry.footprint.is_none() {
                missing_footprints.push(component.id.clone());
            }
        }

        for item in groups.values_mut() {
            item.references.sort();
        }

        BOMReport {
            items: groups.into_values().collect(),
            missing_footprints,
            unlinked_symbols,
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct SupplierMetadataSystem;

impl SupplierMetadataSystem {
    pub fn infer_registry(&self, schematic: &SchematicGraph, pcb: &PCBProject) -> ComponentRegistry {
        let mut entries = BTreeMap::new();
        let routed_nets = pcb
            .geometry
            .traces
            .values()
            .map(|trace| trace.net.clone())
            .collect::<BTreeSet<_>>();

        for component in schematic.components.values() {
            let pin_count = component.pins.len();
            let package = if pin_count >= 24 {
                "QFN-32"
            } else if pin_count >= 8 {
                "TSSOP-16"
            } else {
                "0603"
            };
            let footprint_id = format!("{}-{package}", component.symbol_id);
            let connectivity = component
                .pins
                .iter()
                .filter_map(|pin| pin.net.clone())
                .filter(|net| routed_nets.contains(net))
                .count();

            entries.entry(component.symbol_id.clone()).or_insert(ComponentRegistryEntry {
                symbol_id: component.symbol_id.clone(),
                symbol_name: component
                    .attributes
                    .get("designator")
                    .cloned()
                    .unwrap_or_else(|| component.symbol_id.clone()),
                default_value: component.attributes.get("value").cloned(),
                footprint: Some(FootprintLink {
                    symbol_id: component.symbol_id.clone(),
                    footprint_id: footprint_id.clone(),
                    package_name: package.to_string(),
                    pin_count,
                }),
                suppliers: vec![SupplierPart {
                    supplier: "InternalCatalog".to_string(),
                    sku: format!("{}-{}", component.symbol_id, package),
                    manufacturer: component
                        .attributes
                        .get("manufacturer")
                        .cloned()
                        .unwrap_or_else(|| "Generic".to_string()),
                    manufacturer_part_number: format!("{}-{}P{}", component.symbol_id, package, pin_count),
                    unit_price_usd: Some((pin_count.max(1) as f64 * 0.07) + (connectivity as f64 * 0.01)),
                }],
                attributes: component.attributes.clone(),
            });
        }

        ComponentRegistry { entries }
    }
}

#[derive(Debug, Clone, Default)]
pub struct BOMGenerationEngine {
    linker: FootprintLinker,
    supplier_metadata: SupplierMetadataSystem,
}

impl BOMGenerationEngine {
    pub fn generate(
        &self,
        schematic: &SchematicGraph,
        pcb: &PCBProject,
        registry: Option<&ComponentRegistry>,
    ) -> BOMReport {
        let inferred;
        let active_registry = match registry {
            Some(registry) => registry,
            None => {
                inferred = self.supplier_metadata.infer_registry(schematic, pcb);
                &inferred
            }
        };
        self.linker.validate(schematic, active_registry)
    }
}
