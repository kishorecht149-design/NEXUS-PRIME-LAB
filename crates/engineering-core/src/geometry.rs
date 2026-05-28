use crate::pcb::PcbPoint;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GeometryBounds {
    pub min_x: f64,
    pub min_y: f64,
    pub max_x: f64,
    pub max_y: f64,
}

impl GeometryBounds {
    pub fn from_points(points: &[PcbPoint]) -> Option<Self> {
        let first = points.first()?;
        let mut bounds = Self {
            min_x: first.x,
            min_y: first.y,
            max_x: first.x,
            max_y: first.y,
        };

        for point in points {
            bounds.min_x = bounds.min_x.min(point.x);
            bounds.min_y = bounds.min_y.min(point.y);
            bounds.max_x = bounds.max_x.max(point.x);
            bounds.max_y = bounds.max_y.max(point.y);
        }

        Some(bounds)
    }

    pub fn expand(&self, margin: f64) -> Self {
        Self {
            min_x: self.min_x - margin,
            min_y: self.min_y - margin,
            max_x: self.max_x + margin,
            max_y: self.max_y + margin,
        }
    }

    pub fn intersects(&self, other: &Self) -> bool {
        !(self.max_x < other.min_x
            || self.min_x > other.max_x
            || self.max_y < other.min_y
            || self.min_y > other.max_y)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KeepoutGeometry {
    pub id: String,
    pub layer: String,
    pub polygon: Vec<PcbPoint>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CopperPolygon {
    pub id: String,
    pub net: String,
    pub layer: String,
    pub polygon: Vec<PcbPoint>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct SpatialAccelerationStructure {
    pub cell_size_mm: f64,
    pub cells: BTreeMap<String, BTreeSet<String>>,
}

impl SpatialAccelerationStructure {
    pub fn new(cell_size_mm: f64) -> Self {
        Self {
            cell_size_mm,
            cells: BTreeMap::new(),
        }
    }

    pub fn insert_bounds(&mut self, entity_id: &str, bounds: &GeometryBounds) {
        for key in grid_keys(bounds, self.cell_size_mm) {
            self.cells
                .entry(key)
                .or_default()
                .insert(entity_id.to_string());
        }
    }

    pub fn query_bounds(&self, bounds: &GeometryBounds) -> BTreeSet<String> {
        let mut hits = BTreeSet::new();
        for key in grid_keys(bounds, self.cell_size_mm) {
            if let Some(entries) = self.cells.get(&key) {
                hits.extend(entries.iter().cloned());
            }
        }
        hits
    }
}

#[derive(Debug, Clone, Default)]
pub struct GeometryKernel;

impl GeometryKernel {
    pub fn trace_bounds(&self, points: &[PcbPoint], width_mm: f64) -> Option<GeometryBounds> {
        GeometryBounds::from_points(points).map(|bounds| bounds.expand(width_mm / 2.0))
    }

    pub fn segment_distance(&self, a1: PcbPoint, a2: PcbPoint, b1: PcbPoint, b2: PcbPoint) -> f64 {
        point_to_segment_distance(a1, b1, b2)
            .min(point_to_segment_distance(a2, b1, b2))
            .min(point_to_segment_distance(b1, a1, a2))
            .min(point_to_segment_distance(b2, a1, a2))
    }

    pub fn minimum_polyline_distance(&self, left: &[PcbPoint], right: &[PcbPoint]) -> f64 {
        let mut minimum = f64::MAX;
        for left_segment in left.windows(2) {
            for right_segment in right.windows(2) {
                minimum = minimum.min(self.segment_distance(
                    left_segment[0],
                    left_segment[1],
                    right_segment[0],
                    right_segment[1],
                ));
            }
        }
        if minimum == f64::MAX { 0.0 } else { minimum }
    }

    pub fn point_in_polygon(&self, point: PcbPoint, polygon: &[PcbPoint]) -> bool {
        let mut inside = false;
        let mut j = polygon.len().saturating_sub(1);
        for i in 0..polygon.len() {
            let pi = polygon[i];
            let pj = polygon[j];
            let intersects = ((pi.y > point.y) != (pj.y > point.y))
                && (point.x
                    < (pj.x - pi.x) * (point.y - pi.y) / ((pj.y - pi.y).abs().max(f64::EPSILON))
                        + pi.x);
            if intersects {
                inside = !inside;
            }
            j = i;
        }
        inside
    }

    pub fn trace_intersects_polygon(&self, points: &[PcbPoint], polygon: &[PcbPoint]) -> bool {
        points.iter().copied().any(|point| self.point_in_polygon(point, polygon))
    }
}

fn grid_keys(bounds: &GeometryBounds, cell_size_mm: f64) -> Vec<String> {
    let start_x = (bounds.min_x / cell_size_mm).floor() as i64;
    let start_y = (bounds.min_y / cell_size_mm).floor() as i64;
    let end_x = (bounds.max_x / cell_size_mm).floor() as i64;
    let end_y = (bounds.max_y / cell_size_mm).floor() as i64;

    let mut keys = Vec::new();
    for x in start_x..=end_x {
        for y in start_y..=end_y {
            keys.push(format!("{x}:{y}"));
        }
    }
    keys
}

fn point_to_segment_distance(point: PcbPoint, start: PcbPoint, end: PcbPoint) -> f64 {
    let dx = end.x - start.x;
    let dy = end.y - start.y;
    if dx == 0.0 && dy == 0.0 {
        return ((point.x - start.x).powi(2) + (point.y - start.y).powi(2)).sqrt();
    }
    let t = (((point.x - start.x) * dx) + ((point.y - start.y) * dy)) / ((dx * dx) + (dy * dy));
    let t = t.clamp(0.0, 1.0);
    let px = start.x + t * dx;
    let py = start.y + t * dy;
    ((point.x - px).powi(2) + (point.y - py).powi(2)).sqrt()
}
