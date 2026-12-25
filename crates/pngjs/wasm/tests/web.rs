use wasm_bindgen::JsCast;
use wasm_bindgen_test::*;

#[wasm_bindgen_test]
fn roundtrip_2x2_rgba() {
    // 2x2 image with distinct colors per pixel.
    let pixels = vec![
        255, 0, 0, 255, // red
        0, 255, 0, 255, // green
        0, 0, 255, 255, // blue
        255, 255, 0, 255, // yellow
    ];
    let png = amigo_pngjs_wasm::encode_rgba(&pixels, 2, 2, None).unwrap();
    let decoded = amigo_pngjs_wasm::decode_rgba(&png).unwrap();
    let data = js_sys::Reflect::get(&decoded, &"data".into()).unwrap();
    assert!(data.is_instance_of::<js_sys::Uint8Array>());
    assert_eq!(js_sys::Uint8Array::from(data).to_vec(), pixels);
}
