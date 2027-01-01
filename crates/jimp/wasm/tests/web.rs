use wasm_bindgen::JsCast;
use wasm_bindgen_test::*;

#[wasm_bindgen_test]
fn create_then_encode_png() {
    let img = amigo_jimp_wasm::Jimp::create(4, 4, Some(0xff_00_00_ff)).unwrap();
    let png = img.get_buffer_sync("image/png").unwrap();
    assert!(!png.is_empty());
}

#[wasm_bindgen_test]
fn create_resize_changes_dimensions() {
    let mut img = amigo_jimp_wasm::Jimp::create(4, 4, Some(0)).unwrap();
    img.resize(8, 8).unwrap();
    assert_eq!(img.width(), 8);
    assert_eq!(img.height(), 8);
}

#[wasm_bindgen_test]
fn bitmap_has_the_same_shape_as_in_node() {
    let mut img = amigo_jimp_wasm::Jimp::create(3, 2, Some(0)).unwrap();
    img.composite(
        &amigo_jimp_wasm::Jimp::create(1, 1, Some(0xff_00_00_ff)).unwrap(),
        1.0,
        0.0,
    );
    let bitmap = img.bitmap().unwrap();
    let width = js_sys::Reflect::get(&bitmap, &"width".into()).unwrap();
    assert_eq!(width.as_f64(), Some(3.0));
    let data = js_sys::Reflect::get(&bitmap, &"data".into()).unwrap();
    assert!(data.is_instance_of::<js_sys::Uint8Array>());
    let data = js_sys::Uint8Array::from(data).to_vec();
    assert_eq!(data[4..8], [255, 0, 0, 255]);
}

#[wasm_bindgen_test]
fn encodes_jpeg() {
    let jpeg = amigo_jimp_wasm::Jimp::create(8, 8, Some(0x33_66_99_ff))
        .unwrap()
        .get_buffer_sync("image/jpeg")
        .unwrap();
    assert!(jpeg.starts_with(&[0xff, 0xd8]));
}
