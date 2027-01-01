use amigo_xlsx_core as core;
use serde::de::{MapAccess, Visitor};
use serde::ser::SerializeMap;
use serde::{Deserialize, Deserializer, Serialize, Serializer};
use std::marker::PhantomData;
use wasm_bindgen::prelude::*;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct CellValueJs {
    kind: String,
    text: Option<String>,
    number: Option<f64>,
    bool_value: Option<bool>,
}

impl From<core::CellValue> for CellValueJs {
    fn from(c: core::CellValue) -> Self {
        Self {
            kind: c.kind,
            text: c.text,
            number: c.number,
            bool_value: c.bool_value,
        }
    }
}

#[derive(Serialize)]
struct SheetJs {
    name: String,
    rows: Vec<Vec<CellValueJs>>,
}

#[derive(Serialize)]
struct WorkbookJs {
    sheets: Vec<SheetJs>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct WriteCellJs {
    kind: String,
    text: Option<String>,
    number: Option<f64>,
    bool_value: Option<bool>,
}

impl From<WriteCellJs> for core::WriteCell {
    fn from(c: WriteCellJs) -> Self {
        Self {
            kind: c.kind,
            text: c.text,
            number: c.number,
            bool_value: c.bool_value,
        }
    }
}

/// A JS object as its entries, in the order of its keys (a `HashMap` would lose it).
struct Entries<T>(Vec<(String, T)>);

impl<T: Serialize> Serialize for Entries<T> {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        let mut map = serializer.serialize_map(Some(self.0.len()))?;
        for (key, value) in &self.0 {
            map.serialize_entry(key, value)?;
        }
        map.end()
    }
}

impl<'de, T: Deserialize<'de>> Deserialize<'de> for Entries<T> {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        struct EntriesVisitor<T>(PhantomData<T>);

        impl<'de, T: Deserialize<'de>> Visitor<'de> for EntriesVisitor<T> {
            type Value = Entries<T>;

            fn expecting(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
                f.write_str("an object")
            }

            fn visit_map<A: MapAccess<'de>>(self, mut map: A) -> Result<Self::Value, A::Error> {
                let mut entries = Vec::new();
                while let Some(entry) = map.next_entry()? {
                    entries.push(entry);
                }
                Ok(Entries(entries))
            }
        }

        deserializer.deserialize_map(EntriesVisitor(PhantomData))
    }
}

#[derive(Deserialize)]
struct WriteSheetJs {
    name: String,
    rows: Vec<Vec<WriteCellJs>>,
}

/// Rust maps become plain objects as in Node, not JS `Map`s.
fn to_js<T: Serialize>(value: &T) -> Result<JsValue, JsError> {
    value
        .serialize(&serde_wasm_bindgen::Serializer::new().serialize_maps_as_objects(true))
        .map_err(|e| JsError::new(&e.to_string()))
}

#[wasm_bindgen(js_name = "readWorkbook")]
pub fn read_workbook(buf: &[u8]) -> Result<JsValue, JsError> {
    let wb = core::read_workbook(buf).map_err(|e| JsError::new(&e))?;
    let js = WorkbookJs {
        sheets: wb
            .sheets
            .into_iter()
            .map(|s| SheetJs {
                name: s.name,
                rows: s
                    .rows
                    .into_iter()
                    .map(|r| r.into_iter().map(Into::into).collect())
                    .collect(),
            })
            .collect(),
    };
    serde_wasm_bindgen::to_value(&js).map_err(|e| JsError::new(&e.to_string()))
}

#[wasm_bindgen(js_name = "readSheet")]
pub fn read_sheet(buf: &[u8], sheet_name: &str) -> Result<JsValue, JsError> {
    let s = core::read_sheet(buf, sheet_name).map_err(|e| JsError::new(&e))?;
    let js = SheetJs {
        name: s.name,
        rows: s
            .rows
            .into_iter()
            .map(|r| r.into_iter().map(Into::into).collect())
            .collect(),
    };
    serde_wasm_bindgen::to_value(&js).map_err(|e| JsError::new(&e.to_string()))
}

#[wasm_bindgen(js_name = "readSheetAsObjects")]
pub fn read_sheet_as_objects(buf: &[u8], sheet_name: &str) -> Result<JsValue, JsError> {
    let objects = core::read_sheet_as_objects(buf, sheet_name).map_err(|e| JsError::new(&e))?;
    let js: Vec<Entries<CellValueJs>> = objects
        .into_iter()
        .map(|row| Entries(row.into_iter().map(|(k, v)| (k, v.into())).collect()))
        .collect();
    to_js(&js)
}

#[wasm_bindgen(js_name = "writeWorkbook")]
pub fn write_workbook(sheets: JsValue) -> Result<Vec<u8>, JsError> {
    let ss: Vec<WriteSheetJs> =
        serde_wasm_bindgen::from_value(sheets).map_err(|e| JsError::new(&e.to_string()))?;
    let core_sheets: Vec<core::WriteSheet> = ss
        .into_iter()
        .map(|s| core::WriteSheet {
            name: s.name,
            rows: s
                .rows
                .into_iter()
                .map(|r| r.into_iter().map(Into::into).collect())
                .collect(),
        })
        .collect();
    core::write_workbook(core_sheets).map_err(|e| JsError::new(&e))
}

#[wasm_bindgen(js_name = "writeSheetFromObjects")]
pub fn write_sheet_from_objects(sheet_name: &str, rows: JsValue) -> Result<Vec<u8>, JsError> {
    let rs: Vec<Entries<WriteCellJs>> =
        serde_wasm_bindgen::from_value(rows).map_err(|e| JsError::new(&e.to_string()))?;
    let core_rows = rs
        .into_iter()
        .map(|row| row.0.into_iter().map(|(k, v)| (k, v.into())).collect())
        .collect();
    core::write_sheet_from_objects(sheet_name, core_rows).map_err(|e| JsError::new(&e))
}
