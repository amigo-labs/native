use wasm_bindgen::JsCast;
use wasm_bindgen::JsValue;
use wasm_bindgen_test::*;

#[wasm_bindgen_test]
fn write_then_read_roundtrip() {
    let mut w = amigo_zip_wasm::ZipWriter::new();
    w.add("hello.txt", b"hi", JsValue::UNDEFINED).unwrap();
    let zip = w.finalize().unwrap();
    let r = amigo_zip_wasm::ZipReader::new(&zip);
    let read = r.read("hello.txt").unwrap();
    assert_eq!(read, b"hi");
}

#[wasm_bindgen_test]
fn entries_use_the_same_field_names_as_node() {
    #[derive(serde::Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct Entry {
        compressed_size: u64,
        is_dir: bool,
    }
    let mut w = amigo_zip_wasm::ZipWriter::new();
    w.add("hello.txt", b"hi", JsValue::UNDEFINED).unwrap();
    let r = amigo_zip_wasm::ZipReader::new(&w.finalize().unwrap());
    let entries: Vec<Entry> = serde_wasm_bindgen::from_value(r.entries().unwrap()).unwrap();
    assert!(entries[0].compressed_size > 0);
    assert!(!entries[0].is_dir);
}

#[wasm_bindgen_test]
fn extract_all_returns_byte_arrays() {
    let mut w = amigo_zip_wasm::ZipWriter::new();
    w.add("hello.txt", b"hi", JsValue::UNDEFINED).unwrap();
    let r = amigo_zip_wasm::ZipReader::new(&w.finalize().unwrap());
    let entry = js_sys::Array::from(&r.extract_all().unwrap()).get(0);
    let data = js_sys::Reflect::get(&entry, &"data".into()).unwrap();
    assert!(data.is_instance_of::<js_sys::Uint8Array>());
}
