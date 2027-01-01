use serde::{Deserialize, Serialize};
use wasm_bindgen::JsValue;
use wasm_bindgen_test::*;

#[derive(Serialize, Deserialize, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
struct Cell {
    kind: String,
    bool_value: Option<bool>,
}

#[derive(Serialize, Deserialize)]
struct Sheet {
    name: String,
    rows: Vec<Vec<Cell>>,
}

#[wasm_bindgen_test]
fn read_empty_buffer_errors() {
    let r = amigo_xlsx_wasm::read_workbook(b"");
    assert!(r.is_err());
}

#[wasm_bindgen_test]
fn write_then_read_uses_the_same_field_names_as_node() {
    let sheets = vec![Sheet {
        name: "S".into(),
        rows: vec![vec![Cell {
            kind: "bool".into(),
            bool_value: Some(true),
        }]],
    }];
    let bytes =
        amigo_xlsx_wasm::write_workbook(serde_wasm_bindgen::to_value(&sheets).unwrap()).unwrap();
    let sheet: Sheet =
        serde_wasm_bindgen::from_value(amigo_xlsx_wasm::read_sheet(&bytes, "S").unwrap()).unwrap();
    assert_eq!(sheet.rows[0][0], sheets[0].rows[0][0]);
}

fn get(value: &JsValue, key: &str) -> JsValue {
    js_sys::Reflect::get(value, &key.into()).unwrap()
}

#[wasm_bindgen_test]
fn read_sheet_as_objects_returns_plain_objects() {
    let sheets = js_sys::JSON::parse(
        r#"[{"name": "S", "rows": [
            [{"kind": "string", "text": "city"}],
            [{"kind": "string", "text": "Bonn"}]
        ]}]"#,
    )
    .unwrap();
    let bytes = amigo_xlsx_wasm::write_workbook(sheets).unwrap();
    let rows = amigo_xlsx_wasm::read_sheet_as_objects(&bytes, "S").unwrap();
    let row = js_sys::Array::from(&rows).get(0);
    assert_eq!(get(&get(&row, "city"), "text"), JsValue::from("Bonn"));
}
